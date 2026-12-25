/**
 * 19 世纪卡罗尼亚皇家御马场 3D 场景构建模块。
 * 支持异步挂载 grandstand.glb、starting_gate.glb（驱动 gate_door_0..5 开闸旋转）与 finish_arch.glb，
 * 模型未就绪时自动展示程序化建筑与带可旋转门板的起跑闸门，并采用实例化与共享几何体优化渲染开销。
 */

import * as THREE from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { disposeObject3D } from './horse3DModel';
import type { RaceTrackType, RaceWeather } from './horseRaceTypes';

/** 构建完成的 3D 赛马场地句柄 */
export interface Racecourse3DScene {
  /** 场地总根节点 */
  group: THREE.Group;
  /** 随相机水平平移的天空穹顶，保持无限远视觉 */
  skyDome: THREE.Mesh;
  /** 终点红绸带左右两半，首马冲线后向外掀开断裂 */
  ribbonLeft: THREE.Mesh;
  ribbonRight: THREE.Mesh;
  /** 沿途迎风摆动的皇家旗帜列表 */
  flags: THREE.Mesh[];
  /** 首座皇家看台中心世界坐标，供开局运镜样条对准 */
  heroGrandstandPos: THREE.Vector3;
  /** 设置起跑闸门前门板开合进度（0 关闭，1 完全向前弹开） */
  setGateOpenProgress: (progress: number) => void;
  /** 异步挂载外部 GLB 场景点缀件并替换对应程序化占位结构 */
  attachGlbProps: (props: {
    grandstand?: GLTF | null;
    startingGate?: GLTF | null;
    finishArch?: GLTF | null;
  }) => void;
  /** 释放场地内全部网格、材质与程序化纹理 */
  dispose: () => void;
}

interface TrackTextureStyle {
  baseA: string;
  baseB: string;
  speckLight: string;
  speckDark: string;
  shoulderA: string;
  shoulderB: string;
  dustHex: number;
  isDirt: boolean;
}

export const TRACK_STYLE_MAP: Record<RaceTrackType, TrackTextureStyle> = {
  turf_firm: {
    baseA: '#317d3e',
    baseB: '#286a34',
    speckLight: 'rgba(134, 209, 108, 0.26)',
    speckDark: 'rgba(20, 62, 26, 0.25)',
    shoulderA: '#23532a',
    shoulderB: '#1d4523',
    dustHex: 0x99cc66,
    isDirt: false,
  },
  turf_soft: {
    baseA: '#3c6e38',
    baseB: '#325d2f',
    speckLight: 'rgba(122, 168, 92, 0.24)',
    speckDark: 'rgba(24, 48, 22, 0.28)',
    shoulderA: '#264424',
    shoulderB: '#1f391d',
    dustHex: 0x7fa35d,
    isDirt: false,
  },
  dirt: {
    baseA: '#9a7149',
    baseB: '#89633e',
    speckLight: 'rgba(226, 194, 152, 0.28)',
    speckDark: 'rgba(84, 54, 28, 0.24)',
    shoulderA: '#425e34',
    shoulderB: '#364f2a',
    dustHex: 0xd9b382,
    isDirt: true,
  },
  muddy: {
    baseA: '#644a33',
    baseB: '#553e2a',
    speckLight: 'rgba(138, 109, 82, 0.24)',
    speckDark: 'rgba(38, 24, 14, 0.34)',
    shoulderA: '#2f4528',
    shoulderB: '#263820',
    dustHex: 0x7a5c40,
    isDirt: true,
  },
};

export const WEATHER_CONFIG: Record<
  RaceWeather,
  {
    zenith: string;
    midSky: string;
    horizon: string;
    fog: number;
    sunColor: number;
    sunIntensity: number;
    sunDisc: string;
  }
> = {
  clear: {
    zenith: '#1a4987',
    midSky: '#5ca0d6',
    horizon: '#dfeef8',
    fog: 0xcbe2f2,
    sunColor: 0xfff4d6,
    sunIntensity: 1.75,
    sunDisc: 'rgba(255, 248, 210, 0.92)',
  },
  breeze: {
    zenith: '#213a6e',
    midSky: '#6a86ad',
    horizon: '#ebc496',
    fog: 0xdec4a4,
    sunColor: 0xffd7a1,
    sunIntensity: 1.55,
    sunDisc: 'rgba(255, 224, 168, 0.88)',
  },
  rain: {
    zenith: '#233042',
    midSky: '#46576e',
    horizon: '#78889c',
    fog: 0x627387,
    sunColor: 0xcbd5e1,
    sunIntensity: 1.05,
    sunDisc: 'rgba(220, 230, 240, 0.25)',
  },
};

