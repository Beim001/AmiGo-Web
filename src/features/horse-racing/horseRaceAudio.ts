/**
 * 赛马跑场音频模块（Howler.js 实录 CC0 音轨 + Web Audio API 节拍合成）。
 * 严格遵循 lib/settings.ts 的音效开关与音量设置，提供开局运镜三段音效、循环奔跑蹄声与统一清理。
 */

import { Howl } from 'howler';
import { getSettings } from '../../lib/settings';

type RaceClipId =
  | 'race-crowd'
  | 'race-snort'
  | 'race-drumroll'
  | 'race-gate-open'
  | 'race-hooves'
  | 'race-cheer';

const AUDIO_BASE = `${import.meta.env.BASE_URL}audio/sfx/`;
const clipCache = new Map<RaceClipId, Howl>();

let sharedCtx: AudioContext | null = null;
let activeIntroHowls: Array<{ howl: Howl; soundId: number }> = [];
let activeOneShotHowls: Array<{ howl: Howl; soundId: number }> = [];
let gallopLoopId: number | null = null;

const sfxGain = (): number => {
  const s = getSettings();
  return s.sfx ? Math.max(0, Math.min(1, s.sfxVolume)) : 0;
};

const getAudioContext = (): AudioContext | null => {
  if (typeof window === 'undefined') {
    return null;
  }
  if (sfxGain() <= 0) {
    return null;
  }
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) {
    return null;
  }
  if (!sharedCtx) {
    try {
      sharedCtx = new Ctor();
    } catch (err) {
      console.warn('[赛马音频] 初始化 AudioContext 失败', err);
      return null;
    }
  }
  if (sharedCtx.state === 'suspended') {
    void sharedCtx.resume().catch((err) => {
      console.warn('[赛马音频] 恢复 AudioContext 失败', err);
    });
  }
  return sharedCtx;
};

const getClip = (id: RaceClipId, loop = false): Howl | null => {
  if (typeof window === 'undefined') {
    return null;
  }
  let howl = clipCache.get(id);
  if (!howl) {
    howl = new Howl({
      src: [`${AUDIO_BASE}${id}.ogg`],
      loop,
      preload: true,
      onloaderror: (_sid, err) => console.warn(`[赛马音频] ${id}.ogg 加载失败`, err),
    });
    clipCache.set(id, howl);
  }
  return howl;
};

const playClip = (id: RaceClipId, gainScale: number, trackAsIntro = false, loop = false): number | null => {
  const gain = sfxGain();
  if (gain <= 0) {
    return null;
  }
  const howl = getClip(id, loop);
  if (!howl) {
    return null;
  }
  const vol = Math.min(1, gain * gainScale);
  const soundId = howl.play();
  howl.volume(vol, soundId);
  if (trackAsIntro) {
    activeIntroHowls.push({ howl, soundId });
  } else if (!loop) {
    activeOneShotHowls.push({ howl, soundId });
    howl.once('end', () => {
      activeOneShotHowls = activeOneShotHowls.filter((item) => item.soundId !== soundId);
    }, soundId);
  }
  return soundId;
};

/** 预加载赛马开局与跑场 CC0 音频，避免开闸瞬间解码卡顿 */
export const preloadRaceAudio = (): void => {
  if (sfxGain() <= 0) {
    return;
  }
  getClip('race-crowd', true);
  getClip('race-snort', false);
  getClip('race-drumroll', false);
  getClip('race-gate-open', false);
  getClip('race-hooves', true);
  getClip('race-cheer', false);
};

/** 阶段 1：看台全景观众嘈杂底噪 */
export const playIntroCrowdAmbience = (): void => {
  const howl = getClip('race-crowd', true);
  const gain = sfxGain();
  if (!howl || gain <= 0) {
    return;
  }
  const soundId = howl.play();
  howl.volume(0, soundId);
  howl.fade(0, Math.min(1, gain * 0.42), 380, soundId);
  activeIntroHowls.push({ howl, soundId });
};

/** 阶段 2：起点闸门前马匹喘息与蓄势鼓点 */
export const playIntroGateTension = (): void => {
  playClip('race-snort', 0.65, true, false);
  playClip('race-drumroll', 0.58, true, false);
};

/** 暂停或恢复开局运镜音效（暂停界面或页面切后台时同步静音） */
export const setIntroAudioPaused = (paused: boolean): void => {
  for (const { howl, soundId } of activeIntroHowls) {
    try {
      if (paused) {
        howl.pause(soundId);
      } else if (sfxGain() > 0) {
        howl.play(soundId);
      }
    } catch (err) {
      console.warn('[赛马音频] 切换运镜音频暂停状态失败', err);
    }
  }
};

