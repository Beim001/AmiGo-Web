/**
 * 原生 Three.js 3D 赛马跑场渲染组件（单 WebGL 上下文）。
 * 整合异步 GLB 场景点缀件、CatmullRomCurve3 三段式开局运镜、闸门开合动画、
 * 着色器预热、动态阴影视锥追踪与第一人称防穿模过渡。
 */

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { getSettings } from '../../lib/settings';
import {
  createHorse3DRig,
  disposeObject3D,
  loadFinishArchGlbTemplate,
  loadGrandstandGlbTemplate,
  loadHorseGlbTemplate,
  loadStartingGateGlbTemplate,
  type Horse3DRig,
} from './horse3DModel';
import { TRACK_STYLE_MAP, WEATHER_CONFIG, buildRacecourse3DScene } from './horseRace3DTrack';
import { playFireworkPop } from './horseRaceAudio';
import type { CameraPerspective, HorseRaceState, RaceRunner } from './horseRaceTypes';

/** 开局三段式运镜总时长（秒） */
export const INTRO_DURATION_SEC = 4.2;

/** 3D 跑场渲染组件属性 */
export interface HorseRace3DCanvasProps {
  /** 纯函数模拟引擎输出的当前比赛帧状态 */
  raceState: HorseRaceState;
  /** 当前相机视角（第三人称追尾或第一人称马背） */
  perspective: CameraPerspective;
  /** 开局运镜当前已播放秒数；为 null 表示已结束运镜进入正式奔跑 */
  introTimeSec: number | null;
  /** 起跑闸门前门板开合进度（0 关闭，1 完全弹开） */
  gateOpenProgress: number;
  /** 点击 3D 画布跳过开局运镜的回调（练习/自动托管/押注观赛启用） */
  onCanvasSkipIntro?: () => void;
}

const WORLD_SCALE = 0.65;
const LANE_SPACING = 2.4;

const FIREWORK_SHELLS = 7;
const PARTICLES_PER_SHELL = 42;
const FIREWORK_COLORS = [0xfde047, 0xf87171, 0x38bdf8, 0x4ade80, 0xc084fc, 0xfb923c, 0xfef08a];

interface FireworkShell {
  delaySec: number;
  origin: THREE.Vector3;
  velocities: THREE.Vector3[];
  points: THREE.Points;
  geo: THREE.BufferGeometry;
  mat: THREE.PointsMaterial;
  popped: boolean;
}

interface FirstPersonCockpit {
  group: THREE.Group;
  leftEar: THREE.Mesh;
  rightEar: THREE.Mesh;
  neckRoot: THREE.Group;
  handsGroup: THREE.Group;
  setOpacity: (alpha: number) => void;
}

const easeInOutCubic = (t: number): number => {
  const c = Math.max(0, Math.min(1, t));
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) * 0.5;
};

const createNameSprite = (label: string, highlight: 'player' | 'pick' | 'rival'): THREE.Sprite => {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 256, 64);
    ctx.fillStyle =
      highlight === 'player'
        ? 'rgba(245, 184, 34, 0.95)'
        : highlight === 'pick'
          ? 'rgba(56, 189, 248, 0.94)'
          : 'rgba(18, 21, 32, 0.84)';
    ctx.beginPath();
    ctx.roundRect(12, 8, 232, 48, 16);
    ctx.fill();
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.fillStyle = highlight === 'rival' ? '#f8fafc' : '#111827';
    ctx.font = '900 26px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label.slice(0, 14), 128, 33);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2.3, 0.58, 1);
  sprite.position.set(0, 2.75, 0);
  return sprite;
};

