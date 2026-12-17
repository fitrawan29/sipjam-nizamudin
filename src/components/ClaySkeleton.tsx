'use client';

import React from 'react';

interface ClaySkeletonProps {
  variant?: 'kpi-strip' | 'card' | 'table-rows';
  count?: number;
  className?: string;
}

export default function ClaySkeleton({
  variant = 'card',
  count = 3,
  className = '',
}: ClaySkeletonProps) {
  if (variant === 'kpi-strip') {
    return (
      <div
        aria-busy="true"
        aria-label="Memuat ringkasan data"
        className={`portal-card overflow-hidden ${className}`}
      >
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-px bg-slate-100 dark:bg-slate-800">
          {Array.from({ length: count || 6 }).map((_, idx) => (
            <div key={idx} className="p-3 sm:p-5 bg-[var(--neu-surface)] space-y-2.5 animate-pulse">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-slate-200/80 dark:bg-slate-700/70 shrink-0" />
                <div className="h-3 w-20 rounded-md bg-slate-200/80 dark:bg-slate-700/70" />
              </div>
              <div className="h-6 w-14 rounded-lg bg-slate-200 dark:bg-slate-700" />
              <div className="h-2.5 w-24 rounded bg-slate-200/60 dark:bg-slate-800" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (variant === 'table-rows') {
    return (
      <div
        aria-busy="true"
        aria-label="Memuat daftar data"
        className={`portal-card p-3 sm:p-4 space-y-2.5 ${className}`}
      >
        {Array.from({ length: count || 5 }).map((_, idx) => (
          <div
            key={idx}
            className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-slate-50/80 dark:bg-slate-800/40 animate-pulse"
          >
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <div className="w-8 h-8 rounded-full bg-slate-200 dark:bg-slate-700 shrink-0" />
              <div className="space-y-1.5 flex-1">
                <div className="h-3.5 w-40 max-w-full rounded bg-slate-200 dark:bg-slate-700" />
                <div className="h-2.5 w-24 rounded bg-slate-200/70 dark:bg-slate-700/60" />
              </div>
            </div>
            <div className="h-6 w-16 rounded-full bg-slate-200 dark:bg-slate-700 shrink-0" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div
      aria-busy="true"
      aria-label="Memuat konten"
      className={`grid grid-cols-1 md:grid-cols-3 gap-3 ${className}`}
    >
      {Array.from({ length: count || 3 }).map((_, idx) => (
        <div key={idx} className="portal-card p-4 space-y-3 animate-pulse">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-slate-200 dark:bg-slate-700 shrink-0" />
            <div className="space-y-1.5 flex-1">
              <div className="h-3.5 w-28 rounded bg-slate-200 dark:bg-slate-700" />
              <div className="h-2.5 w-20 rounded bg-slate-200/70 dark:bg-slate-700/60" />
            </div>
          </div>
          <div className="h-3 w-full rounded bg-slate-200/60 dark:bg-slate-800" />
          <div className="h-3 w-3/4 rounded bg-slate-200/60 dark:bg-slate-800" />
        </div>
      ))}
    </div>
  );
}
