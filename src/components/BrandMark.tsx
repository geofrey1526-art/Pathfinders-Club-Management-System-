import React from 'react';

export const PATHFINDER_LOGO_URL =
  '/assets/aistudio/IMG_549e93a6-ac77-4584-a605-8068267d7fb0_a2743914.jpg';

interface BrandMarkProps {
  compact?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

export const BrandMark: React.FC<BrandMarkProps> = ({ compact = false, size = 'sm' }) => {
  const imgSize =
    size === 'lg' ? 'w-14 h-14' : size === 'md' ? 'w-10 h-10' : 'w-8 h-8';

  return (
    <div className="flex items-center gap-2.5 shrink-0">
      <div
        className={`${imgSize} rounded-lg bg-white overflow-hidden shrink-0 flex items-center justify-center`}
      >
        <img
          src={PATHFINDER_LOGO_URL}
          alt="Pathfinder Club logo"
          referrerPolicy="no-referrer"
          className="w-full h-full object-contain"
        />
      </div>
      {!compact && (
        <span className="font-display font-semibold text-base tracking-tight text-slate-900 whitespace-nowrap">
          Pathfinders Club
        </span>
      )}
    </div>
  );
};
