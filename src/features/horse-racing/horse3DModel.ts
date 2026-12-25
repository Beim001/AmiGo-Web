/**
 * 原生 Three.js 马匹与跑场 GLB 模型管线：
 * 异步加载 public/models/ 下的 horse.glb、grandstand.glb、starting_gate.glb、finish_arch.glb，
 * 缺失时回退为多关节程序化 3D 马体，并支持外部 GLB 归一化、按材质槽精准着色与骑师挂载。
 */

import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { breedById } from './horseData';
import type { CoatPalette, HorseBreedId } from './horseRaceTypes';

/** 可驱动的 3D 马匹实例句柄，统一屏蔽 GLB 骨骼动画与程序化分部件动画差异 */
export interface Horse3DRig {
  /** 供外部挂载到场景的根节点 */
  root: THREE.Group;
  /** 标识当前实例是否来自外部 GLB 模型 */
  isGlb: boolean;
  /** 按当前动画模式与步频相位更新一帧骨骼、骑师或分部件姿态 */
  updatePose: (params: {
    mode: 'idle' | 'walk' | 'gallop';
    phase: number;
    dt: number;
    speedRatio: number;
    isSprinting: boolean;
    surgeActive: boolean;
  }) => void;
  /** 切换主角马匹与骑师整体可见性（第一人称骑乘视角下隐藏第三人称躯干） */
  setVisibleBody: (visible: boolean) => void;
  /** 仅隐藏或显示骑师头部网格，用于开局运镜最后 0.5 秒切入第一人称时防穿模 */
  setRiderHeadVisible: (visible: boolean) => void;
  /** 释放当前实例独享的材质、几何体与动画缓存 */
  dispose: () => void;
}

const MODELS_BASE = `${import.meta.env.BASE_URL}models/`;
const glbCache = new Map<string, Promise<GLTF | null>>();

const loadCachedGlb = (filename: string): Promise<GLTF | null> => {
  const existing = glbCache.get(filename);
  if (existing) {
    return existing;
  }
  const promise = new Promise<GLTF | null>((resolve) => {
    const loader = new GLTFLoader();
    loader.load(
      `${MODELS_BASE}${filename}`,
      (gltf) => resolve(gltf),
      undefined,
      () => resolve(null),
    );
  });
  glbCache.set(filename, promise);
  return promise;
};

/** 异步加载马匹骨骼模型 horse.glb；缺失或加载失败时缓存 null */
export const loadHorseGlbTemplate = (): Promise<GLTF | null> => loadCachedGlb('horse.glb');

/** 异步加载皇家看台主亭模型 grandstand.glb */
export const loadGrandstandGlbTemplate = (): Promise<GLTF | null> => loadCachedGlb('grandstand.glb');

/** 异步加载起点闸门模型 starting_gate.glb */
export const loadStartingGateGlbTemplate = (): Promise<GLTF | null> => loadCachedGlb('starting_gate.glb');

/** 异步加载终点拱门与裁判钟楼模型 finish_arch.glb */
export const loadFinishArchGlbTemplate = (): Promise<GLTF | null> => loadCachedGlb('finish_arch.glb');

/** 递归去重释放 Three.js 对象树中的几何体、材质与实例化网格，可按需跳过共享几何体或共享材质 */
export const disposeObject3D = (
  root: THREE.Object3D,
  options?: { disposeGeometry?: boolean; disposeMaterial?: boolean },
): void => {
  const disposeGeometry = options?.disposeGeometry !== false;
  const disposeMaterial = options?.disposeMaterial !== false;
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();

  root.traverse((obj) => {
    if (obj instanceof THREE.InstancedMesh) {
      obj.dispose();
    }
    if (obj instanceof THREE.Mesh) {
      if (disposeGeometry && obj.geometry) {
        geometries.add(obj.geometry);
      }
      if (disposeMaterial) {
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => materials.add(m));
        } else if (obj.material) {
          materials.add(obj.material);
        }
      }
    }
  });

  geometries.forEach((g) => g.dispose());
  materials.forEach((m) => m.dispose());
};

interface JockeyRig {
  group: THREE.Group;
  headGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  update: (mode: 'idle' | 'walk' | 'gallop', phase: number, isSprinting: boolean) => void;
}

