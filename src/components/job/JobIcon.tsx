import React from 'react';
import {
  Anchor,
  Award,
  Briefcase,
  Building2,
  Compass,
  Cpu,
  FileText,
  Flame,
  GraduationCap,
  Scale,
  Shield,
  TrendingUp,
  Zap,
} from 'lucide-react';

/** 按岗位图标名称渲染对应的界面图标 */
export const JobIcon: React.FC<{ name: string; size?: number }> = ({ name, size = 18 }) => {
  switch (name) {
    case 'Compass':
      return <Compass size={size} />;
    case 'Shield':
      return <Shield size={size} />;
    case 'FileText':
      return <FileText size={size} />;
    case 'TrendingUp':
      return <TrendingUp size={size} />;
    case 'Flame':
      return <Flame size={size} />;
    case 'Cpu':
      return <Cpu size={size} />;
    case 'Zap':
      return <Zap size={size} />;
    case 'GraduationCap':
      return <GraduationCap size={size} />;
    case 'Building2':
      return <Building2 size={size} />;
    case 'Anchor':
      return <Anchor size={size} />;
    case 'Scale':
      return <Scale size={size} />;
    case 'Award':
      return <Award size={size} />;
    default:
      return <Briefcase size={size} />;
  }
};
