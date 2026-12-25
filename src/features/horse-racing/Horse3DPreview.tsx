/**
 * 单马培育详情页 3D 旋转展示框（单 WebGL 上下文策略：挂载期仅创建 1 个 WebGLRenderer，
 * 切换马匹时仅替换展台上的 3D 模型实例，避免重复创建与耗尽浏览器 WebGL 上下文配额）。
 */

import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import * as THREE from 'three';
import { Footprints, Rotate3d } from 'lucide-react';
import { getSettings } from '../../lib/settings';
import { HorsePortrait } from './HorsePortrait';
import { createHorse3DRig, disposeObject3D, loadHorseGlbTemplate, type Horse3DRig } from './horse3DModel';
import type { Horse } from './horseRaceTypes';

/** 单马 3D 展示框属性 */
export interface Horse3DPreviewProps {
  /** 当前选中查看的马匹实体 */
  horse: Horse;
}

export const Horse3DPreview: React.FC<Horse3DPreviewProps> = ({ horse }) => {
  const { t } = useTranslation('horseracing');
  const hostRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<THREE.Group | null>(null);
  const rigRef = useRef<Horse3DRig | null>(null);
  const [motionMode, setMotionMode] = useState<'idle' | 'walk'>('idle');
  const [webglFailed, setWebglFailed] = useState(false);

  const modeRef = useRef(motionMode);
  modeRef.current = motionMode;
  const yawRef = useRef(0.68);
  const draggingRef = useRef(false);
  const lastXRef = useRef(0);

  // 渲染器、灯光与展台底座仅在组件挂载时初始化一次
  useEffect(() => {
    const container = hostRef.current;
    if (!container) {
      return;
    }

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch {
      setWebglFailed(true);
      return;
    }
    setWebglFailed(false);

    const width = Math.max(240, container.clientWidth);
    const height = Math.max(170, container.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#191b26');

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 60);
    camera.position.set(0, 1.85, 4.35);
    camera.lookAt(0, 1.15, 0);

    const hemi = new THREE.HemisphereLight(0xfef3c7, 0x262938, 1.15);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff1d6, 1.75);
    keyLight.position.set(3.5, 5.5, 4);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(512, 512);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.85);
    rimLight.position.set(-4, 3, -3.5);
    scene.add(rimLight);

    const pedestal = new THREE.Group();
    const baseDisk = new THREE.Mesh(
      new THREE.CylinderGeometry(1.45, 1.56, 0.14, 32),
      new THREE.MeshStandardMaterial({ color: 0x3b2c22, roughness: 0.78, metalness: 0.1 }),
    );
    baseDisk.position.y = -0.07;
    baseDisk.receiveShadow = true;
    pedestal.add(baseDisk);

    const brassTrim = new THREE.Mesh(
      new THREE.TorusGeometry(1.48, 0.025, 8, 40),
      new THREE.MeshStandardMaterial({ color: 0xd4a33b, metalness: 0.72, roughness: 0.28 }),
    );
    brassTrim.rotation.x = Math.PI * 0.5;
    brassTrim.position.y = 0.01;
    pedestal.add(brassTrim);

    const turfTop = new THREE.Mesh(
      new THREE.CylinderGeometry(1.36, 1.36, 0.02, 32),
      new THREE.MeshStandardMaterial({ color: 0x2c5a34, roughness: 0.92 }),
    );
    turfTop.position.y = 0.01;
    turfTop.receiveShadow = true;
    pedestal.add(turfTop);
    scene.add(pedestal);

    const stage = new THREE.Group();
    scene.add(stage);
    stageRef.current = stage;

    let rafId = 0;
    const onContextLost = (event: Event) => {
      event.preventDefault();
      cancelAnimationFrame(rafId);
      setWebglFailed(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(240, Math.floor(entry.contentRect.width));
        const h = Math.max(170, Math.floor(entry.contentRect.height));
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    });
    resizeObserver.observe(container);

    let lastNow = performance.now();
    let phase = 0;
    const reduceMotion = getSettings().reduceMotion;

    const animate = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.005, (now - lastNow) / 1000));
      lastNow = now;
      if (!draggingRef.current && !reduceMotion) {
        yawRef.current += dt * 0.24;
      }
      stage.rotation.y = yawRef.current;
      pedestal.rotation.y = yawRef.current;

      phase += dt * (modeRef.current === 'walk' ? 4.4 : 1.6);
      rigRef.current?.updatePose({
        mode: modeRef.current,
        phase,
        dt,
        speedRatio: modeRef.current === 'walk' ? 0.4 : 0,
        isSprinting: false,
        surgeActive: false,
      });

      renderer.render(scene, camera);
      rafId = requestAnimationFrame(animate);
    };
    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      resizeObserver.disconnect();
      if (rigRef.current) {
        stage.remove(rigRef.current.root);
        rigRef.current.dispose();
        rigRef.current = null;
      }
      stageRef.current = null;
      disposeObject3D(pedestal);
      keyLight.dispose();
      rimLight.dispose();
      hemi.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      container.innerHTML = '';
    };
  }, []);

  // 切换选中马匹时仅替换展台上的 3D 马体，不重建 WebGL 上下文
  const coatKey = `${horse.coat.id}_${horse.coat.body}_${horse.coat.mane}`;
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) {
      return;
    }
    let cancelled = false;
    void loadHorseGlbTemplate().then((glb) => {
      if (cancelled || !stageRef.current) {
        return;
      }
      if (rigRef.current) {
        stageRef.current.remove(rigRef.current.root);
        rigRef.current.dispose();
        rigRef.current = null;
      }
      const nextRig = createHorse3DRig({
        breed: horse.breed,
        coat: horse.coat,
        withJockey: false,
        glbTemplate: glb,
      });
      stageRef.current.add(nextRig.root);
      rigRef.current = nextRig;
    });
    return () => {
      cancelled = true;
    };
  }, [horse.id, horse.breed, coatKey]);

  if (webglFailed) {
    return (
      <div className="relative h-44 rounded-2xl border-2 border-black overflow-hidden bg-[#191b26] flex items-center justify-center p-2">
        <HorsePortrait
          breed={horse.breed}
          coat={horse.coat}
          alt={horse.name}
          fit="contain"
          loading="eager"
          className="h-full w-full"
        />
      </div>
    );
  }

  return (
    <div className="relative h-48 rounded-2xl border-2 border-black overflow-hidden bg-[#191b26] shadow-[inset_0_0_24px_rgba(0,0,0,0.65)] select-none">
      <div
        ref={hostRef}
        onPointerDown={(e) => {
          draggingRef.current = true;
          lastXRef.current = e.clientX;
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (!draggingRef.current) {
            return;
          }
          const dx = e.clientX - lastXRef.current;
          lastXRef.current = e.clientX;
          yawRef.current += dx * 0.012;
        }}
        onPointerUp={(e) => {
          draggingRef.current = false;
          if (e.currentTarget.hasPointerCapture(e.pointerId)) {
            e.currentTarget.releasePointerCapture(e.pointerId);
          }
        }}
        onPointerCancel={() => {
          draggingRef.current = false;
        }}
        className="w-full h-full cursor-grab active:cursor-grabbing touch-none"
      />

      <div className="absolute top-2 left-2 pointer-events-none bg-black/70 border border-white/15 rounded-lg px-2 py-0.5 text-[10px] font-bold text-amber-200 flex items-center gap-1">
        <Rotate3d size={11} />
        <span>{t('stable.dragRotate3D')}</span>
      </div>

      <button
        onClick={() => setMotionMode((m) => (m === 'idle' ? 'walk' : 'idle'))}
        className="absolute bottom-2 right-2 bg-[#2a2d3e]/95 hover:bg-[#383d54] text-amber-200 text-[10px] font-black px-2.5 py-1 rounded-xl border-2 border-black shadow-[0_2px_0_#000] cursor-pointer flex items-center gap-1"
      >
        <Footprints size={11} />
        <span>{motionMode === 'idle' ? t('stable.previewWalk') : t('stable.previewIdle')}</span>
      </button>
    </div>
  );
};
