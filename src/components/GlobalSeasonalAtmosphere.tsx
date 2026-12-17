'use client';

import { useEffect, useState } from 'react';
import { getWitaDateStr } from '@/lib/wita';
import { resolveLoginSeasonalTheme, type LoginSeasonalTheme } from '@/lib/loginSeasonalTheme';
import { LoginSeasonalBackdrop } from './LoginSeasonalAtmosphere';

const MOTION_PAUSED_STORAGE_KEY = 'sipjam_motion_paused';

/**
 * Global Seasonal Atmosphere Overlay (All Pages, All Menus, All Roles)
 * 100% Client-Side: 0 DB Queries, 0 Network Calls, 0 Console Logs, 0 Supabase Egress.
 * Includes user-controlled pause toggle persisted in localStorage (design-taste-frontend motion rule).
 */
export default function GlobalSeasonalAtmosphere() {
  const [theme, setTheme] = useState<LoginSeasonalTheme | null>(null);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    setTheme(resolveLoginSeasonalTheme(getWitaDateStr()));
    try {
      const saved = localStorage.getItem(MOTION_PAUSED_STORAGE_KEY) === 'true';
      setPaused(saved);
      document.documentElement.dataset.motionPaused = saved ? 'true' : 'false';
    } catch {
      // Ignore storage access errors in restricted webviews
    }
  }, []);

  const togglePaused = () => {
    setPaused((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(MOTION_PAUSED_STORAGE_KEY, next ? 'true' : 'false');
        document.documentElement.dataset.motionPaused = next ? 'true' : 'false';
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  if (!theme) return null;

  return (
    <>
      {!paused && <LoginSeasonalBackdrop theme={theme} variant="global" />}
      <button
        type="button"
        onClick={togglePaused}
        aria-pressed={paused}
        title={paused ? `Aktifkan animasi ${theme.badgeLabel}` : `Jeda animasi ${theme.badgeLabel}`}
        data-motion-toggle="true"
        className="fixed bottom-3 left-3 z-[35] print:hidden no-print inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-[10px] sm:text-[11px] font-semibold bg-slate-900/70 hover:bg-slate-900/85 dark:bg-slate-800/80 dark:hover:bg-slate-700/90 text-white border border-white/15 backdrop-blur-sm shadow-sm transition-transform active:scale-95 cursor-pointer"
      >
        <i className={`fa-solid ${paused ? 'fa-play' : 'fa-pause'} text-[9px]`} aria-hidden="true"></i>
        <span>{paused ? 'Animasi Jeda' : 'Jeda Animasi'}</span>
      </button>
    </>
  );
}