const buildFirstPersonCockpit = (runner: RaceRunner): FirstPersonCockpit => {
  const group = new THREE.Group();
  const neckRoot = new THREE.Group();
  neckRoot.position.set(0, -1.02, -1.22);
  group.add(neckRoot);

  const materials: THREE.MeshStandardMaterial[] = [];
  const makeMat = (params: THREE.MeshStandardMaterialParameters) => {
    const mat = new THREE.MeshStandardMaterial({ ...params, transparent: false, opacity: 1 });
    materials.push(mat);
    return mat;
  };

  const bodyMat = makeMat({ color: new THREE.Color(runner.coat.body), roughness: 0.52 });
  const maneMat = makeMat({ color: new THREE.Color(runner.coat.mane), roughness: 0.82 });
  const markMat = makeMat({ color: new THREE.Color(runner.coat.marking), roughness: 0.72 });
  const reinMat = makeMat({ color: 0x3b2212, roughness: 0.65 });
  const silkMat = makeMat({ color: new THREE.Color(runner.coat.silkPrimary), roughness: 0.55 });
  const cuffMat = makeMat({ color: new THREE.Color(runner.coat.silkSecondary), roughness: 0.55 });
  const gloveMat = makeMat({ color: 0x241711, roughness: 0.48 });

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.27, 0.88, 10), bodyMat);
  neck.position.set(0, 0.2, 0.08);
  neck.rotation.x = -0.42;
  neckRoot.add(neck);

  const mane = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.78, 0.14), maneMat);
  mane.position.set(0, 0.25, 0.2);
  mane.rotation.x = -0.42;
  neckRoot.add(mane);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.34), bodyMat);
  head.position.set(0, 0.58, -0.14);
  head.rotation.x = 0.22;
  neckRoot.add(head);

  const blaze = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, 0.24), markMat);
  blaze.position.set(0, 0.69, -0.18);
  blaze.rotation.x = 0.22;
  neckRoot.add(blaze);

  const earGeo = new THREE.ConeGeometry(0.045, 0.18, 6);
  const leftEar = new THREE.Mesh(earGeo, bodyMat);
  leftEar.position.set(-0.09, 0.77, -0.08);
  neckRoot.add(leftEar);

  const rightEar = new THREE.Mesh(earGeo, bodyMat);
  rightEar.position.set(0.09, 0.77, -0.08);
  neckRoot.add(rightEar);

  const reinGeo = new THREE.CylinderGeometry(0.014, 0.014, 1.05, 6);
  const leftRein = new THREE.Mesh(reinGeo, reinMat);
  leftRein.position.set(-0.24, 0.28, 0.34);
  leftRein.rotation.x = Math.PI * 0.42;
  leftRein.rotation.z = -0.20;
  neckRoot.add(leftRein);

  const rightRein = new THREE.Mesh(reinGeo, reinMat);
  rightRein.position.set(0.24, 0.28, 0.34);
  rightRein.rotation.x = Math.PI * 0.42;
  rightRein.rotation.z = 0.20;
  neckRoot.add(rightRein);

  // 第一人称骑师握缰手套双手与丝绸袖口
  const handsGroup = new THREE.Group();
  handsGroup.position.set(0, -0.56, -0.64);
  group.add(handsGroup);

  const forearmGeo = new THREE.CylinderGeometry(0.048, 0.056, 0.36, 8);
  const cuffGeo = new THREE.CylinderGeometry(0.052, 0.052, 0.05, 8);
  const gloveGeo = new THREE.SphereGeometry(0.055, 8, 7);
  for (const side of [-1, 1] as const) {
    const arm = new THREE.Group();
    arm.position.set(side * 0.26, 0, 0);

    const sleeve = new THREE.Mesh(forearmGeo, silkMat);
    sleeve.position.set(side * 0.06, -0.08, 0.18);
    sleeve.rotation.x = Math.PI * 0.44;
    sleeve.rotation.z = side * 0.26;
    arm.add(sleeve);

    const cuff = new THREE.Mesh(cuffGeo, cuffMat);
    cuff.position.set(side * 0.01, -0.02, 0.02);
    cuff.rotation.x = Math.PI * 0.44;
    cuff.rotation.z = side * 0.26;
    arm.add(cuff);

    const glove = new THREE.Mesh(gloveGeo, gloveMat);
    glove.scale.set(0.95, 0.85, 1.15);
    glove.position.set(0, 0, -0.02);
    arm.add(glove);

    handsGroup.add(arm);
  }

  let lastAlpha = -1;
  const setOpacity = (alpha: number) => {
    const clamped = Math.max(0, Math.min(1, alpha));
    if (Math.abs(clamped - lastAlpha) < 0.005) {
      return;
    }
    lastAlpha = clamped;
    const isOpaque = clamped >= 0.99;
    for (const mat of materials) {
      mat.opacity = clamped;
      mat.transparent = !isOpaque;
      mat.depthWrite = isOpaque;
    }
  };

  return { group, leftEar, rightEar, neckRoot, handsGroup, setOpacity };
};

