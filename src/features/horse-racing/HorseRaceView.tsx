/**
 * 赛马实时比赛界面：驱动三段式开局运镜、闸门开合、模拟循环、视角切换、配速操作与音频联动。
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CircleDot, Eye, FastForward, Pause, Play, SkipForward, Sparkles } from 'lucide-react';
import { getSettings } from '../../lib/settings';
import { HorseRace3DCanvas, INTRO_DURATION_SEC } from './HorseRace3DCanvas';
import {
  advanceCelebrationCoast,
  advanceHorseRace,
  applyMilestoneChoice,
  buildRaceResult,
  runRaceToCompletion,
  setPlayerPace,
} from './horseRaceEngine';
import {
  playFinishFanfare,
  playHoofBeat,
  playIntroCrowdAmbience,
  playIntroGateTension,
  playPaceCue,
  playStartGateBell,
  preloadRaceAudio,
  setIntroAudioPaused,
  stopAllRaceAudio,
  stopIntroAudio,
  syncGallopLoop,
} from './horseRaceAudio';
import type {
  AutoStrategy,
  CameraPerspective,
  HorseRaceResult,
  HorseRaceState,
  PaceCommand,
} from './horseRaceTypes';

export interface HorseRaceViewProps {
  initialState: HorseRaceState;
  initialPerspective: CameraPerspective;
  attemptsSpent: number;
  initialAutoPlay: boolean;
  autoStrategy: AutoStrategy;
  /** 是否开启决策圆形按钮外围的从大到小缩圈提示动画 */
  showApproachRing: boolean;
  onToggleApproachRing: () => void;
  onComplete: (result: HorseRaceResult) => void;
  onAbort?: () => void;
}

const PACE_ORDER: PaceCommand[] = ['conserve', 'hold', 'push', 'sprint'];
const GATE_OPEN_ANIM_SEC = 0.24;
const GATE_PRE_OPEN_LEAD_SEC = 0.16;
const GO_BANNER_DURATION_SEC = 0.7;