const createCanvasTex = (
  w: number,
  h: number,
  paint: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  textures: THREE.Texture[],
  repeatX = 1,
  repeatY = 1,
  anisotropy = 1,
): THREE.CanvasTexture => {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    paint(ctx, w, h);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  if (anisotropy > 1) {
    tex.anisotropy = anisotropy;
  }
  tex.needsUpdate = true;
  textures.push(tex);
  return tex;
};

const buildTrackTexture = (
  style: TrackTextureStyle,
  laneCount: number,
  totalLen: number,
  textures: THREE.Texture[],
): THREE.CanvasTexture => {
  const repeatY = Math.max(8, Math.round(totalLen / 14));
  return createCanvasTex(
    512,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = style.baseA;
      ctx.fillRect(0, 0, w, h * 0.5);
      ctx.fillStyle = style.baseB;
      ctx.fillRect(0, h * 0.5, w, h * 0.5);

      for (let i = 0; i < 2400; i++) {
        const x = (i * 73) % 509;
        const y = (i * 197 + (i % 13) * 19) % 509;
        ctx.fillStyle = i % 2 === 0 ? style.speckLight : style.speckDark;
        if (style.isDirt) {
          ctx.fillRect(x, y, 2 + (i % 3), 2 + (i % 2));
        } else {
          ctx.fillRect(x, y, 2, 5 + (i % 4));
        }
      }

      ctx.fillStyle = 'rgba(248, 250, 252, 0.55)';
      ctx.fillRect(10, 0, 5, h);
      ctx.fillRect(w - 15, 0, 5, h);

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
      ctx.lineWidth = 3;
      ctx.setLineDash([18, 22]);
      const innerLeft = 36;
      const innerW = w - 72;
      for (let lane = 1; lane < laneCount; lane++) {
        const lx = innerLeft + (innerW * lane) / laneCount;
        ctx.beginPath();
        ctx.moveTo(lx, 0);
        ctx.lineTo(lx, h);
        ctx.stroke();
      }
      ctx.setLineDash([]);
    },
    textures,
    1,
    repeatY,
    4,
  );
};

const buildMeadowTexture = (
  style: TrackTextureStyle,
  totalLen: number,
  textures: THREE.Texture[],
): THREE.CanvasTexture => {
  return createCanvasTex(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = style.shoulderA;
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 900; i++) {
        const x = (i * 47) % 256;
        const y = (i * 89) % 256;
        ctx.fillStyle = i % 5 === 0 ? style.shoulderB : 'rgba(130, 175, 92, 0.14)';
        ctx.fillRect(x, y, 3, 6);
      }
    },
    textures,
    18,
    Math.max(12, Math.round(totalLen / 18)),
    2,
  );
};