const createJockeyRig = (coat: CoatPalette): JockeyRig => {
  const group = new THREE.Group();

  const silkPrimaryMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(coat.silkPrimary),
    roughness: 0.52,
  });
  const silkSecondaryMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(coat.silkSecondary),
    roughness: 0.52,
  });
  const breechesMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.72 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x1e1410, roughness: 0.45 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xe6bfa0, roughness: 0.65 });

  const torsoPivot = new THREE.Group();
  group.add(torsoPivot);

  const riderTorso = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.32, 6, 10), silkPrimaryMat);
  riderTorso.position.set(0, 0.30, -0.06);
  riderTorso.rotation.x = -0.68;
  riderTorso.castShadow = true;
  torsoPivot.add(riderTorso);

  const sash = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.09, 0.20), silkSecondaryMat);
  sash.position.set(0, 0.31, -0.06);
  sash.rotation.x = -0.68;
  torsoPivot.add(sash);

  // 独立头部与头盔节点，第一人称过渡期单独隐藏防止相机穿模
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.48, -0.26);
  torsoPivot.add(headGroup);

  const headSphere = new THREE.Mesh(new THREE.SphereGeometry(0.115, 10, 8), skinMat);
  headGroup.add(headSphere);

  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.135, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.62), silkPrimaryMat);
  helmet.position.set(0, 0.03, 0);
  helmet.castShadow = true;
  headGroup.add(helmet);

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.025, 0.11), bootMat);
  visor.position.set(0, 0.04, -0.13);
  visor.rotation.x = 0.22;
  headGroup.add(visor);

  const capDot = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 6), silkSecondaryMat);
  capDot.position.set(0, 0.17, 0);
  headGroup.add(capDot);

  // 双臂与手套握缰
  const makeArm = (side: -1 | 1): THREE.Group => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.19, 0.36, -0.14);
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.044, 0.34, 7), silkPrimaryMat);
    sleeve.position.set(0, -0.08, -0.14);
    sleeve.rotation.x = Math.PI * 0.38;
    arm.add(sleeve);

    const glove = new THREE.Mesh(new THREE.SphereGeometry(0.048, 7, 6), bootMat);
    glove.position.set(0, -0.14, -0.30);
    arm.add(glove);
    return arm;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  torsoPivot.add(leftArm);
  torsoPivot.add(rightArm);

  // 马裤与高筒骑马靴
  const thighGeo = new THREE.CylinderGeometry(0.072, 0.058, 0.32, 7);
  const bootGeo = new THREE.CylinderGeometry(0.055, 0.048, 0.28, 7);
  for (const side of [-1, 1] as const) {
    const thigh = new THREE.Mesh(thighGeo, breechesMat);
    thigh.position.set(side * 0.25, 0.02, -0.04);
    thigh.rotation.z = side * -0.24;
    thigh.rotation.x = 0.42;
    group.add(thigh);

    const boot = new THREE.Mesh(bootGeo, bootMat);
    boot.position.set(side * 0.29, -0.20, 0.02);
    boot.rotation.x = -0.25;
    group.add(boot);
  }

  return {
    group,
    headGroup,
    leftArm,
    rightArm,
    update: (mode, phase, isSprinting) => {
      if (mode === 'idle') {
        torsoPivot.rotation.x = 0.18 + Math.sin(phase * 1.1) * 0.03;
        const reinAdjust = Math.sin(phase * 1.5) * 0.08;
        leftArm.rotation.x = reinAdjust;
        rightArm.rotation.x = -reinAdjust * 0.7;
        return;
      }
      if (mode === 'walk') {
        torsoPivot.rotation.x = 0.10 + Math.sin(phase) * 0.04;
        leftArm.rotation.x = Math.sin(phase) * 0.05;
        rightArm.rotation.x = Math.sin(phase) * 0.05;
        return;
      }
      torsoPivot.rotation.x = (isSprinting ? -0.28 : -0.12) + Math.cos(phase) * 0.06;
      const pump = Math.sin(phase + 0.3) * (isSprinting ? 0.18 : 0.10);
      leftArm.rotation.x = pump;
      rightArm.rotation.x = pump;
    },
  };
};