export const HorseRaceView: React.FC<HorseRaceViewProps> = ({
  initialState,
  initialPerspective,
  attemptsSpent,
  initialAutoPlay,
  autoStrategy,
  showApproachRing,
  onToggleApproachRing,
  onComplete,
  onAbort,
}) => {
  const { t } = useTranslation('horseracing');
  const tDyn = t as unknown as (key: string, opts?: Record<string, unknown>) => string;
  const skipIntroBySetting = useMemo(() => getSettings().reduceMotion, []);

  const [raceState, setRaceState] = useState<HorseRaceState>(initialState);
  const [perspective, setPerspective] = useState<CameraPerspective>(initialPerspective);
  const [paused, setPaused] = useState(false);
  const [isAutoPlay, setIsAutoPlay] = useState(initialAutoPlay || initialState.mode === 'spectate_bet');
  const [speedMult, setSpeedMult] = useState<1 | 2>(1);
  const [introTimeSec, setIntroTimeSec] = useState<number | null>(skipIntroBySetting ? null : 0);
  const [gateOpenProgress, setGateOpenProgress] = useState<number>(skipIntroBySetting ? 1 : 0);
  const [showGoBadge, setShowGoBadge] = useState(false);

  const stateRef = useRef(raceState);
  stateRef.current = raceState;
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const autoRef = useRef(isAutoPlay);
  autoRef.current = isAutoPlay;
  const usedAutoRef = useRef(initialAutoPlay || initialState.mode === 'spectate_bet');
  const speedRef = useRef(speedMult);
  speedRef.current = speedMult;
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const introRef = useRef<number | null>(introTimeSec);
  const gateOpenRef = useRef<number>(gateOpenProgress);
  const gateTensionPlayedRef = useRef(false);
  const goBannerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const finishTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const completedRef = useRef(false);
  const coastingRef = useRef(false);
  const lastHoofRef = useRef(0);

  const launchRaceFromGate = useCallback(() => {
    if (introRef.current === null) {
      return;
    }
    if (pausedRef.current) {
      pausedRef.current = false;
      setPaused(false);
    }
    introRef.current = null;
    setIntroTimeSec(null);
    if (gateOpenRef.current < 0.7) {
      gateOpenRef.current = 0.7;
      setGateOpenProgress(0.7);
    }
    stopIntroAudio();
    playStartGateBell();
    syncGallopLoop(true, 0.65);
    setShowGoBadge(true);
    if (goBannerTimerRef.current) {
      clearTimeout(goBannerTimerRef.current);
    }
    goBannerTimerRef.current = setTimeout(() => setShowGoBadge(false), GO_BANNER_DURATION_SEC * 1000);
  }, []);

  // 开场音频预加载、开局底噪或直接起跑铃声，以及页面切后台暂停与卸载清理
  useEffect(() => {
    preloadRaceAudio();
    if (skipIntroBySetting) {
      playStartGateBell();
      syncGallopLoop(true, 0.65);
    } else {
      playIntroCrowdAmbience();
    }

    const handleVisibility = () => {
      if (document.hidden) {
        setPaused(true);
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      if (goBannerTimerRef.current) {
        clearTimeout(goBannerTimerRef.current);
        goBannerTimerRef.current = null;
      }
      stopAllRaceAudio();
    };
  }, [skipIntroBySetting]);

  // 暂停或完赛时同步静音运镜音频与奔跑马蹄声底轨
  useEffect(() => {
    if (introRef.current !== null) {
      setIntroAudioPaused(paused);
    }
    if (paused || raceState.finished) {
      syncGallopLoop(false);
    } else if (introRef.current === null && !completedRef.current) {
      syncGallopLoop(true, 0.65);
    }
  }, [paused, raceState.finished]);

  // 主模拟帧循环（先驱动三段式开局运镜，再触发闸门弹开并进入 horseRaceEngine 计时）
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const rawDt = Math.min(0.1, Math.max(0.005, (now - lastTime) / 1000));
      lastTime = now;

      if (!pausedRef.current) {
        if (introRef.current !== null) {
          const nextIntro = introRef.current + rawDt;
          if (nextIntro >= 1.5 && !gateTensionPlayedRef.current) {
            gateTensionPlayedRef.current = true;
            playIntroGateTension();
          }
          // 倒计时最后 0.16s 提前弹开前门板，保证正式起跑瞬间马匹不穿门
          if (nextIntro >= INTRO_DURATION_SEC - GATE_PRE_OPEN_LEAD_SEC && gateOpenRef.current < 1) {
            const nextGate = Math.min(1, gateOpenRef.current + rawDt / GATE_OPEN_ANIM_SEC);
            gateOpenRef.current = nextGate;
            setGateOpenProgress(nextGate);
          }
          if (nextIntro >= INTRO_DURATION_SEC) {
            launchRaceFromGate();
          } else {
            introRef.current = nextIntro;
            setIntroTimeSec(nextIntro);
          }
        } else {
          if (gateOpenRef.current < 1) {
            const nextGate = Math.min(1, gateOpenRef.current + rawDt / GATE_OPEN_ANIM_SEC);
            gateOpenRef.current = nextGate;
            setGateOpenProgress(nextGate);
          }

          if (coastingRef.current) {
            const coasted = advanceCelebrationCoast(stateRef.current, rawDt);
            stateRef.current = coasted;
            setRaceState(coasted);
          } else if (!completedRef.current) {
            const mult = autoRef.current ? speedRef.current : 1;
            let next = stateRef.current;
            for (let step = 0; step < mult; step++) {
              if (!next.finished) {
                next = advanceHorseRace(next, rawDt, {
                  isAutoPlay: autoRef.current,
                  autoStrategy,
                });
              }
            }

            // 按步态相位播放节奏马蹄重音并同步奔跑蹄声循环底轨
            const player = next.runners.find((r) => r.id === next.playerRunnerId);
            if (player) {
              const intensity = player.pace === 'sprint' ? 1 : player.pace === 'push' ? 0.78 : 0.55;
              syncGallopLoop(true, intensity);
              const beatIdx = Math.floor(player.stridePhase / (Math.PI * 1.15));
              if (beatIdx !== lastHoofRef.current) {
                lastHoofRef.current = beatIdx;
                playHoofBeat(intensity);
              }
            }

            stateRef.current = next;
            setRaceState(next);

            if (next.finished && !completedRef.current) {
              completedRef.current = true;
              coastingRef.current = true;
              syncGallopLoop(false);
              const result = buildRaceResult({
                state: next,
                attemptsSpent,
                isAutoPlay: usedAutoRef.current,
              });
              playFinishFanfare(result.placement === 1);
              finishTimerRef.current = setTimeout(() => onCompleteRef.current(result), 1350);
            }
          }
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      if (finishTimerRef.current) {
        clearTimeout(finishTimerRef.current);
        finishTimerRef.current = null;
      }
    };
  }, [attemptsSpent, autoStrategy, launchRaceFromGate]);

  const changePace = (pace: PaceCommand) => {
    if (introRef.current !== null || stateRef.current.mode === 'spectate_bet' || isAutoPlay) {
      return;
    }
    playPaceCue(pace === 'sprint');
    const next = setPlayerPace(stateRef.current, pace);
    stateRef.current = next;
    setRaceState(next);
  };

  const pickMilestone = (optionId: string) => {
    playPaceCue(true);
    const next = applyMilestoneChoice(stateRef.current, optionId);
    stateRef.current = next;
    setRaceState(next);
  };

  const skipToFinish = () => {
    if (completedRef.current) {
      return;
    }
    if (introRef.current !== null) {
      introRef.current = null;
      setIntroTimeSec(null);
      gateOpenRef.current = 1;
      setGateOpenProgress(1);
      stopIntroAudio();
    }
    completedRef.current = true;
    usedAutoRef.current = true;
    syncGallopLoop(false);
    const finalState = runRaceToCompletion(stateRef.current, {
      isAutoPlay: true,
      autoStrategy,
    });
    stateRef.current = finalState;
    setRaceState(finalState);
    const result = buildRaceResult({
      state: finalState,
      attemptsSpent,
      isAutoPlay: usedAutoRef.current,
    });
    playFinishFanfare(result.placement === 1);
    onCompleteRef.current(result);
  };

  // 键盘快捷控制：运镜期 Space/Enter 跳过；比赛中 1-4 或 A/D 切配速，Space 冲刺，V 切视角，Esc 暂停
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPaused((p) => !p);
        return;
      }
      if (e.key === 'v' || e.key === 'V') {
        setPerspective((p) => (p === 'third_person' ? 'first_person' : 'third_person'));
        return;
      }
      if (pausedRef.current) {
        return;
      }
      if (introRef.current !== null) {
        if (e.code === 'Space' || e.key === 'Enter') {
          e.preventDefault();
          launchRaceFromGate();
        }
        return;
      }
      const cur = stateRef.current;
      if (cur.activeMilestone && !autoRef.current) {
        if (e.key === '1' && cur.activeMilestone.options[0]) {
          pickMilestone(cur.activeMilestone.options[0].id);
        } else if (e.key === '2' && cur.activeMilestone.options[1]) {
          pickMilestone(cur.activeMilestone.options[1].id);
        } else if (e.key === '3' && cur.activeMilestone.options[2]) {
          pickMilestone(cur.activeMilestone.options[2].id);
        } else if (e.key === '4' && cur.activeMilestone.options[3]) {
          pickMilestone(cur.activeMilestone.options[3].id);
        }
        return;
      }
      if (cur.mode === 'spectate_bet' || autoRef.current) {
        return;
      }
      if (e.key === '1') {
        changePace('conserve');
      } else if (e.key === '2') {
        changePace('hold');
      } else if (e.key === '3') {
        changePace('push');
      } else if (e.key === '4' || e.code === 'Space') {
        e.preventDefault();
        changePace('sprint');
      } else if (e.key === 'a' || e.key === 'A' || e.key === 'ArrowLeft') {
        const player = cur.runners.find((r) => r.id === cur.playerRunnerId);
        if (player) {
          const idx = PACE_ORDER.indexOf(player.pace);
          if (idx > 0) {
            changePace(PACE_ORDER[idx - 1]);
          }
        }
      } else if (e.key === 'd' || e.key === 'D' || e.key === 'ArrowRight') {
        const player = cur.runners.find((r) => r.id === cur.playerRunnerId);
        if (player) {
          const idx = PACE_ORDER.indexOf(player.pace);
          if (idx < PACE_ORDER.length - 1) {
            changePace(PACE_ORDER[idx + 1]);
          }
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isAutoPlay, launchRaceFromGate]);

  const player = useMemo(
    () => raceState.runners.find((r) => r.id === raceState.playerRunnerId) ?? raceState.runners[0],
    [raceState],
  );

  const sortedRanks = useMemo(() => {
    return [...raceState.runners].sort((a, b) => {
      if (a.finished && b.finished) {
        return (a.finishTime ?? 999) - (b.finishTime ?? 999);
      }
      if (a.finished) {
        return -1;
      }
      if (b.finished) {
        return 1;
      }
      return b.distance - a.distance;
    });
  }, [raceState]);

  const playerRank = sortedRanks.findIndex((r) => r.id === player.id) + 1;
  const remainingMeters = Math.max(0, Math.round(raceState.race.distance - player.distance));
  const staminaPct = Math.round((player.stamina / Math.max(1, player.maxStamina)) * 100);
  const isFinal200 = remainingMeters <= 200;
  const inIntro = introTimeSec !== null;
  const canSkipRace = isAutoPlay || raceState.mode === 'spectate_bet';
  const allowTapSkipIntro = raceState.mode === 'practice' || isAutoPlay || raceState.mode === 'spectate_bet';

  const countdownNum =
    introTimeSec !== null && introTimeSec >= 3.2
      ? Math.max(1, Math.min(3, Math.ceil((INTRO_DURATION_SEC - introTimeSec) / ((INTRO_DURATION_SEC - 3.2) / 3))))
      : null;

  const paceStyles: Record<PaceCommand, string> = {
    conserve: 'from-sky-400 to-sky-600 text-white',
    hold: 'from-emerald-400 to-emerald-600 text-white',
    push: 'from-amber-400 to-orange-500 text-black',
    sprint: 'from-rose-500 to-red-600 text-white',
  };

  return (
    <div className="flex flex-col h-full bg-[#161822] text-white p-3 gap-2.5 select-none">
      {/* 顶部实时状态栏 */}
      <div className="flex items-center justify-between gap-2 bg-[#21232e] border-2 border-black rounded-2xl px-3 py-2 shadow-[0_2px_0_#000]">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="bg-amber-400 text-black font-black text-sm px-2.5 py-0.5 rounded-xl border-2 border-black shrink-0">
            #{playerRank}/{raceState.runners.length}
          </div>
          <div className="min-w-0">
            <div className="text-xs font-black truncate flex items-center gap-1.5">
              <span>{t(`races.${raceState.race.id}.name`)}</span>
              {raceState.mode === 'practice' && (
                <span className="text-[10px] bg-sky-500/20 text-sky-300 border border-sky-400/50 px-1.5 py-0.2 rounded">
                  {t('mode.practice')}
                </span>
              )}
              {raceState.mode === 'spectate_bet' && (
                <span className="text-[10px] bg-amber-500/20 text-amber-300 border border-amber-400/50 px-1.5 py-0.2 rounded">
                  {t('mode.spectateBet')}
                </span>
              )}
            </div>
            <div className="text-[11px] font-mono font-bold text-gray-300">
              <span className={isFinal200 ? 'text-rose-400 font-black' : ''}>
                {t('hud.remaining', { meters: remainingMeters })}
              </span>
              <span className="mx-1.5 text-gray-500">|</span>
              <span>{raceState.elapsedSeconds.toFixed(1)}s</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {raceState.mode !== 'spectate_bet' && (
            <button
              onClick={onToggleApproachRing}
              className={`text-[11px] font-black px-2 py-1.5 rounded-xl border-2 border-black shadow-[0_2px_0_#000] cursor-pointer flex items-center gap-1 ${
                showApproachRing ? 'bg-[#2d3042] text-amber-200' : 'bg-[#1b1d28] text-gray-400'
              }`}
              title={t('hud.toggleRingHint')}
            >
              <CircleDot size={13} />
              <span className="hidden sm:inline">
                {showApproachRing ? t('hud.ringOn') : t('hud.ringOff')}
              </span>
            </button>
          )}

          <button
            onClick={() => setPerspective((p) => (p === 'third_person' ? 'first_person' : 'third_person'))}
            className="bg-[#2d3042] hover:bg-[#3a3f56] text-amber-200 text-[11px] font-black px-2.5 py-1.5 rounded-xl border-2 border-black shadow-[0_2px_0_#000] cursor-pointer flex items-center gap-1"
            title={t('hud.togglePov')}
          >
            <Eye size={13} />
            <span>{perspective === 'third_person' ? t('hud.thirdPerson') : t('hud.firstPerson')}</span>
          </button>

          {canSkipRace && (
            <button
              onClick={() => setSpeedMult((m) => (m === 1 ? 2 : 1))}
              className={`text-[11px] font-black px-2 py-1.5 rounded-xl border-2 border-black shadow-[0_2px_0_#000] cursor-pointer flex items-center gap-0.5 ${
                speedMult === 2 ? 'bg-amber-400 text-black' : 'bg-[#2d3042] text-gray-200'
              }`}
            >
              <FastForward size={13} />
              <span>{speedMult}×</span>
            </button>
          )}

          {canSkipRace && (
            <button
              onClick={skipToFinish}
              className="bg-[#2d3042] hover:bg-[#3a3f56] text-gray-200 text-[11px] font-black px-2 py-1.5 rounded-xl border-2 border-black shadow-[0_2px_0_#000] cursor-pointer flex items-center gap-1"
            >
              <SkipForward size={13} />
              <span className="hidden sm:inline">{t('hud.skip')}</span>
            </button>
          )}

          <button
            onClick={() => setPaused((p) => !p)}
            className="bg-[#2d3042] hover:bg-[#3a3f56] text-white p-1.5 rounded-xl border-2 border-black shadow-[0_2px_0_#000] cursor-pointer"
            aria-label={paused ? t('hud.resume') : t('hud.pause')}
          >
            {paused ? <Play size={14} /> : <Pause size={14} />}
          </button>
        </div>
      </div>

      {/* 顶部迷你赛道进度条 */}
      <div className="bg-[#21232e] border-2 border-black rounded-xl px-3 py-2 space-y-1">
        <div className="relative h-3 bg-[#151722] rounded-full border border-black overflow-hidden">
          <div className="absolute right-0 top-0 bottom-0 w-[18%] bg-rose-500/25 border-l border-rose-400/50" />
          {raceState.runners.map((r) => {
            const pct = Math.min(98, Math.max(2, (r.distance / raceState.race.distance) * 100));
            return (
              <div
                key={r.id}
                style={{ left: `${pct}%`, backgroundColor: r.isPlayer ? '#f5b822' : r.coat.silkPrimary }}
                className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 rounded-full border border-black transition-all duration-75 ${
                  r.isPlayer ? 'w-3.5 h-3.5 z-20 ring-2 ring-amber-300' : 'w-2.5 h-2.5 z-10'
                }`}
                title={r.name}
              />
            );
          })}
        </div>
        <div className="flex items-center justify-between text-[10px] font-bold text-gray-300">
          <span className="truncate">
            {inIntro
              ? introTimeSec < 1.5
                ? t('intro.stageOverview')
                : t('intro.stageGate')
              : tDyn(raceState.commentaryKey, raceState.commentaryParams)}
          </span>
          {player.surgeActive && !inIntro && (
            <span className="text-amber-300 font-black flex items-center gap-0.5 shrink-0 ml-2">
              <Sparkles size={11} />
              {t('hud.bondSurge')}
            </span>
          )}
        </div>
      </div>

      {/* 原生 Three.js 3D 赛马跑场 */}
      <div className="relative flex-1 min-h-[210px]">
        <HorseRace3DCanvas
          raceState={raceState}
          perspective={perspective}
          introTimeSec={introTimeSec}
          gateOpenProgress={gateOpenProgress}
          onCanvasSkipIntro={allowTapSkipIntro ? launchRaceFromGate : undefined}
        />

        {/* 三段式开局运镜浮层：赛事横幅、倒计时与一键跳过 */}
        {inIntro && (
          <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between p-3">
            <div className="flex items-start justify-between gap-2">
              <div
                style={{
                  opacity: introTimeSec < 1.6 ? 1 : Math.max(0, 1 - (introTimeSec - 1.6) / 0.6),
                }}
                className="bg-black/72 backdrop-blur-xs border border-amber-400/60 rounded-2xl px-3.5 py-2 shadow-lg transition-opacity duration-200"
              >
                <div className="text-xs sm:text-sm font-black text-amber-300 tracking-wide">
                  {t(`races.${raceState.race.id}.name`)}
                </div>
                <div className="text-[10px] font-bold text-gray-200 mt-0.5">
                  {raceState.race.distance}m · {t(`tracks.${raceState.race.track}`)} ·{' '}
                  {t(`weather.${raceState.race.weather}`)}
                </div>
              </div>

              <button
                onClick={launchRaceFromGate}
                className="pointer-events-auto bg-black/78 hover:bg-[#2d3042] text-amber-200 text-[11px] font-black px-3 py-1.5 rounded-xl border-2 border-amber-400/70 shadow-[0_2px_0_#000] cursor-pointer flex items-center gap-1"
              >
                <SkipForward size={13} />
                <span>{t('intro.skip')}</span>
              </button>
            </div>

            {countdownNum !== null && (
              <div className="self-center flex items-center justify-center">
                <div className="w-16 h-16 rounded-full bg-black/75 border-2 border-amber-400 shadow-[0_0_24px_rgba(251,191,36,0.65)] flex items-center justify-center text-3xl font-black text-amber-300 font-mono">
                  {countdownNum}
                </div>
              </div>
            )}

            <div className="self-center bg-black/60 border border-white/15 rounded-full px-3 py-0.5 text-[10px] font-bold text-gray-200">
              {allowTapSkipIntro
                ? t('intro.tapSkip')
                : introTimeSec < 1.5
                  ? t('intro.stageOverview')
                  : t('intro.stageGate')}
            </div>
          </div>
        )}

        {/* 开闸瞬间提示徽章 */}
        {showGoBadge && !inIntro && (
          <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
            <div className="bg-amber-400 text-black font-black text-xl sm:text-2xl tracking-widest px-5 py-2 rounded-2xl border-2 border-black shadow-[0_4px_16px_rgba(0,0,0,0.65)]">
              {t('intro.stageGo')}
            </div>
          </div>
        )}

        {/* 非阻断、不时停的左右各两个圆形决策按钮（带可关闭的从大到小缩圈提示） */}
        {!inIntro && raceState.activeMilestone && !isAutoPlay && (() => {
          const ms = raceState.activeMilestone;
          const ratio = Math.max(0, Math.min(1, ms.remainingRealSec / Math.max(0.1, ms.totalRealSec)));
          const ringScale = 1 + ratio * 0.82;
          const ringColor = ratio > 0.35 ? 'border-amber-300/90' : 'border-rose-400';
          const leftOptions = ms.options.slice(0, 2);
          const rightOptions = ms.options.slice(2, 4);

          const renderCircleButton = (opt: (typeof ms.options)[number], hotkeyIndex: number) => (
            <div key={opt.id} className="relative flex items-center justify-center pointer-events-auto">
              {showApproachRing && (
                <span
                  aria-hidden="true"
                  style={{
                    transform: `scale(${ringScale.toFixed(3)})`,
                    opacity: 0.35 + (1 - ratio) * 0.65,
                  }}
                  className={`pointer-events-none absolute inset-0 rounded-full border-[3px] ${ringColor} shadow-[0_0_12px_rgba(251,191,36,0.55)]`}
                />
              )}
              <button
                onClick={() => pickMilestone(opt.id)}
                title={t(`milestoneOptions.${opt.id}.hint`)}
                className="relative w-20 h-20 sm:w-22 sm:h-22 rounded-full bg-[#1a1d2b]/90 hover:bg-[#2a2f45] active:scale-95 border-2 border-amber-400 shadow-[0_4px_12px_rgba(0,0,0,0.75)] cursor-pointer flex flex-col items-center justify-center p-1.5 text-center transition-transform"
              >
                <span className="text-[11px] font-black text-white leading-tight">
                  {t(`milestoneOptions.${opt.id}.label`)}
                </span>
                <span className="text-[9px] font-black text-amber-300 mt-0.5">
                  {t(`pace.${opt.pace}`)}
                </span>
                <span className="text-[9px] font-mono text-gray-300 opacity-85">[{hotkeyIndex}]</span>
              </button>
            </div>
          );

          return (
            <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between p-2.5 sm:p-4">
              <div className="self-center bg-black/70 border border-amber-400/70 rounded-full px-3 py-0.5 text-[11px] font-black text-amber-200 shadow">
                {t(`milestones.${ms.id}.title`)} · {ms.remainingRealSec.toFixed(1)}s
              </div>

              <div className="flex-1 flex items-center justify-between gap-2">
                <div className="flex flex-col gap-4 sm:gap-5">
                  {leftOptions.map((opt, idx) => renderCircleButton(opt, idx + 1))}
                </div>
                <div className="flex flex-col gap-4 sm:gap-5">
                  {rightOptions.map((opt, idx) => renderCircleButton(opt, idx + 3))}
                </div>
              </div>
            </div>
          );
        })()}

        {/* 暂停遮罩 */}
        {paused && !raceState.finished && (
          <div className="absolute inset-0 bg-black/65 rounded-2xl flex flex-col items-center justify-center gap-3 z-30">
            <div className="text-lg font-black tracking-widest text-amber-300">{t('hud.paused')}</div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setPaused(false)}
                className="bg-gradient-to-b from-[#ffe56c] to-[#f5b822] text-black text-xs font-black px-4 py-2 rounded-xl border-2 border-black shadow-[0_2px_0_#000] cursor-pointer"
              >
                {t('hud.resume')}
              </button>
              {onAbort && raceState.mode === 'practice' && (
                <button
                  onClick={onAbort}
                  className="bg-[#2b2f42] text-gray-200 text-xs font-black px-4 py-2 rounded-xl border-2 border-black shadow-[0_2px_0_#000] cursor-pointer"
                >
                  {t('hud.exitPractice')}
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* 底部体力条与配速策略按键 */}
      <div className="bg-[#21232e] border-2 border-black rounded-2xl p-3 shadow-[0_2px_0_#000] space-y-2.5">
        <div className="flex items-center justify-between gap-2 text-[11px] font-black">
          <div className="flex items-center gap-2">
            <span>{player.name}</span>
            <span className="text-gray-400 font-bold">
              {t('hud.stamina')} {staminaPct}%
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-amber-300">
              {t('hud.currentPace')}: {t(`pace.${player.pace}`)}
            </span>
            {raceState.mode !== 'spectate_bet' && (
              <button
                onClick={() =>
                  setIsAutoPlay((a) => {
                    const next = !a;
                    if (next) {
                      usedAutoRef.current = true;
                    }
                    return next;
                  })
                }
                className={`text-[10px] px-2 py-0.5 rounded-lg border border-black font-black cursor-pointer ${
                  isAutoPlay ? 'bg-amber-400 text-black' : 'bg-[#2d3042] text-gray-300'
                }`}
              >
                {isAutoPlay ? t('hud.autoOn') : t('hud.autoOff')}
              </button>
            )}
          </div>
        </div>

        <div className="h-2.5 bg-[#151722] rounded-full border border-black overflow-hidden">
          <div
            style={{ width: `${staminaPct}%` }}
            className={`h-full transition-all duration-100 ${
              staminaPct > 45 ? 'bg-emerald-400' : staminaPct > 20 ? 'bg-amber-400' : 'bg-rose-500'
            }`}
          />
        </div>

        {raceState.mode === 'spectate_bet' ? (
          <div className="text-[11px] text-center font-bold text-gray-300 py-1">
            {t('hud.spectatingHint', { name: player.name })}
          </div>
        ) : (
          <div className="grid grid-cols-4 gap-1.5">
            {PACE_ORDER.map((pace, idx) => {
              const active = player.pace === pace;
              return (
                <button
                  key={pace}
                  disabled={inIntro || isAutoPlay}
                  onClick={() => changePace(pace)}
                  className={`py-2 px-1.5 rounded-xl border-2 border-black text-xs font-black shadow-[0_2px_0_#000] cursor-pointer transition-transform active:translate-y-0.5 disabled:opacity-45 disabled:cursor-not-allowed bg-gradient-to-b ${
                    active ? `${paceStyles[pace]} ring-2 ring-white` : 'from-[#2e3245] to-[#232635] text-gray-200'
                  }`}
                >
                  <div>{t(`pace.${pace}`)}</div>
                  <div className="text-[9px] opacity-80 font-mono">[{idx + 1}]</div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