const buildSkyDomeTexture = (weather: RaceWeather, textures: THREE.Texture[]): THREE.CanvasTexture => {
  const cfg = WEATHER_CONFIG[weather];
  return createCanvasTex(
    512,
    256,
    (ctx, w, h) => {
      const grad = ctx.createLinearGradient(0, 0, 0, h * 0.62);
      grad.addColorStop(0, cfg.zenith);
      grad.addColorStop(0.55, cfg.midSky);
      grad.addColorStop(1, cfg.horizon);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      const sx = w * 0.72;
      const sy = h * 0.24;
      const sunGrad = ctx.createRadialGradient(sx, sy, 4, sx, sy, 44);
      sunGrad.addColorStop(0, cfg.sunDisc);
      sunGrad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = sunGrad;
      ctx.beginPath();
      ctx.arc(sx, sy, 44, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = weather === 'rain' ? 'rgba(180, 195, 210, 0.22)' : 'rgba(255, 255, 255, 0.32)';
      for (let i = 0; i < 12; i++) {
        const cx = (i * 53 + 24) % w;
        const cy = h * (0.16 + (i % 3) * 0.1);
        ctx.beginPath();
        ctx.ellipse(cx, cy, 34 + (i % 3) * 14, 9 + (i % 2) * 5, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    },
    textures,
  );
};

const buildGrandstandFacadeTexture = (textures: THREE.Texture[]): THREE.CanvasTexture => {
  return createCanvasTex(
    512,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#d6ccb8';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#25212d';
      ctx.fillRect(0, 26, w, 130);

      const crowdColors = ['#b91c1c', '#1d4ed8', '#d97706', '#e2e8f0', '#047857', '#7e22ce', '#f59e0b', '#f8fafc'];
      for (let row = 0; row < 5; row++) {
        const ry = 44 + row * 22;
        ctx.fillStyle = '#3b2e26';
        ctx.fillRect(0, ry + 8, w, 5);
        for (let col = 0; col < 38; col++) {
          const cx = 8 + col * 13.4 + (row % 2) * 4;
          ctx.fillStyle = crowdColors[(row * 11 + col * 3) % crowdColors.length];
          ctx.beginPath();
          ctx.arc(cx, ry, 4.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillRect(cx - 4.5, ry + 3, 9, 7);
        }
      }

      ctx.fillStyle = '#8b1e2d';
      ctx.fillRect(0, 0, w, 26);
      ctx.fillStyle = '#f5b822';
      ctx.fillRect(0, 22, w, 4);
      for (let i = 0; i < 16; i++) {
        ctx.beginPath();
        ctx.arc(16 + i * 32, 26, 12, 0, Math.PI);
        ctx.fillStyle = i % 2 === 0 ? '#9f1239' : '#d97706';
        ctx.fill();
      }

      ctx.fillStyle = '#c4b8a2';
      ctx.fillRect(0, 156, w, 100);
      for (let i = 0; i < 8; i++) {
        const ax = 12 + i * 63;
        ctx.fillStyle = '#292524';
        ctx.beginPath();
        ctx.roundRect(ax, 178, 42, 78, [20, 20, 0, 0]);
        ctx.fill();
        ctx.strokeStyle = '#efe7d6';
        ctx.lineWidth = 4;
        ctx.stroke();
      }
    },
    textures,
  );
};

const buildDistanceSignTexture = (metersLeft: number, textures: THREE.Texture[]): THREE.CanvasTexture => {
  const isFinal = metersLeft === 200;
  return createCanvasTex(
    192,
    96,
    (ctx, w, h) => {
      ctx.fillStyle = isFinal ? '#b91c1c' : '#1e293b';
      ctx.beginPath();
      ctx.roundRect(4, 4, w - 8, h - 8, 12);
      ctx.fill();
      ctx.strokeStyle = '#f5b822';
      ctx.lineWidth = 6;
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = '900 44px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${metersLeft}m`, w * 0.5, h * 0.52);
    },
    textures,
  );
};

const buildFinishBannerTexture = (textures: THREE.Texture[]): THREE.CanvasTexture => {
  return createCanvasTex(
    512,
    96,
    (ctx, w, h) => {
      const grad = ctx.createLinearGradient(0, 0, w, 0);
      grad.addColorStop(0, '#7f1d1d');
      grad.addColorStop(0.5, '#b91c1c');
      grad.addColorStop(1, '#7f1d1d');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = '#f5b822';
      ctx.lineWidth = 8;
      ctx.strokeRect(4, 4, w - 8, h - 8);

      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 4; c++) {
          ctx.fillStyle = (r + c) % 2 === 0 ? '#ffffff' : '#111827';
          ctx.fillRect(14 + c * 16, 18 + r * 20, 16, 20);
          ctx.fillRect(w - 78 + c * 16, 18 + r * 20, 16, 20);
        }
      }

      ctx.fillStyle = '#fef3c7';
      ctx.font = '900 42px serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('IMPERIAL FINISH', w * 0.5, h * 0.52);
    },
    textures,
  );
};

const enableShadows = (root: THREE.Object3D): void => {
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });
};

