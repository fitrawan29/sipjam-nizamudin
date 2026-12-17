'use client';

import { useEffect, useState } from 'react';
import { getWitaDateStr } from '@/lib/wita';
import { resolveLoginSeasonalTheme, type LoginSeasonalTheme } from '@/lib/loginSeasonalTheme';
import { LoginSeasonalBackdrop, LoginSeasonalPill } from './LoginSeasonalAtmosphere';
import FestiveCanvasEngine from './FestiveCanvasEngine';

export type MotionIntensityMode = 'meriah' | 'halus' | 'jeda';

const MOTION_MODE_STORAGE_KEY = 'sipjam_motion_mode';
const LEGACY_PAUSED_KEY = 'sipjam_motion_paused';

function readSavedMotionMode(): MotionIntensityMode {
  try {
    const saved = localStorage.getItem(MOTION_MODE_STORAGE_KEY);
    if (saved === 'meriah' || saved === 'halus' || saved === 'jeda') {
      return saved;
    }
    if (localStorage.getItem(LEGACY_PAUSED_KEY) === 'true') {
      return 'jeda';
    }
  } catch {
    // Ignore storage errors
  }
  return 'meriah';
}

function nextMotionMode(current: MotionIntensityMode): MotionIntensityMode {
  if (current === 'meriah') return 'halus';
  if (current === 'halus') return 'jeda';
  return 'meriah';
}

/**
 * Global Seasonal Atmosphere Overlay (All Pages, All Menus, All Roles)
 * 100% Client-Side: 0 DB Queries, 0 Network Calls, 0 Console Logs, 0 Supabase Egress.
 *
 * Features:
 * 1. FestiveCanvasEngine (HTML5 Canvas 2D physics: fireworks, snow bokeh, sky lanterns, petals, confetti, shooting stars)
 * 2. LoginSeasonalBackdrop (ornamen vektor gantung & sudut)
 * 3. One-time 4s Festive Celebration Greeting on Peak SKB Holidays / Cuti Bersama (sessionStorage)
 * 4. 3-Mode Intensity Toggle (Meriah -> Halus -> Jeda) persisted in localStorage
 */
export default function GlobalSeasonalAtmosphere() {
  const [theme, setTheme] = useState<LoginSeasonalTheme | null>(null);
  const [mode, setMode] = useState<MotionIntensityMode>('meriah');
  const [showCelebration, setShowCelebration] = useState(false);

  useEffect(() => {
    const todayWita = getWitaDateStr();
    const resolved = resolveLoginSeasonalTheme(todayWita);
    setTheme(resolved);

    const savedMode = readSavedMotionMode();
    setMode(savedMode);
    document.documentElement.dataset.motionPaused = savedMode === 'jeda' ? 'true' : 'false';

    if (resolved && (resolved.isPeakDay || resolved.isCutiBersama) && savedMode !== 'jeda') {
      try {
        const seenKey = `sipjam_celebration_seen_${todayWita}_${resolved.id}`;
        if (!sessionStorage.getItem(seenKey)) {
          sessionStorage.setItem(seenKey, '1');
          setShowCelebration(true);
        }
      } catch {
        // Ignore sessionStorage errors
      }
    }
  }, []);

  useEffect(() => {
    if (!showCelebration) return;
    const timer = window.setTimeout(() => setShowCelebration(false), 4400);
    return () => window.clearTimeout(timer);
  }, [showCelebration]);

  const cycleMode = () => {
    setMode((prev) => {
      const next = nextMotionMode(prev);
      try {
        localStorage.setItem(MOTION_MODE_STORAGE_KEY, next);
        localStorage.setItem(LEGACY_PAUSED_KEY, next === 'jeda' ? 'true' : 'false');
        document.documentElement.dataset.motionPaused = next === 'jeda' ? 'true' : 'false';
      } catch {
        // Ignore storage errors
      }
      if (next === 'jeda') {
        setShowCelebration(false);
      }
      return next;
    });
  };

  if (!theme) return null;

  const modeMeta: Record<MotionIntensityMode, { icon: string; label: string; tip: string }> = {
    meriah: {
      icon: 'fa-sparkles',
      label: 'Meriah',
      tip: `Animasi ${theme.badgeLabel} aktif penuh · Klik untuk ubah ke Halus`,
    },
    halus: {
      icon: 'fa-feather',
      label: 'Halus',
      tip: `Animasi ${theme.badgeLabel} mode hemat · Klik untuk Jeda`,
    },
    jeda: {
      icon: 'fa-pause',
      label: 'Jeda',
      tip: `Animasi dijeda · Klik untuk aktifkan mode Meriah`,
    },
  };

  const activeMeta = modeMeta[mode];

  return (
    <>
      {mode !== 'jeda' && <LoginSeasonalBackdrop theme={theme} variant="global" />}
      {mode === 'meriah' && <FestiveCanvasEngine theme={theme} intensity="meriah" />}

      {/* Momen Perayaan Pembuka 4 Detik pada Hari Puncak / Cuti Bersama SKB */}
      {showCelebration && mode !== 'jeda' && (
        <div
          role="status"
          aria-live="polite"
          data-festive-celebration="true"
          className="fixed top-4 left-1/2 -translate-x-1/2 z-[60] w-[calc(100%-2rem)] max-w-md pointer-events-none print:hidden no-print festive-toast-enter"
        >
          <div
            className={`portal-hero-banner ${theme.bannerClass} rounded-2xl px-4 py-3 shadow-xl border border-white/25 backdrop-blur-md flex items-center justify-between gap-3 pointer-events-auto`}
          >
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 mb-0.5">
                <LoginSeasonalPill theme={theme} />
              </div>
              <p className="text-xs sm:text-sm font-extrabold text-white tracking-tight truncate">
                {theme.title}
              </p>
              <p className="text-[11px] text-white/85 truncate">{theme.subtitle}</p>
            </div>
            <button
              type="button"
              onClick={() => setShowCelebration(false)}
              aria-label="Tutup ucapan perayaan"
              className="w-7 h-7 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center shrink-0 transition-colors cursor-pointer"
            >
              <i className="fa-solid fa-xmark text-xs" aria-hidden="true"></i>
            </button>
          </div>
        </div>
      )}

      {/* Kontrol 3-Mode Animasi (Meriah -> Halus -> Jeda) — localStorage, 0 DB Query */}
      <button
        type="button"
        onClick={cycleMode}
        aria-pressed={mode === 'jeda'}
        title={activeMeta.tip}
        data-motion-toggle="true"
        data-motion-mode={mode}
        className="fixed bottom-3 left-3 z-[35] print:hidden no-print inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-[10px] sm:text-[11px] font-semibold bg-slate-900/72 hover:bg-slate-900/88 dark:bg-slate-800/82 dark:hover:bg-slate-700/90 text-white border border-white/18 backdrop-blur-sm shadow-sm transition-transform active:scale-95 cursor-pointer"
      >
        <i
          className={`fa-solid ${mode === 'meriah' ? 'fa-wand-magic-sparkles text-amber-300' : mode === 'halus' ? 'fa-feather text-sky-300' : 'fa-pause text-slate-300'} text-[10px]`}
          aria-hidden="true"
        ></i>
        <span>Animasi: {activeMeta.label}</span>
      </button>
    </>
  );
}
