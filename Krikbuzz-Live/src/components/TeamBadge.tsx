import React from 'react';
import { TeamInfo } from '../types';

interface TeamBadgeProps {
  team: Pick<TeamInfo, 'code' | 'name' | 'primaryColor' | 'secondaryColor'>;
  size?: 'sm' | 'md' | 'lg';
}

export const TeamBadge: React.FC<TeamBadgeProps> = ({ team, size = 'md' }) => {
  const dims = size === 'sm' ? 'w-8 h-8 text-[10px]' : size === 'lg' ? 'w-14 h-14 text-sm' : 'w-10 h-10 text-xs';

  return (
    <div
      className={`relative shrink-0 inline-flex items-center justify-center rounded-xl overflow-hidden select-none ${dims}`}
      style={{ backgroundColor: team.primaryColor }}
      aria-label={team.name}
    >
      <svg
        viewBox="0 0 40 40"
        className="absolute inset-0 w-full h-full"
        aria-hidden="true"
      >
        <path
          d="M0 28 L40 10 L40 40 L0 40 Z"
          fill={team.secondaryColor}
          fillOpacity="0.28"
        />
        <circle
          cx="32"
          cy="8"
          r="12"
          fill="#FFFFFF"
          fillOpacity="0.08"
        />
      </svg>
      <span className="relative z-10 font-display font-bold tracking-tight text-white">
        {team.code}
      </span>
    </div>
  );
};