/** 构建完整的 19 世纪卡罗尼亚皇家赛马场 3D 场景 */
export const buildRacecourse3DScene = (params: {
  distanceMeters: number;
  worldScale: number;
  laneCount: number;
  laneSpacing: number;
  track: RaceTrackType;
  weather: RaceWeather;
}): Racecourse3DScene => {
  const { distanceMeters, worldScale, laneCount, laneSpacing, track, weather } = params;
  const totalLen = distanceMeters * worldScale;
  const trackWidth = laneCount * laneSpacing + 4.8;
  const halfTrack = trackWidth * 0.5;
  const style = TRACK_STYLE_MAP[track];

  const group = new THREE.Group();
  const textures: THREE.Texture[] = [];
  const flags: THREE.Mesh[] = [];
  const glbInstances: THREE.Object3D[] = [];

  // 1. 渐变天空穹顶
  const skyTex = buildSkyDomeTexture(weather, textures);
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(240, 24, 16),
    new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false, depthWrite: false }),
  );
  group.add(skyDome);

  // 2. 园林草坪地面与高清各向异性过滤主跑道
  const meadowTex = buildMeadowTexture(style, totalLen + 180, textures);
  const groundMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(320, totalLen + 220),
    new THREE.MeshStandardMaterial({ map: meadowTex, roughness: 0.94 }),
  );
  groundMesh.rotation.x = -Math.PI * 0.5;
  groundMesh.position.set(0, -0.06, -totalLen * 0.5 - 30);
  groundMesh.receiveShadow = true;
  group.add(groundMesh);

  const trackFullLen = totalLen + 120;
  const trackTex = buildTrackTexture(style, laneCount, trackFullLen, textures);
  const trackMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(trackWidth, trackFullLen),
    new THREE.MeshStandardMaterial({ map: trackTex, roughness: style.isDirt ? 0.96 : 0.88 }),
  );
  trackMesh.rotation.x = -Math.PI * 0.5;
  trackMesh.position.set(0, 0, -totalLen * 0.5 - 35);
  trackMesh.receiveShadow = true;
  group.add(trackMesh);

  // 3. 两侧路缘带、白木双横杆护栏与修剪绿篱（共享几何体减少分配）
  const curbMat = new THREE.MeshStandardMaterial({ color: 0xe2dfd5, roughness: 0.82 });
  const railMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xf5b822, metalness: 0.65, roughness: 0.3 });
  const hedgeMat = new THREE.MeshStandardMaterial({ color: 0x22542c, roughness: 0.9 });
  const curbGeo = new THREE.BoxGeometry(0.45, 0.12, trackFullLen);
  const railGeo = new THREE.BoxGeometry(0.14, 0.11, trackFullLen);
  const hedgeGeo = new THREE.BoxGeometry(0.95, 0.68, trackFullLen);

  [-halfTrack - 0.22, halfTrack + 0.22].forEach((cx) => {
    const curb = new THREE.Mesh(curbGeo, curbMat);
    curb.position.set(cx, 0.05, -totalLen * 0.5 - 35);
    group.add(curb);
  });

  [-halfTrack - 0.1, halfTrack + 0.1].forEach((rx) => {
    const topRail = new THREE.Mesh(railGeo, railMat);
    topRail.position.set(rx, 1.02, -totalLen * 0.5 - 35);
    group.add(topRail);

    const midRail = new THREE.Mesh(railGeo, railMat);
    midRail.position.set(rx, 0.54, -totalLen * 0.5 - 35);
    group.add(midRail);

    const hedge = new THREE.Mesh(hedgeGeo, hedgeMat);
    hedge.position.set(rx + (rx < 0 ? -0.95 : 0.95), 0.32, -totalLen * 0.5 - 35);
    group.add(hedge);
  });

  // 4. 实例化立柱与金顶球饰
  const postSpacing = 8;
  const postCountPerSide = Math.ceil(trackFullLen / postSpacing);
  const postInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.08, 0.095, 1.15, 8),
    railMat,
    postCountPerSide * 2,
  );
  const finialInst = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.1, 8, 6),
    goldMat,
    postCountPerSide * 2,
  );
  const dummy = new THREE.Object3D();
  let pIdx = 0;
  for (let i = 0; i < postCountPerSide; i++) {
    const pz = 22 - i * postSpacing;
    [-halfTrack - 0.1, halfTrack + 0.1].forEach((rx) => {
      dummy.position.set(rx, 0.58, pz);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      postInst.setMatrixAt(pIdx, dummy.matrix);

      dummy.position.set(rx, 1.2, pz);
      dummy.updateMatrix();
      finialInst.setMatrixAt(pIdx, dummy.matrix);
      pIdx += 1;
    });
  }
  postInst.instanceMatrix.needsUpdate = true;
  finialInst.instanceMatrix.needsUpdate = true;
  group.add(postInst);
  group.add(finialInst);

  // 5. 实例化园林林带与远景青黛山丘（批量实例化，控制 Draw Calls）
  const treeSpacing = 14;
  const treeRows = Math.ceil((totalLen + 110) / treeSpacing);
  const totalTrees = treeRows * 2;
  const trunkInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.22, 0.34, 2.4, 7),
    new THREE.MeshStandardMaterial({ color: 0x543822, roughness: 0.9 }),
    totalTrees,
  );
  const crownLowInst = new THREE.InstancedMesh(
    new THREE.ConeGeometry(2.1, 4.2, 8),
    new THREE.MeshStandardMaterial({ color: 0x1f5932, roughness: 0.88 }),
    totalTrees,
  );
  const crownTopInst = new THREE.InstancedMesh(
    new THREE.ConeGeometry(1.45, 3.4, 8),
    new THREE.MeshStandardMaterial({ color: 0x2b6e3f, roughness: 0.85 }),
    totalTrees,
  );

  let tIdx = 0;
  for (let i = 0; i < treeRows; i++) {
    const tz = 18 - i * treeSpacing;
    const jitter = Math.sin(i * 3.7) * 3.5;
    const lx = -(halfTrack + 7 + (i % 3) * 4.5 + Math.abs(jitter));
    const lScale = 0.85 + ((i * 19) % 10) * 0.05;
    dummy.position.set(lx, 1.2 * lScale, tz);
    dummy.scale.set(lScale, lScale, lScale);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(tIdx, dummy.matrix);
    dummy.position.set(lx, 3.6 * lScale, tz);
    dummy.updateMatrix();
    crownLowInst.setMatrixAt(tIdx, dummy.matrix);
    dummy.position.set(lx, 5.7 * lScale, tz);
    dummy.updateMatrix();
    crownTopInst.setMatrixAt(tIdx, dummy.matrix);
    tIdx += 1;

    const rx = halfTrack + 19 + (i % 3) * 5 + Math.abs(jitter);
    const rScale = 0.9 + ((i * 23) % 10) * 0.055;
    dummy.position.set(rx, 1.2 * rScale, tz - 4);
    dummy.scale.set(rScale, rScale, rScale);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(tIdx, dummy.matrix);
    dummy.position.set(rx, 3.6 * rScale, tz - 4);
    dummy.updateMatrix();
    crownLowInst.setMatrixAt(tIdx, dummy.matrix);
    dummy.position.set(rx, 5.7 * rScale, tz - 4);
    dummy.updateMatrix();
    crownTopInst.setMatrixAt(tIdx, dummy.matrix);
    tIdx += 1;
  }
  trunkInst.instanceMatrix.needsUpdate = true;
  crownLowInst.instanceMatrix.needsUpdate = true;
  crownTopInst.instanceMatrix.needsUpdate = true;
  group.add(trunkInst);
  group.add(crownLowInst);
  group.add(crownTopInst);

  // 远景山丘合并为单个 InstancedMesh
  const hillInst = new THREE.InstancedMesh(
    new THREE.ConeGeometry(42, 22, 6),
    new THREE.MeshStandardMaterial({
      color: weather === 'rain' ? 0x3b4d54 : 0x3b6352,
      roughness: 0.96,
    }),
    20,
  );
  let hIdx = 0;
  for (let i = 0; i < 10; i++) {
    const hz = -i * (totalLen / 8) + 20;
    dummy.position.set(-(halfTrack + 72 + (i % 3) * 14), 8, hz);
    dummy.scale.set(1.2, 0.8 + (i % 3) * 0.25, 1.7);
    dummy.updateMatrix();
    hillInst.setMatrixAt(hIdx++, dummy.matrix);

    dummy.position.set(halfTrack + 76 + ((i + 1) % 3) * 14, 9, hz - 25);
    dummy.scale.set(1.3, 0.9 + ((i + 1) % 3) * 0.22, 1.8);
    dummy.updateMatrix();
    hillInst.setMatrixAt(hIdx++, dummy.matrix);
  }
  hillInst.instanceMatrix.needsUpdate = true;
  group.add(hillInst);

  // 6. 起点闸门容器（马匹站在 z=0，前门板位于 z=-1.70，GLB 就绪时自动替换）
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x262934, metalness: 0.65, roughness: 0.4 });
  const gatePadMat = new THREE.MeshStandardMaterial({ color: 0x8b1e2d, roughness: 0.68 });
  const gateSlot = new THREE.Group();
  gateSlot.position.set(0, 0, -0.35);
  group.add(gateSlot);

  const proceduralGateGroup = new THREE.Group();
  const gateDoors: THREE.Object3D[] = [];
  const stallSpan = laneCount * laneSpacing;
  const gateBeam = new THREE.Mesh(new THREE.BoxGeometry(stallSpan + 1.2, 0.34, 0.38), ironMat);
  gateBeam.position.set(0, 3.65, -1.35);
  proceduralGateGroup.add(gateBeam);

  const postGeo = new THREE.BoxGeometry(0.14, 3.65, 0.20);
  const dividerGeo = new THREE.BoxGeometry(0.14, 0.85, 2.6);
  const doorBarGeo = new THREE.BoxGeometry(laneSpacing - 0.24, 1.45, 0.08);
  for (let lane = 0; lane <= laneCount; lane++) {
    const gx = (lane - laneCount * 0.5) * laneSpacing;
    const stallPost = new THREE.Mesh(postGeo, ironMat);
    stallPost.position.set(gx, 1.825, -1.35);
    proceduralGateGroup.add(stallPost);

    const divider = new THREE.Mesh(dividerGeo, gatePadMat);
    divider.position.set(gx, 1.45, 0.0);
    proceduralGateGroup.add(divider);

    if (lane < laneCount) {
      const doorPivot = new THREE.Group();
      doorPivot.name = `gate_door_${lane}`;
      doorPivot.position.set(gx + 0.08, 0, -1.35);
      const panel = new THREE.Mesh(doorBarGeo, railMat);
      panel.position.set((laneSpacing - 0.24) * 0.5, 1.35, 0);
      doorPivot.add(panel);
      proceduralGateGroup.add(doorPivot);
      gateDoors.push(doorPivot);
    }
  }
  gateSlot.add(proceduralGateGroup);

  // 7. 皇家大看台群容器（首座紧邻起跑区，便于开局俯视全景展示看台与马道）
  const facadeTex = buildGrandstandFacadeTexture(textures);
  const standFacadeMat = new THREE.MeshStandardMaterial({ map: facadeTex, roughness: 0.72 });
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xd6ccb8, roughness: 0.82 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x7f1d2b, roughness: 0.55 });
  const copperTrimMat = new THREE.MeshStandardMaterial({ color: 0xc29338, metalness: 0.55, roughness: 0.35 });
  const flagCrimsonMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.5, side: THREE.DoubleSide });
  const lanternGlowMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });

  const standPositions: Array<{ x: number; z: number }> = [
    { x: halfTrack + 9.4, z: -20 },
    { x: halfTrack + 9.4, z: -totalLen * 0.38 },
    { x: halfTrack + 9.4, z: -totalLen * 0.72 },
    { x: halfTrack + 9.4, z: -totalLen * 0.94 },
  ];
  const heroGrandstandPos = new THREE.Vector3(standPositions[0].x, 6.2, standPositions[0].z);

  const grandstandProceduralSlot = new THREE.Group();
  const grandstandGlbSlot = new THREE.Group();
  group.add(grandstandProceduralSlot);
  group.add(grandstandGlbSlot);

  // 共享程序化看台几何体与固定旗帜/暖黄煤气路灯
  const hallGeo = new THREE.BoxGeometry(8.2, 6.2, 34);
  const colGeo = new THREE.CylinderGeometry(0.2, 0.24, 6.2, 8);
  const roofGeo = new THREE.CylinderGeometry(3.8, 6.4, 2.8, 4);
  const ridgeGeo = new THREE.BoxGeometry(0.4, 0.4, 31);
  const poleGeo = new THREE.CylinderGeometry(0.06, 0.08, 3.2, 6);
  const bannerGeo = new THREE.PlaneGeometry(2.1, 1.15);
  const lampPostGeo = new THREE.CylinderGeometry(0.07, 0.09, 3.1, 6);
  const bulbGeo = new THREE.SphereGeometry(0.24, 8, 8);

  const lampInst = new THREE.InstancedMesh(lampPostGeo, ironMat, standPositions.length * 3);
  const bulbInst = new THREE.InstancedMesh(bulbGeo, lanternGlowMat, standPositions.length * 3);
  let lIdx = 0;

  // 观众席彩色人群剪影实例化（配合 GLB 看台露台，让看台俯拍更生动）
  const crowdPerStand = 36;
  const crowdGeo = new THREE.CapsuleGeometry(0.20, 0.36, 4, 6);
  const crowdMat = new THREE.MeshStandardMaterial({ roughness: 0.75 });
  const crowdInst = new THREE.InstancedMesh(crowdGeo, crowdMat, standPositions.length * crowdPerStand);
  const crowdPalette = [
    new THREE.Color('#b91c1c'),
    new THREE.Color('#1d4ed8'),
    new THREE.Color('#d97706'),
    new THREE.Color('#e2e8f0'),
    new THREE.Color('#047857'),
    new THREE.Color('#7e22ce'),
    new THREE.Color('#f59e0b'),
  ];
  let cIdx = 0;

  for (const pos of standPositions) {
    // 程序化看台主体（GLB 挂载后释放替换）
    const pav = new THREE.Group();
    pav.position.set(pos.x, 0, pos.z);
    const mainHall = new THREE.Mesh(hallGeo, [
      stoneMat,
      standFacadeMat,
      stoneMat,
      stoneMat,
      stoneMat,
      stoneMat,
    ]);
    mainHall.position.y = 3.1;
    mainHall.castShadow = true;
    pav.add(mainHall);

    for (let c = -3; c <= 3; c++) {
      const col = new THREE.Mesh(colGeo, stoneMat);
      col.position.set(-4.3, 3.1, c * 5);
      pav.add(col);
    }

    const roof = new THREE.Mesh(roofGeo, roofMat);
    roof.rotation.y = Math.PI * 0.25;
    roof.scale.set(0.95, 1, 3.9);
    roof.position.set(0, 7.6, 0);
    pav.add(roof);

    const ridge = new THREE.Mesh(ridgeGeo, copperTrimMat);
    ridge.position.set(0, 9.1, 0);
    pav.add(ridge);
    grandstandProceduralSlot.add(pav);

    // 屋顶迎风旗帜（GLB 与程序化看台共用）
    [-11, 0, 11].forEach((fz) => {
      const pole = new THREE.Mesh(poleGeo, goldMat);
      pole.position.set(pos.x - 3.4, 9.8, pos.z + fz);
      group.add(pole);
      const banner = new THREE.Mesh(bannerGeo, flagCrimsonMat);
      banner.position.set(pos.x - 3.4, 10.6, pos.z + fz + 1.05);
      banner.rotation.y = Math.PI * 0.5;
      group.add(banner);
      flags.push(banner);
    });

    // 看台前缘煤气路灯实例化
    [-12, 0, 12].forEach((lz) => {
      dummy.position.set(pos.x - 6.4, 1.55, pos.z + lz);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      lampInst.setMatrixAt(lIdx, dummy.matrix);

      dummy.position.set(pos.x - 6.4, 3.25, pos.z + lz);
      dummy.updateMatrix();
      bulbInst.setMatrixAt(lIdx, dummy.matrix);
      lIdx += 1;
    });

    // 露台阶梯席彩色观众剪影
    for (let k = 0; k < crowdPerStand; k++) {
      const row = k % 4;
      const col = Math.floor(k / 4);
      const cx = pos.x - 2.7 + row * 1.25;
      const cy = 4.35 + row * 0.55;
      const cz = pos.z - 13.5 + col * 3.2 + (row % 2) * 1.1;
      dummy.position.set(cx, cy, cz);
      dummy.scale.set(1, 0.92 + ((k * 7) % 5) * 0.05, 1);
      dummy.updateMatrix();
      crowdInst.setMatrixAt(cIdx, dummy.matrix);
      crowdInst.setColorAt(cIdx, crowdPalette[(k * 5 + row * 3) % crowdPalette.length]);
      cIdx += 1;
    }
  }
  lampInst.instanceMatrix.needsUpdate = true;
  bulbInst.instanceMatrix.needsUpdate = true;
  crowdInst.instanceMatrix.needsUpdate = true;
  if (crowdInst.instanceColor) {
    crowdInst.instanceColor.needsUpdate = true;
  }
  group.add(lampInst);
  group.add(bulbInst);
  group.add(crowdInst);

  // 8. 每 200 米高清可读距离标牌（共享立柱与板面几何体）
  const signPostGeo = new THREE.CylinderGeometry(0.09, 0.11, 2.4, 8);
  const signBoardGeo = new THREE.BoxGeometry(2.1, 1.05, 0.14);
  for (let m = 200; m < distanceMeters; m += 200) {
    const rem = distanceMeters - m;
    const signTex = buildDistanceSignTexture(rem, textures);
    const signGroup = new THREE.Group();
    signGroup.position.set(-halfTrack - 1.4, 0, -m * worldScale);

    const post = new THREE.Mesh(signPostGeo, railMat);
    post.position.y = 1.2;
    signGroup.add(post);

    const board = new THREE.Mesh(
      signBoardGeo,
      new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.45 }),
    );
    board.position.y = 2.6;
    signGroup.add(board);
    group.add(signGroup);
  }

  // 9. 终点黑白格线、拱门容器、皇家横幅牌匾与可断裂红绸冲线带
  const finishZ = -totalLen;
  const checkerCount = 14;
  const sqW = trackWidth / checkerCount;
  const whiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const blackMat = new THREE.MeshBasicMaterial({ color: 0x111827 });
  const sqGeo = new THREE.PlaneGeometry(sqW, 1.6);
  for (let i = 0; i < checkerCount; i++) {
    const sq = new THREE.Mesh(sqGeo, i % 2 === 0 ? whiteMat : blackMat);
    sq.rotation.x = -Math.PI * 0.5;
    sq.position.set(-halfTrack + sqW * (i + 0.5), 0.03, finishZ);
    group.add(sq);
  }

  const finishArchProceduralSlot = new THREE.Group();
  const finishArchGlbSlot = new THREE.Group();
  group.add(finishArchProceduralSlot);
  group.add(finishArchGlbSlot);

  const crimsonPillarMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.42 });
  [-halfTrack - 0.85, halfTrack + 0.85].forEach((ax) => {
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.2, 1.5), stoneMat);
    plinth.position.set(ax, 0.6, finishZ);
    finishArchProceduralSlot.add(plinth);

    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 5.8, 12), crimsonPillarMat);
    col.position.set(ax, 4.1, finishZ);
    col.castShadow = true;
    finishArchProceduralSlot.add(col);

    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.55, 12, 10), goldMat);
    cap.position.set(ax, 7.35, finishZ);
    finishArchProceduralSlot.add(cap);
  });

  const archFrame = new THREE.Mesh(new THREE.BoxGeometry(trackWidth + 2.8, 1.55, 0.65), copperTrimMat);
  archFrame.position.set(0, 6.4, finishZ);
  finishArchProceduralSlot.add(archFrame);

  const judgeTower = new THREE.Group();
  judgeTower.position.set(-halfTrack - 4.4, 0, finishZ);
  const towerBase = new THREE.Mesh(new THREE.BoxGeometry(3.2, 4.8, 3.2), stoneMat);
  towerBase.position.y = 2.4;
  judgeTower.add(towerBase);
  const towerRoof = new THREE.Mesh(new THREE.ConeGeometry(2.6, 2.2, 4), roofMat);
  towerRoof.rotation.y = Math.PI * 0.25;
  towerRoof.position.y = 5.9;
  judgeTower.add(towerRoof);
  const clockFace = new THREE.Mesh(new THREE.CircleGeometry(0.65, 16), whiteMat);
  clockFace.position.set(0, 3.8, 1.62);
  judgeTower.add(clockFace);
  finishArchProceduralSlot.add(judgeTower);

  // 终点横幅牌匾始终保留在拱门正面
  const bannerTex = buildFinishBannerTexture(textures);
  const archSign = new THREE.Mesh(
    new THREE.PlaneGeometry(trackWidth + 1.8, 1.26),
    new THREE.MeshBasicMaterial({ map: bannerTex }),
  );
  archSign.position.set(0, 6.45, finishZ + 0.46);
  group.add(archSign);

  // 可断裂红绸冲线带
  const ribbonMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0x550000,
    roughness: 0.45,
    side: THREE.DoubleSide,
  });
  const halfRibbonW = trackWidth * 0.5;
  const ribbonGeo = new THREE.PlaneGeometry(halfRibbonW, 0.24);
  const ribbonLeft = new THREE.Mesh(ribbonGeo, ribbonMat);
  ribbonLeft.position.set(-halfRibbonW * 0.5, 1.32, finishZ);
  group.add(ribbonLeft);

  const ribbonRight = new THREE.Mesh(ribbonGeo, ribbonMat);
  ribbonRight.position.set(halfRibbonW * 0.5, 1.32, finishZ);
  group.add(ribbonRight);

  let activeGateDoors: THREE.Object3D[] = gateDoors;
  let currentGateProgress = 0;

  const setGateOpenProgress = (progress: number): void => {
    currentGateProgress = Math.max(0, Math.min(1, progress));
    // 阻尼弹簧微过冲曲线，模拟铁闸弹开撞击感
    const t = currentGateProgress;
    const spring = t >= 1 ? 1 : 1 - Math.pow(1 - t, 3) * Math.cos(t * Math.PI * 1.4);
    const angle = Math.min(1.62, spring * 1.52);
    for (const door of activeGateDoors) {
      door.rotation.y = angle;
    }
  };

  let mountedGrandstand = false;
  let mountedGate = false;
  let mountedArch = false;

  const attachGlbProps: Racecourse3DScene['attachGlbProps'] = ({ grandstand, startingGate, finishArch }) => {
    if (grandstand && !mountedGrandstand) {
      mountedGrandstand = true;
      grandstandProceduralSlot.visible = false;
      // 保留永久赛道与棋盘线共用的材质，仅释放占位网格几何体
      disposeObject3D(grandstandProceduralSlot, { disposeMaterial: false });
      grandstandProceduralSlot.clear();
      for (const pos of standPositions) {
        const clone = grandstand.scene.clone(true);
        clone.position.set(pos.x, 0, pos.z);
        enableShadows(clone);
        grandstandGlbSlot.add(clone);
        glbInstances.push(clone);
      }
    }

    // 标准 starting_gate.glb 为 6 道固定 2.4m 间距，非 6 道赛事（如 4 匹押注赛）保留动态道数程序化闸门防止隔板穿马
    if (startingGate && !mountedGate && laneCount === 6) {
      mountedGate = true;
      proceduralGateGroup.visible = false;
      disposeObject3D(proceduralGateGroup, { disposeMaterial: false });
      gateSlot.remove(proceduralGateGroup);

      const gateClone = startingGate.scene.clone(true);
      enableShadows(gateClone);
      gateSlot.add(gateClone);
      glbInstances.push(gateClone);

      const doors: THREE.Object3D[] = [];
      for (let i = 0; i < 6; i++) {
        const door = gateClone.getObjectByName(`gate_door_${i}`);
        if (door) {
          doors.push(door);
        }
      }
      activeGateDoors = doors;
      setGateOpenProgress(currentGateProgress);
    }

    if (finishArch && !mountedArch) {
      mountedArch = true;
      finishArchProceduralSlot.visible = false;
      disposeObject3D(finishArchProceduralSlot, { disposeMaterial: false });
      finishArchProceduralSlot.clear();

      const archClone = finishArch.scene.clone(true);
      const scaleX = trackWidth / 19.2;
      archClone.scale.set(scaleX, 1, 1);
      archClone.position.set(0, 0, finishZ);
      enableShadows(archClone);
      finishArchGlbSlot.add(archClone);
      glbInstances.push(archClone);
    }
  };

  return {
    group,
    skyDome,
    ribbonLeft,
    ribbonRight,
    flags,
    heroGrandstandPos,
    setGateOpenProgress,
    attachGlbProps,
    dispose: () => {
      // 保留外部 GLB 共享几何体与材质模板，其余程序化场景对象完整释放
      for (const inst of glbInstances) {
        inst.parent?.remove(inst);
      }
      glbInstances.length = 0;
      disposeObject3D(group);
      textures.forEach((tex) => tex.dispose());
    },
  };
};