const createProceduralLeg = (
  bodyMat: THREE.MeshStandardMaterial,
  markingMat: THREE.MeshStandardMaterial,
  hoofMat: THREE.MeshStandardMaterial,
): { upper: THREE.Group; lower: THREE.Group } => {
  const upper = new THREE.Group();
  const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.08, 0.56, 8), bodyMat);
  thigh.position.y = -0.28;
  thigh.castShadow = true;
  upper.add(thigh);

  const lower = new THREE.Group();
  lower.position.y = -0.54;
  const cannon = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.058, 0.48, 8), bodyMat);
  cannon.position.y = -0.22;
  cannon.castShadow = true;
  lower.add(cannon);

  const sock = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.06, 0.14, 8), markingMat);
  sock.position.y = -0.42;
  lower.add(sock);

  const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.075, 0.1, 8), hoofMat);
  hoof.position.y = -0.5;
  lower.add(hoof);

  upper.add(lower);
  return { upper, lower };
};

/** 构造参数化分部件 3D 马匹（作为 horse.glb 缺失时的程序化回退） */
const buildProceduralHorseRig = (params: {
  breed: HorseBreedId;
  coat: CoatPalette;
  withJockey: boolean;
}): Horse3DRig => {
  const profile = breedById(params.breed).modelProfile;
  const root = new THREE.Group();
  const bodyRoot = new THREE.Group();
  bodyRoot.scale.set(profile.scaleX, profile.scaleY, profile.scaleZ);
  root.add(bodyRoot);

  const bodyMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(params.coat.body),
    metalness: profile.metalness,
    roughness: profile.roughness,
  });
  const shadeMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(params.coat.shade),
    metalness: profile.metalness * 0.85,
    roughness: Math.min(0.95, profile.roughness + 0.08),
  });
  const maneMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(params.coat.mane),
    roughness: 0.82,
    metalness: 0.05,
  });
  const markingMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(params.coat.marking),
    roughness: 0.72,
  });
  const hoofMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1f, roughness: 0.55 });
  const leatherMat = new THREE.MeshStandardMaterial({ color: 0x4a2914, roughness: 0.62 });
  const padMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.75 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xf5b822, metalness: 0.7, roughness: 0.25 });

  const pelvis = new THREE.Group();
  pelvis.position.y = 1.24;
  bodyRoot.add(pelvis);

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.36, 0.92, 8, 14), bodyMat);
  torso.rotation.x = Math.PI * 0.5;
  torso.castShadow = true;
  pelvis.add(torso);

  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.37, 12, 10), bodyMat);
  chest.position.set(0, 0.04, -0.46);
  chest.scale.set(0.96, 1.05, 0.95);
  chest.castShadow = true;
  pelvis.add(chest);

  const rump = new THREE.Mesh(new THREE.SphereGeometry(0.38, 12, 10), shadeMat);
  rump.position.set(0, 0.05, 0.48);
  rump.scale.set(0.98, 1.04, 1.04);
  rump.castShadow = true;
  pelvis.add(rump);

  const neckPivot = new THREE.Group();
  neckPivot.position.set(0, 0.22, -0.62);
  pelvis.add(neckPivot);

  const neckLen = 0.72 * profile.neckLength;
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, neckLen, 10), bodyMat);
  neck.position.set(0, neckLen * 0.42, -0.22);
  neck.rotation.x = -0.58;
  neck.castShadow = true;
  neckPivot.add(neck);

  const mane = new THREE.Mesh(new THREE.BoxGeometry(0.08, neckLen * 0.92, 0.16), maneMat);
  mane.position.set(0, neckLen * 0.48, -0.1);
  mane.rotation.x = -0.58;
  neckPivot.add(mane);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, neckLen * 0.8, -0.44);
  neckPivot.add(headGroup);

  const skull = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.24, 0.34), bodyMat);
  skull.rotation.x = 0.38;
  skull.castShadow = true;
  headGroup.add(skull);

  const muzzle = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.28), shadeMat);
  muzzle.position.set(0, -0.1, -0.24);
  muzzle.rotation.x = 0.42;
  headGroup.add(muzzle);

  const blaze = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, 0.26), markingMat);
  blaze.position.set(0, 0.08, -0.12);
  blaze.rotation.x = 0.4;
  headGroup.add(blaze);

  const bridle = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.018, 6, 12), leatherMat);
  bridle.position.set(0, -0.07, -0.22);
  bridle.rotation.y = Math.PI * 0.5;
  headGroup.add(bridle);

  const earGeo = new THREE.ConeGeometry(0.042, 0.16, 6);
  const leftEar = new THREE.Mesh(earGeo, bodyMat);
  leftEar.position.set(-0.08, 0.19, 0.02);
  headGroup.add(leftEar);

  const rightEar = new THREE.Mesh(earGeo, bodyMat);
  rightEar.position.set(0.08, 0.19, 0.02);
  headGroup.add(rightEar);

  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.14, 0.8);
  pelvis.add(tailPivot);

  const tailTop = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 0.46, 8), maneMat);
  tailTop.position.set(0, -0.18, 0.12);
  tailTop.rotation.x = 0.52;
  tailPivot.add(tailTop);

  const tailTip = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.42, 8), maneMat);
  tailTip.position.set(0, -0.5, 0.22);
  tailTip.rotation.x = Math.PI + 0.16;
  tailPivot.add(tailTip);

  const saddlePad = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.08, 0.62), padMat);
  saddlePad.position.set(0, 0.34, -0.02);
  pelvis.add(saddlePad);

  const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.14, 0.52), leatherMat);
  saddle.position.set(0, 0.41, -0.02);
  pelvis.add(saddle);

  if (params.breed === 'imperial_stud') {
    const trim = new THREE.Mesh(new THREE.BoxGeometry(0.79, 0.04, 0.65), goldMat);
    trim.position.set(0, 0.32, -0.02);
    pelvis.add(trim);
  }

  const frontLeft = createProceduralLeg(bodyMat, markingMat, hoofMat);
  frontLeft.upper.position.set(-0.21, -0.1, -0.48);
  pelvis.add(frontLeft.upper);

  const frontRight = createProceduralLeg(bodyMat, markingMat, hoofMat);
  frontRight.upper.position.set(0.21, -0.1, -0.48);
  pelvis.add(frontRight.upper);

  const backLeft = createProceduralLeg(bodyMat, markingMat, hoofMat);
  backLeft.upper.position.set(-0.22, -0.08, 0.5);
  pelvis.add(backLeft.upper);

  const backRight = createProceduralLeg(bodyMat, markingMat, hoofMat);
  backRight.upper.position.set(0.22, -0.08, 0.5);
  pelvis.add(backRight.upper);

  const jockey = params.withJockey ? createJockeyRig(params.coat) : null;
  if (jockey) {
    jockey.group.position.set(0, 0.46, -0.02);
    pelvis.add(jockey.group);
  }

  const auraMat = new THREE.MeshBasicMaterial({
    color: 0xfde047,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
  });
  const auraRing = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.96, 20), auraMat);
  auraRing.rotation.x = -Math.PI * 0.5;
  auraRing.position.y = 0.04;
  root.add(auraRing);

  const updatePose: Horse3DRig['updatePose'] = ({ mode, phase, speedRatio, isSprinting, surgeActive }) => {
    if (mode === 'idle') {
      const breath = Math.sin(phase * 1.4);
      pelvis.position.y = 1.24 + breath * 0.018;
      pelvis.rotation.x = 0;
      neckPivot.rotation.x = 0.04 + breath * 0.05;
      tailPivot.rotation.z = Math.sin(phase * 1.1) * 0.14;
      tailPivot.rotation.x = 0;
      leftEar.rotation.x = 0;
      rightEar.rotation.x = 0;
      frontLeft.upper.rotation.x = 0;
      frontLeft.lower.rotation.x = 0;
      frontRight.upper.rotation.x = 0;
      frontRight.lower.rotation.x = 0;
      backLeft.upper.rotation.x = 0;
      backLeft.lower.rotation.x = 0;
      backRight.upper.rotation.x = 0;
      backRight.lower.rotation.x = 0;
      jockey?.update('idle', phase, false);
      auraMat.opacity = 0;
      return;
    }

    const isWalk = mode === 'walk';
    const amp = isWalk ? 0.36 : 0.72 + Math.min(0.28, speedRatio * 0.18);
    const bounce = isWalk ? Math.abs(Math.sin(phase)) * 0.035 : Math.abs(Math.sin(phase)) * 0.13;
    pelvis.position.y = 1.24 + bounce;
    pelvis.rotation.x = isWalk ? Math.sin(phase) * 0.03 : Math.sin(phase) * 0.11;

    neckPivot.rotation.x = (isSprinting ? 0.24 : 0.08) + Math.sin(phase + 0.5) * (isWalk ? 0.06 : 0.18);
    const earPin = isSprinting ? -0.58 : -0.1;
    leftEar.rotation.x = earPin;
    rightEar.rotation.x = earPin;

    tailPivot.rotation.z = Math.sin(phase * 1.2) * (isWalk ? 0.18 : 0.34);
    tailPivot.rotation.x = isWalk ? 0.12 : 0.32 + Math.cos(phase) * 0.18;

    const swing = (leg: { upper: THREE.Group; lower: THREE.Group }, off: number, isBack: boolean) => {
      const s = Math.sin(phase + off);
      const c = Math.cos(phase + off);
      leg.upper.rotation.x = s * amp;
      leg.lower.rotation.x = isBack ? Math.max(0, -c) * amp * 0.75 : -Math.max(0, c) * amp * 0.85;
    };
    swing(frontLeft, 0.2, false);
    swing(frontRight, isWalk ? Math.PI + 0.2 : 1.1, false);
    swing(backLeft, isWalk ? Math.PI * 0.5 : 3.2, true);
    swing(backRight, isWalk ? Math.PI * 1.5 : 4.2, true);

    if (jockey) {
      jockey.group.position.y = 0.46 - (isSprinting ? 0.05 : 0) + Math.cos(phase) * 0.035;
      jockey.update(mode, phase, isSprinting);
    }

    auraMat.opacity = surgeActive ? 0.55 : isSprinting ? 0.26 : 0;
    auraRing.rotation.z = phase * 0.5;
  };

  return {
    root,
    isGlb: false,
    updatePose,
    setVisibleBody: (visible: boolean) => {
      bodyRoot.visible = visible;
    },
    setRiderHeadVisible: (visible: boolean) => {
      if (jockey) {
        jockey.headGroup.visible = visible;
      }
    },
    dispose: () => disposeObject3D(root),
  };
};