const createFireworkShells = (finishZ: number, trackHalfW: number): FireworkShell[] => {
  const shells: FireworkShell[] = [];
  for (let s = 0; s < FIREWORK_SHELLS; s++) {
    const spreadX = ((s % 3) - 1) * (trackHalfW * 0.85) + (s % 2 === 0 ? -1.2 : 1.2);
    const origin = new THREE.Vector3(spreadX, 9.5 + (s % 3) * 2.4, finishZ - 4 - (s % 2) * 5);
    const positions = new Float32Array(PARTICLES_PER_SHELL * 3);
    const velocities: THREE.Vector3[] = [];
    for (let i = 0; i < PARTICLES_PER_SHELL; i++) {
      const phi = Math.acos(1 - (2 * (i + 0.5)) / PARTICLES_PER_SHELL);
      const theta = Math.PI * (1 + Math.sqrt(5)) * i;
      const speed = 5.2 + (i % 5) * 1.1;
      velocities.push(
        new THREE.Vector3(
          Math.sin(phi) * Math.cos(theta) * speed,
          Math.cos(phi) * speed + 1.8,
          Math.sin(phi) * Math.sin(theta) * speed,
        ),
      );
      positions[i * 3] = origin.x;
      positions[i * 3 + 1] = origin.y;
      positions[i * 3 + 2] = origin.z;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: FIREWORK_COLORS[s % FIREWORK_COLORS.length],
      size: 0.58,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const points = new THREE.Points(geo, mat);
    points.visible = false;
    shells.push({
      delaySec: s * 0.32,
      origin,
      velocities,
      points,
      geo,
      mat,
      popped: false,
    });
  }
  return shells;
};

export const HorseRace3DCanvas: React.FC<HorseRace3DCanvasProps> = ({
  raceState,
  perspective,
  introTimeSec,
  gateOpenProgress,
  onCanvasSkipIntro,
}) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef(raceState);
  stateRef.current = raceState;
  const povRef = useRef(perspective);
  povRef.current = perspective;
  const introRef = useRef(introTimeSec);
  introRef.current = introTimeSec;
  const gateRef = useRef(gateOpenProgress);
  gateRef.current = gateOpenProgress;
  const [webglFailed, setWebglFailed] = useState(false);

  const raceSignature = `${raceState.race.id}_${raceState.mode}_${raceState.runners.map((r) => r.id).join(',')}`;

  useEffect(() => {
    const container = hostRef.current;
    const init = stateRef.current;
    if (!container || init.runners.length === 0) {
      return;
    }

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    } catch {
      setWebglFailed(true);
      return;
    }
    setWebglFailed(false);

    const width = Math.max(280, container.clientWidth);
    const height = Math.max(200, container.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const weatherCfg = WEATHER_CONFIG[init.race.weather];
    const trackStyle = TRACK_STYLE_MAP[init.race.track];
    const totalLen = init.race.distance * WORLD_SCALE;
    const laneCount = Math.max(2, init.race.participantCount);
    const halfTrack = (laneCount * LANE_SPACING + 4.8) * 0.5;

    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(weatherCfg.fog, 72, 240);

    const camera = new THREE.PerspectiveCamera(56, width / height, 0.12, 320);
    scene.add(camera);

    const hemi = new THREE.HemisphereLight(0xfef9ec, 0x2a452d, 1.15);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight(weatherCfg.sunColor, weatherCfg.sunIntensity);
    sun.position.set(18, 34, 20);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = -24;
    sun.shadow.camera.right = 24;
    sun.shadow.camera.top = 24;
    sun.shadow.camera.bottom = -24;
    sun.shadow.camera.near = 4;
    sun.shadow.camera.far = 96;
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.03;
    scene.add(sun);
    scene.add(sun.target);

    const course = buildRacecourse3DScene({
      distanceMeters: init.race.distance,
      worldScale: WORLD_SCALE,
      laneCount,
      laneSpacing: LANE_SPACING,
      track: init.race.track,
      weather: init.race.weather,
    });
    scene.add(course.group);

    // 终点烟花粒子群
    const fireworks = createFireworkShells(-totalLen, halfTrack);
    fireworks.forEach((shell) => scene.add(shell.points));

    // 马蹄扬尘点云
    const dustCount = 96;
    const dustPositions = new Float32Array(dustCount * 3);
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
    const dustMat = new THREE.PointsMaterial({
      color: trackStyle.dustHex,
      size: 0.34,
      transparent: true,
      opacity: 0.65,
    });
    const dustPoints = new THREE.Points(dustGeo, dustMat);
    scene.add(dustPoints);

    // 雨天雨丝粒子
    let rainPoints: THREE.Points | null = null;
    if (init.race.weather === 'rain') {
      const rainCount = 260;
      const rainPos = new Float32Array(rainCount * 3);
      for (let i = 0; i < rainCount; i++) {
        rainPos[i * 3] = (Math.random() - 0.5) * 32;
        rainPos[i * 3 + 1] = Math.random() * 14;
        rainPos[i * 3 + 2] = (Math.random() - 0.5) * 36;
      }
      const rainGeo = new THREE.BufferGeometry();
      rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
      rainPoints = new THREE.Points(
        rainGeo,
        new THREE.PointsMaterial({ color: 0xe2e8f0, size: 0.16, transparent: true, opacity: 0.55 }),
      );
      scene.add(rainPoints);
    }

    const initPlayer = init.runners.find((r) => r.id === init.playerRunnerId) ?? init.runners[0];
    const initPlayerX = (initPlayer.lateralOffset - (laneCount - 1) * 0.5) * LANE_SPACING;
    const cockpit = buildFirstPersonCockpit(initPlayer);
    cockpit.group.visible = false;
    camera.add(cockpit.group);

    // 构建三段式开局运镜平滑样条曲线（阶段 1 看台俯视 -> 阶段 2 俯冲闸门斜前方）
    const standPos = course.heroGrandstandPos;
    const introPosCurve = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(-halfTrack - 5.5, 16.2, standPos.z - 16),
        new THREE.Vector3(-2.5, 14.2, standPos.z + 4),
        new THREE.Vector3(halfTrack * 0.42, 8.2, -13.5),
        new THREE.Vector3(initPlayerX + 4.8, 3.6, -7.8),
        new THREE.Vector3(initPlayerX + 2.4, 2.35, -5.6),
      ],
      false,
      'catmullrom',
      0.5,
    );
    const introLookCurve = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(standPos.x - 2.5, 6.2, standPos.z - 2),
        new THREE.Vector3(standPos.x * 0.45, 4.4, standPos.z + 8),
        new THREE.Vector3(initPlayerX * 0.5, 2.4, -2.5),
        new THREE.Vector3(initPlayerX, 1.75, -0.6),
        new THREE.Vector3(initPlayerX, 1.65, -0.4),
      ],
      false,
      'catmullrom',
      0.5,
    );

    // 阶段 3（3.2–4.2s）绕闸门侧上方弧线落位到马背/追尾机位，避免直线穿过封闭闸门与马体
    const buildStage3Arc = (
      endPos: THREE.Vector3,
      endLook: THREE.Vector3,
    ): { posCurve: THREE.CatmullRomCurve3; lookCurve: THREE.CatmullRomCurve3 } => {
      const sideSign = initPlayerX >= 0 ? 1 : -1;
      const midPos = new THREE.Vector3(
        initPlayerX + sideSign * 3.4,
        4.6,
        1.8,
      );
      const prePos = new THREE.Vector3(
        THREE.MathUtils.lerp(midPos.x, endPos.x, 0.72),
        Math.max(endPos.y + 0.55, 2.75),
        endPos.z + 1.15,
      );
      return {
        posCurve: new THREE.CatmullRomCurve3(
          [introPosCurve.getPoint(1), midPos, prePos, endPos.clone()],
          false,
          'catmullrom',
          0.5,
        ),
        lookCurve: new THREE.CatmullRomCurve3(
          [
            introLookCurve.getPoint(1),
            new THREE.Vector3(initPlayerX, 1.85, -3.5),
            new THREE.Vector3(endLook.x, endLook.y + 0.15, -14),
            endLook.clone(),
          ],
          false,
          'catmullrom',
          0.5,
        ),
      };
    };

    const stage3ThirdArc = buildStage3Arc(
      new THREE.Vector3(initPlayerX * 0.78, 3.35, 6.5),
      new THREE.Vector3(initPlayerX * 0.88, 1.55, -15),
    );
    const stage3FirstArc = buildStage3Arc(
      new THREE.Vector3(initPlayerX, 2.02, -0.12),
      new THREE.Vector3(initPlayerX, 1.65, -24),
    );
    const runnerRigs = new Map<string, { rig: Horse3DRig; sprite: THREE.Sprite }>();
    let disposed = false;

    // 首次编译着色器，减少进入赛场后的首帧掉帧
    const precompileShaders = () => {
      if (!disposed) {
        renderer.compile(scene, camera);
      }
    };

    void loadHorseGlbTemplate().then((glb) => {
      if (disposed) {
        return;
      }
      for (const r of stateRef.current.runners) {
        const rig = createHorse3DRig({
          breed: r.breed,
          coat: r.coat,
          withJockey: true,
          glbTemplate: glb,
        });
        const highlight = r.isPlayer ? 'player' : r.isBetPick ? 'pick' : 'rival';
        const sprite = createNameSprite(r.name, highlight);
        rig.root.add(sprite);
        scene.add(rig.root);
        runnerRigs.set(r.id, { rig, sprite });
      }
      precompileShaders();
    });

    // 独立异步加载看台、起点闸门与终点拱门 GLB，任一缺失不影响开赛
    void loadGrandstandGlbTemplate().then((grandstand) => {
      if (!disposed && grandstand) {
        course.attachGlbProps({ grandstand });
        precompileShaders();
      }
    });
    void loadStartingGateGlbTemplate().then((startingGate) => {
      if (!disposed && startingGate) {
        course.attachGlbProps({ startingGate });
        precompileShaders();
      }
    });
    void loadFinishArchGlbTemplate().then((finishArch) => {
      if (!disposed && finishArch) {
        course.attachGlbProps({ finishArch });
        precompileShaders();
      }
    });

    precompileShaders();

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(280, Math.floor(entry.contentRect.width));
        const h = Math.max(200, Math.floor(entry.contentRect.height));
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    });
    resizeObserver.observe(container);

    let rafId = 0;
    const onContextLost = (event: Event) => {
      event.preventDefault();
      disposed = true;
      cancelAnimationFrame(rafId);
      setWebglFailed(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    let lastNow = performance.now();
    let idleClock = 0;
    const reduceMotion = getSettings().reduceMotion;
    const tmpPos = new THREE.Vector3();
    const tmpLook = new THREE.Vector3();
    const targetCamPos = new THREE.Vector3();
    const targetCamLook = new THREE.Vector3();

    const renderFrame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.005, (now - lastNow) / 1000));
      lastNow = now;
      idleClock += dt;

      const cur = stateRef.current;
      if (cur.runners.length === 0) {
        return;
      }

      const introTime = introRef.current;
      const inIntro = introTime !== null;
      const isFirstPerson = povRef.current === 'first_person';
      const player = cur.runners.find((r) => r.id === cur.playerRunnerId) ?? cur.runners[0];
      const baseSpeed = cur.race.distance / Math.max(1, cur.race.durationSec);

      // 同步闸门开合动画
      course.setGateOpenProgress(gateRef.current);

      // 相机绕行到马背上方并朝向 -Z 后（最后 0.35s）才隐藏骑师头部并渐显驾驶舱，避免半空重叠穿模
      const fpWindow = 0.35;
      const fpBlend =
        inIntro && isFirstPerson && introTime >= INTRO_DURATION_SEC - fpWindow
          ? Math.max(0, Math.min(1, (introTime - (INTRO_DURATION_SEC - fpWindow)) / fpWindow))
          : !inIntro && isFirstPerson
            ? 1
            : 0;

      let dustCursor = 0;
      for (let rIdx = 0; rIdx < cur.runners.length; rIdx++) {
        const r = cur.runners[rIdx];
        const entry = runnerRigs.get(r.id);
        const worldX = (r.lateralOffset - (laneCount - 1) * 0.5) * LANE_SPACING;
        const worldZ = -r.distance * WORLD_SCALE;
        if (entry) {
          entry.rig.root.position.set(worldX, 0, worldZ);
          const isProtagonist = r.id === player.id;
          const hideSelfBody = isProtagonist && isFirstPerson && (!inIntro || fpBlend >= 0.65);
          const hideSelfHead = isProtagonist && isFirstPerson && (!inIntro || fpBlend > 0.05);
          entry.rig.setVisibleBody(!hideSelfBody);
          entry.rig.setRiderHeadVisible(!hideSelfHead);
          entry.sprite.visible = !hideSelfBody && (!inIntro || introTime >= 1.35);

          entry.rig.updatePose({
            mode: inIntro ? 'idle' : 'gallop',
            phase: inIntro ? idleClock * 1.8 + rIdx * 0.9 : r.stridePhase,
            dt,
            speedRatio: inIntro ? 0 : r.speed / Math.max(1, baseSpeed),
            isSprinting: !inIntro && r.pace === 'sprint',
            surgeActive: !inIntro && r.surgeActive,
          });
        }

        const perHorse = Math.floor(dustCount / Math.max(1, cur.runners.length));
        for (let k = 0; k < perHorse && dustCursor < dustCount; k++) {
          if (inIntro || reduceMotion) {
            dustPositions[dustCursor * 3] = 0;
            dustPositions[dustCursor * 3 + 1] = -20;
            dustPositions[dustCursor * 3 + 2] = 0;
          } else {
            const cycle = (r.stridePhase * 0.4 + k * 0.37) % 1;
            dustPositions[dustCursor * 3] = worldX + Math.sin(k * 2.1 + r.stridePhase) * 0.48;
            dustPositions[dustCursor * 3 + 1] = 0.08 + cycle * 0.82;
            dustPositions[dustCursor * 3 + 2] = worldZ + 0.9 + cycle * 2.4;
          }
          dustCursor += 1;
        }
      }
      dustGeo.attributes.position.needsUpdate = true;

      // 看台皇家旗帜迎风摆动
      if (!reduceMotion) {
        const windTime = inIntro ? idleClock : cur.elapsedSeconds;
        for (let i = 0; i < course.flags.length; i++) {
          course.flags[i].rotation.y = Math.PI * 0.5 + Math.sin(windTime * 4.2 + i) * 0.22;
        }
      }

      // 冲线红绸带断裂与 3D 烟花绽放动画
      if (cur.firstCrossedAt !== null) {
        const sinceCross = Math.max(0, cur.elapsedSeconds - cur.firstCrossedAt);
        const snapT = Math.min(1, sinceCross * 2.4);
        course.ribbonLeft.position.x = -halfTrack * (0.5 + snapT * 0.42);
        course.ribbonLeft.position.z = -totalLen - snapT * 2.6;
        course.ribbonLeft.rotation.y = snapT * 1.1;
        course.ribbonRight.position.x = halfTrack * (0.5 + snapT * 0.42);
        course.ribbonRight.position.z = -totalLen - snapT * 2.6;
        course.ribbonRight.rotation.y = -snapT * 1.1;

        for (const shell of fireworks) {
          const localT = sinceCross - shell.delaySec;
          if (localT < 0) {
            continue;
          }
          if (!shell.popped) {
            shell.popped = true;
            shell.points.visible = true;
            playFireworkPop();
          }
          const duration = 2.1;
          if (localT > duration) {
            shell.mat.opacity = 0;
            continue;
          }
          const attr = shell.geo.attributes.position as THREE.BufferAttribute;
          const drag = 1 - Math.min(0.45, localT * 0.22);
          for (let i = 0; i < PARTICLES_PER_SHELL; i++) {
            const v = shell.velocities[i];
            attr.setXYZ(
              i,
              shell.origin.x + v.x * localT * drag,
              shell.origin.y + v.y * localT * drag - 2.6 * localT * localT,
              shell.origin.z + v.z * localT * drag,
            );
          }
          attr.needsUpdate = true;
          const fade = 1 - localT / duration;
          shell.mat.opacity = Math.max(0, Math.min(1, fade * 1.35));
          shell.mat.size = 0.52 + (1 - fade) * 0.35;
        }
      }

      const playerX = (player.lateralOffset - (laneCount - 1) * 0.5) * LANE_SPACING;
      const playerZ = -player.distance * WORLD_SCALE;

      // 目标骑乘机位（用于正式比赛与开局第 3 阶段平滑落位）
      if (isFirstPerson) {
        const bobY = inIntro || reduceMotion ? 0 : Math.sin(player.stridePhase * 2) * 0.09;
        const swayX = inIntro || reduceMotion ? 0 : Math.cos(player.stridePhase) * 0.05;
        targetCamPos.set(playerX + swayX, 2.02 + bobY, playerZ - 0.12);
        targetCamLook.set(playerX + swayX * 0.4, 1.65 + bobY * 0.4, playerZ - 24);
      } else {
        const shake = !inIntro && !reduceMotion && player.pace === 'sprint' ? Math.sin(player.stridePhase * 2) * 0.05 : 0;
        targetCamPos.set(playerX * 0.78, 3.35 + shake, playerZ + 6.5);
        targetCamLook.set(playerX * 0.88, 1.55, playerZ - 15);
      }

      let focusX = playerX;
      let focusZ = playerZ;

      if (inIntro) {
        const targetFov = introTime < 1.5 ? 50 : 56;
        if (Math.abs(targetFov - camera.fov) > 0.01) {
          camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 4.5);
          camera.updateProjectionMatrix();
        }
        if (introTime <= 3.2) {
          // 阶段 1（0–1.5s 看台全景）与阶段 2（1.5–3.2s 推近起点闸门）沿 CatmullRomCurve3 平滑推进
          const u = easeInOutCubic(introTime / 3.2);
          introPosCurve.getPoint(u, tmpPos);
          introLookCurve.getPoint(u, tmpLook);
          camera.position.copy(tmpPos);
          camera.lookAt(tmpLook);
          focusX = tmpLook.x;
          focusZ = tmpLook.z;
        } else {
          // 阶段 3（3.2–4.2s）沿弧线绕过闸门上方落位到选定视角并朝向 -Z 赛道方向
          const k = easeInOutCubic((introTime - 3.2) / (INTRO_DURATION_SEC - 3.2));
          const arc = isFirstPerson ? stage3FirstArc : stage3ThirdArc;
          arc.posCurve.getPoint(k, tmpPos);
          arc.lookCurve.getPoint(k, tmpLook);
          camera.position.copy(tmpPos);
          camera.lookAt(tmpLook);
          focusX = tmpLook.x;
          focusZ = tmpLook.z;
        }
      } else {
        const targetFov = player.pace === 'sprint' || player.surgeActive ? 64 : 56;
        if (Math.abs(targetFov - camera.fov) > 0.01) {
          camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 6);
          camera.updateProjectionMatrix();
        }
        camera.position.copy(targetCamPos);
        camera.lookAt(targetCamLook);
      }

      // 第一人称驾驶舱可见性与最后 0.5 秒渐显动画
      if (fpBlend > 0.01) {
        cockpit.group.visible = true;
        cockpit.setOpacity(fpBlend);
        const phaseSrc = inIntro ? idleClock * 1.8 : player.stridePhase;
        const neckBob = reduceMotion ? 0 : Math.sin(phaseSrc * 2 + 0.5) * (inIntro ? 0.025 : 0.07);
        cockpit.neckRoot.position.y = -1.02 + neckBob;
        cockpit.handsGroup.position.y = -0.56 + neckBob * 0.55;
        cockpit.handsGroup.position.z = -0.64 + (inIntro ? Math.sin(idleClock * 2.2) * 0.015 : Math.cos(phaseSrc) * 0.03);
        const earPin = !inIntro && player.pace === 'sprint' ? -0.58 : -0.12;
        cockpit.leftEar.rotation.x = earPin;
        cockpit.rightEar.rotation.x = earPin;
      } else {
        cockpit.group.visible = false;
      }

      // 天空穹顶与太阳动态阴影视锥跟随当前焦点
      course.skyDome.position.set(focusX, 0, focusZ);
      sun.position.set(focusX + 18, 34, focusZ + 16);
      sun.target.position.set(focusX, 0, focusZ - 10);
      sun.target.updateMatrixWorld();

      if (rainPoints && !reduceMotion) {
        rainPoints.position.set(focusX, 0, focusZ - 10);
        const attr = rainPoints.geometry.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < attr.count; i++) {
          let y = attr.getY(i) - dt * 16;
          if (y < 0) {
            y = 14;
          }
          attr.setY(i, y);
        }
        attr.needsUpdate = true;
      }

      renderer.render(scene, camera);
      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      resizeObserver.disconnect();
      runnerRigs.forEach(({ rig, sprite }) => {
        sprite.material.map?.dispose();
        sprite.material.dispose();
        rig.dispose();
      });
      runnerRigs.clear();
      course.dispose();
      disposeObject3D(cockpit.group);
      fireworks.forEach((shell) => {
        shell.geo.dispose();
        shell.mat.dispose();
      });
      dustGeo.dispose();
      dustMat.dispose();
      if (rainPoints) {
        rainPoints.geometry.dispose();
        (rainPoints.material as THREE.Material).dispose();
      }
      sun.dispose();
      hemi.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      container.innerHTML = '';
    };
  }, [raceSignature]);

  return (
    <div className="relative w-full h-full rounded-2xl border-2 border-black shadow-[0_3px_0_#000] bg-[#161822] overflow-hidden">
      <div
        ref={hostRef}
        onClick={introTimeSec !== null && onCanvasSkipIntro ? onCanvasSkipIntro : undefined}
        className={`w-full h-full ${introTimeSec !== null && onCanvasSkipIntro ? 'cursor-pointer' : ''}`}
      />
      {webglFailed && (
        <div className="absolute inset-0 bg-[#161822] flex items-center justify-center text-xs font-bold text-gray-300">
          WebGL 3D Renderer Unavailable
        </div>
      )}
    </div>
  );
};
