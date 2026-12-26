import React from 'react';

export const HeroSkeleton: React.FC = () => (
  <div className="rounded-2xl bg-[#151F30] p-6 sm:p-8 animate-pulse">
    <div className="h-4 w-40 bg-white/10 rounded mb-6" />
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
      <div className="space-y-3">
        <div className="h-8 w-56 bg-white/10 rounded" />
        <div className="h-12 w-44 bg-white/10 rounded" />
      </div>
      <div className="h-16 w-48 bg-white/10 rounded-xl" />
    </div>
    <div className="mt-8 flex gap-2">
      {[1, 2, 3, 4, 5, 6].map((i) => (
        <div key={i} className="h-8 w-8 rounded-full bg-white/10" />
      ))}
    </div>
  </div>
);

export const FeedSkeleton: React.FC = () => (
  <div className="space-y-3 animate-pulse">
    {[1, 2, 3, 4, 5].map((i) => (
      <div key={i} className="flex items-start gap-4 py-3 border-b border-white/[0.06]">
        <div className="h-8 w-8 rounded-lg bg-white/10 shrink-0" />
        <div className="flex-1 space-y-2">
          <div className="h-3 w-32 bg-white/10 rounded" />
          <div className="h-4 w-4/5 bg-white/10 rounded" />
        </div>
      </div>
    ))}
  </div>
);

export const TableSkeleton: React.FC<{ rows?: number }> = ({ rows = 5 }) => (
  <div className="space-y-2 animate-pulse">
    {Array.from({ length: rows }).map((_, i) => (
      <div key={i} className="h-10 w-full rounded-lg bg-white/[0.06]" />
    ))}
  </div>
);