/** 停止并淡出所有开局运镜音效（跳过运镜或正式开闸时调用） */
export const stopIntroAudio = (): void => {
  const items = activeIntroHowls;
  activeIntroHowls = [];
  for (const { howl, soundId } of items) {
    try {
      howl.fade(howl.volume(soundId) as number, 0, 180, soundId);
      setTimeout(() => howl.stop(soundId), 190);
    } catch (err) {
      console.warn('[赛马音频] 淡出运镜音频失败，直接停止', err);
      howl.stop(soundId);
    }
  }
};

/** 启动或更新奔跑马蹄循环底轨，按步速与冲刺动态调整播放速率与音量 */
export const syncGallopLoop = (active: boolean, intensity = 0.65): void => {
  const gain = sfxGain();
  const howl = getClip('race-hooves', true);
  if (!howl) {
    return;
  }
  if (!active || gain <= 0) {
    if (gallopLoopId !== null) {
      howl.stop(gallopLoopId);
      gallopLoopId = null;
    }
    return;
  }
  const clamped = Math.max(0.35, Math.min(1.25, intensity));
  if (gallopLoopId === null || !howl.playing(gallopLoopId)) {
    gallopLoopId = howl.play();
    howl.loop(true, gallopLoopId);
  }
  howl.volume(Math.min(1, gain * 0.32 * clamped), gallopLoopId);
  howl.rate(0.86 + clamped * 0.28, gallopLoopId);
};

/** 停止全部赛马持续与单次音轨（组件卸载或离场时调用） */
export const stopAllRaceAudio = (): void => {
  stopIntroAudio();
  syncGallopLoop(false);
  const shots = activeOneShotHowls;
  activeOneShotHowls = [];
  for (const { howl, soundId } of shots) {
    howl.stop(soundId);
  }
};

/** 起跑闸门金属撞击与起跑铃声 */
export const playStartGateBell = (): void => {
  playClip('race-gate-open', 0.78, false, false);
  const ctx = getAudioContext();
  if (!ctx) {
    return;
  }
  const vol = sfxGain() * 0.22;
  const now = ctx.currentTime;
  [880, 1320].forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now + i * 0.06);
    gain.gain.setValueAtTime(vol, now + i * 0.06);
    gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.06 + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + i * 0.06);
    osc.stop(now + i * 0.06 + 0.36);
  });
};

/** 单步马蹄重音（按步频节拍叠加在循环蹄声上，强化奔跑节奏感） */
export const playHoofBeat = (intensity = 0.6): void => {
  const ctx = getAudioContext();
  if (!ctx) {
    return;
  }
  const vol = sfxGain() * 0.06 * Math.max(0.3, Math.min(1.2, intensity));
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(115 + intensity * 25, now);
  osc.frequency.exponentialRampToValueAtTime(48, now + 0.055);
  gain.gain.setValueAtTime(vol, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.065);
};

/** 切换配速或触发冲刺提示音 */
export const playPaceCue = (isSprint: boolean): void => {
  const ctx = getAudioContext();
  if (!ctx) {
    return;
  }
  const vol = sfxGain() * 0.16;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = isSprint ? 'sawtooth' : 'triangle';
  osc.frequency.setValueAtTime(isSprint ? 520 : 420, now);
  osc.frequency.exponentialRampToValueAtTime(isSprint ? 780 : 540, now + 0.12);
  gain.gain.setValueAtTime(vol, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.17);
};

/** 终点烟花绽放清脆爆音 */
export const playFireworkPop = (): void => {
  const ctx = getAudioContext();
  if (!ctx) {
    return;
  }
  const vol = sfxGain() * 0.14;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(640 + Math.random() * 280, now);
  osc.frequency.exponentialRampToValueAtTime(110, now + 0.18);
  gain.gain.setValueAtTime(vol, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.21);
};

/** 冲线号角、全场欢呼与结果音效 */
export const playFinishFanfare = (won: boolean): void => {
  playClip('race-cheer', won ? 0.72 : 0.45, false, false);
  const ctx = getAudioContext();
  if (!ctx) {
    return;
  }
  const vol = sfxGain() * 0.2;
  const now = ctx.currentTime;
  const notes = won ? [523.25, 659.25, 783.99, 1046.5] : [440, 392, 349.23];
  notes.forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    const start = now + i * 0.09;
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(vol, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.28);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.3);
  });
};