const NAMED_COAT_SLOTS = new Set(['coat_body', 'coat_shade', 'mane_tail', 'marking', 'saddle_pad']);

/** 创建 3D 马匹实例：存在 GLB 模板时克隆并绑定骨骼动画与骑师，否则启用程序化分部件马体 */
export const createHorse3DRig = (params: {
  breed: HorseBreedId;
  coat: CoatPalette;
  withJockey: boolean;
  glbTemplate: GLTF | null;
}): Horse3DRig => {
  if (!params.glbTemplate) {
    return buildProceduralHorseRig(params);
  }

  const profile = breedById(params.breed).modelProfile;
  const root = new THREE.Group();
  const bodyRoot = new THREE.Group();
  root.add(bodyRoot);

  const cloned = SkeletonUtils.clone(params.glbTemplate.scene);

  // 自动归一化外部 GLB 尺寸与接地原点，兼容第三方不同量纲模型
  const rawBox = new THREE.Box3().setFromObject(cloned);
  const rawSize = new THREE.Vector3();
  rawBox.getSize(rawSize);
  let unitScale = 1;
  if (rawSize.y > 0.05 && (rawSize.y < 1.3 || rawSize.y > 2.8)) {
    unitScale = 2.15 / rawSize.y;
  }
  cloned.position.y -= rawBox.min.y * unitScale * profile.scaleY;
  cloned.scale.set(
    unitScale * profile.scaleX,
    unitScale * profile.scaleY,
    unitScale * profile.scaleZ,
  );

  // 检测是否采用项目标准命名材质槽，避免误染鞍具、马蹄与黄铜五金
  let hasNamedSlots = false;
  cloned.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj.material) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (NAMED_COAT_SLOTS.has(m.name.toLowerCase())) {
          hasNamedSlots = true;
        }
      }
    }
  });

  const coatBodyColor = new THREE.Color(params.coat.body);
  const coatShadeColor = new THREE.Color(params.coat.shade);
  const maneColor = new THREE.Color(params.coat.mane);
  const markingColor = new THREE.Color(params.coat.marking);

  cloned.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
      if (obj.material) {
        const clonedMat = Array.isArray(obj.material)
          ? obj.material.map((m) => m.clone())
          : obj.material.clone();
        const mats = Array.isArray(clonedMat) ? clonedMat : [clonedMat];
        for (const mat of mats) {
          if (mat instanceof THREE.MeshStandardMaterial) {
            const slot = mat.name.toLowerCase();
            if (hasNamedSlots) {
              if (slot === 'coat_body') {
                mat.color.copy(coatBodyColor);
                mat.metalness = profile.metalness;
                mat.roughness = profile.roughness;
              } else if (slot === 'coat_shade') {
                mat.color.copy(coatShadeColor);
                mat.metalness = profile.metalness * 0.85;
                mat.roughness = Math.min(0.95, profile.roughness + 0.08);
              } else if (slot === 'mane_tail') {
                mat.color.copy(maneColor);
                mat.metalness = 0.05;
                mat.roughness = 0.82;
              } else if (slot === 'marking') {
                mat.color.copy(markingColor);
                mat.roughness = 0.72;
              } else if (slot === 'saddle_pad' && params.breed === 'imperial_stud') {
                mat.color.setHex(0xfef3c7);
              }
            } else {
              mat.color.lerp(coatBodyColor, 0.72);
              mat.metalness = Math.max(mat.metalness, profile.metalness);
              mat.roughness = profile.roughness;
            }
          }
        }
        obj.material = clonedMat;
      }
    }
  });
  bodyRoot.add(cloned);

  // 赛场模式下为 GLB 马匹挂载同步起伏的骑师模型
  const jockey = params.withJockey ? createJockeyRig(params.coat) : null;
  const jockeyBaseY = 1.60 * profile.scaleY;
  if (jockey) {
    jockey.group.position.set(0, jockeyBaseY, 0.02 * profile.scaleZ);
    jockey.group.scale.setScalar(Math.max(0.88, Math.min(1.08, profile.scaleY)));
    bodyRoot.add(jockey.group);
  }

  const auraMat = new THREE.MeshBasicMaterial({
    color: 0xfde047,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
  });
  const auraGeo = new THREE.RingGeometry(0.62, 0.96, 20);
  const auraRing = new THREE.Mesh(auraGeo, auraMat);
  auraRing.rotation.x = -Math.PI * 0.5;
  auraRing.position.y = 0.04;
  root.add(auraRing);

  const mixer = new THREE.AnimationMixer(cloned);
  const clips = params.glbTemplate.animations ?? [];
  const findClip = (names: string[]) =>
    clips.find((c) => names.some((n) => c.name.toLowerCase().includes(n))) ?? clips[0];
  const idleClip = findClip(['idle', 'stand', 'breath']);
  const walkClip = findClip(['walk', 'trot']);
  const gallopClip = findClip(['gallop', 'run', 'sprint']);

  const actions = {
    idle: idleClip ? mixer.clipAction(idleClip) : null,
    walk: walkClip ? mixer.clipAction(walkClip) : null,
    gallop: gallopClip ? mixer.clipAction(gallopClip) : null,
  };
  let activeMode: 'idle' | 'walk' | 'gallop' | null = null;

  return {
    root,
    isGlb: true,
    updatePose: ({ mode, phase, dt, speedRatio, isSprinting, surgeActive }) => {
      if (activeMode !== mode) {
        const prevAction = activeMode ? actions[activeMode] : null;
        const nextAction = actions[mode];
        activeMode = mode;
        if (nextAction) {
          nextAction.reset();
          if (prevAction && prevAction !== nextAction) {
            nextAction.play();
            prevAction.crossFadeTo(nextAction, 0.22, false);
          } else {
            nextAction.fadeIn(0.18).play();
          }
        }
      }
      const rate = mode === 'gallop' ? 1.05 + speedRatio * 0.9 : mode === 'walk' ? 0.95 : 0.85;
      mixer.timeScale = rate;
      mixer.update(dt);

      if (jockey) {
        const bounce =
          mode === 'gallop'
            ? Math.sin(phase) * 0.09 - (isSprinting ? 0.06 : 0)
            : mode === 'walk'
              ? Math.abs(Math.sin(phase)) * 0.025
              : Math.sin(phase * 1.4) * 0.012;
        jockey.group.position.y = jockeyBaseY + bounce;
        jockey.update(mode, phase, isSprinting);
      }

      auraMat.opacity = surgeActive ? 0.55 : isSprinting ? 0.26 : 0;
      auraRing.rotation.z = phase * 0.5;
    },
    setVisibleBody: (visible: boolean) => {
      bodyRoot.visible = visible;
    },
    setRiderHeadVisible: (visible: boolean) => {
      if (jockey) {
        jockey.headGroup.visible = visible;
      }
    },
    dispose: () => {
      mixer.stopAllAction();
      mixer.uncacheRoot(cloned);
      // 保留 glbTemplate 共享几何体，仅释放克隆材质、骑师与本实例流光环资源
      disposeObject3D(cloned, { disposeGeometry: false });
      if (jockey) {
        disposeObject3D(jockey.group);
      }
      auraGeo.dispose();
      auraMat.dispose();
    },
  };
};
