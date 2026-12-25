import React from 'react';

/** 顶部悬浮提示条 */
export const ToastBanner: React.FC<{ message: string | null }> = ({ message }) => {
  if (!message) {
    return null;
  }
  return (
    <div className="absolute top-16 left-1/2 -translate-x-1/2 z-[100] bg-[#1e202e]/95 backdrop-blur-md text-emerald-300 border border-emerald-500/30 text-xs font-bold px-4 py-2.5 rounded-2xl shadow-[0_8px_24px_rgba(0,0,0,0.6)] animate-in fade-in slide-in-from-top-3 duration-200 text-center max-w-[85%] pointer-events-none flex items-center gap-2">
      <span>{message}</span>
    </div>
  );
};
