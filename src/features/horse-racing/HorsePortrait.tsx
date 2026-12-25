/**
 * 赛马 2D 透明底立绘展示组件。
 * 在保持品种专属油画轮廓的基础上，当个体毛色与品种默认立绘毛色不一致时，
 * 利用 WebP 透明通道做像素级遮罩着色，使同品种不同毛色在卡片与回退视图中视觉可区分。
 */

import React from 'react';
import { horsePortraitUrl } from './horseData';
import type { CoatPalette, HorseBreedId } from './horseRaceTypes';

/** 赛马立绘组件属性 */
export interface HorsePortraitProps {
  /** 马匹品种编号 */
  breed: HorseBreedId;
  /** 马匹毛色配置，用于同品种异毛色的非破坏性遮罩着色 */
  coat?: CoatPalette;
  /** 无障碍替代文本 */
  alt: string;
  /** 外层容器样式 */
  className?: string;
  /** 图片裁剪模式 */
  fit?: 'contain' | 'cover';
  /** 浏览器懒加载策略 */
  loading?: 'lazy' | 'eager';
}

const BREED_NATIVE_COAT: Record<HorseBreedId, string> = {
  mongolian: 'dun',
  kazakh: 'bay',
  karabair: 'bay',
  don: 'golden_chestnut',
  orlov_trotter: 'dapple_grey',
  budyonny: 'red_chestnut',
  akhal_teke: 'golden_akhal',
  imperial_stud: 'white',
};

interface CoatStyleTuning {
  filter: string;
  overlayOpacity: number;
  blendMode: React.CSSProperties['mixBlendMode'];
}

const COAT_TUNING: Record<string, CoatStyleTuning> = {
  black: {
    filter: 'saturate(0.18) brightness(0.42) contrast(1.25)',
    overlayOpacity: 0.42,
    blendMode: 'multiply',
  },
  white: {
    filter: 'saturate(0.12) brightness(1.38) contrast(0.92)',
    overlayOpacity: 0.36,
    blendMode: 'screen',
  },
  dapple_grey: {
    filter: 'saturate(0.14) brightness(1.16) contrast(1.06)',
    overlayOpacity: 0.45,
    blendMode: 'color',
  },
  palomino: {
    filter: 'saturate(0.95) brightness(1.14) contrast(1.02)',
    overlayOpacity: 0.56,
    blendMode: 'color',
  },
  golden_akhal: {
    filter: 'saturate(1.18) brightness(1.12) contrast(1.06)',
    overlayOpacity: 0.62,
    blendMode: 'color',
  },
  golden_chestnut: {
    filter: 'saturate(1.08) brightness(1.02) contrast(1.04)',
    overlayOpacity: 0.58,
    blendMode: 'color',
  },
  chestnut: {
    filter: 'saturate(1.06) brightness(0.92) contrast(1.06)',
    overlayOpacity: 0.62,
    blendMode: 'color',
  },
  red_chestnut: {
    filter: 'saturate(1.18) brightness(0.88) contrast(1.08)',
    overlayOpacity: 0.68,
    blendMode: 'color',
  },
  bay: {
    filter: 'saturate(0.92) brightness(0.84) contrast(1.08)',
    overlayOpacity: 0.6,
    blendMode: 'color',
  },
  dun: {
    filter: 'saturate(0.76) brightness(0.98) contrast(1.02)',
    overlayOpacity: 0.55,
    blendMode: 'color',
  },
};

export const HorsePortrait: React.FC<HorsePortraitProps> = ({
  breed,
  coat,
  alt,
  className = '',
  fit = 'contain',
  loading = 'lazy',
}) => {
  const src = horsePortraitUrl(breed);
  const needsTint = Boolean(coat && coat.id !== BREED_NATIVE_COAT[breed]);
  const tuning = needsTint && coat ? (COAT_TUNING[coat.id] ?? COAT_TUNING.bay) : null;
  const fitClass = fit === 'cover' ? 'object-cover' : 'object-contain';

  return (
    <div className={`relative overflow-hidden select-none ${className}`}>
      <img
        src={src}
        alt={alt}
        loading={loading}
        style={tuning ? { filter: tuning.filter } : undefined}
        className={`w-full h-full ${fitClass} block`}
      />
      {tuning && coat && (
        <span
          aria-hidden="true"
          style={{
            backgroundColor: coat.body,
            opacity: tuning.overlayOpacity,
            mixBlendMode: tuning.blendMode,
            maskImage: `url(${src})`,
            WebkitMaskImage: `url(${src})`,
            maskRepeat: 'no-repeat',
            WebkitMaskRepeat: 'no-repeat',
            maskPosition: 'center',
            WebkitMaskPosition: 'center',
            maskSize: fit,
            WebkitMaskSize: fit,
          }}
          className="pointer-events-none absolute inset-0"
        />
      )}
    </div>
  );
};
