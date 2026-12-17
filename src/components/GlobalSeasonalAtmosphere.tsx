'use client';

import { useEffect, useState } from 'react';
import { getWitaDateStr, getWitaTimeStr } from '@/lib/wita';
import { resolveLoginSeasonalTheme, type LoginSeasonalTheme } from '@/lib/loginSeasonalTheme';
import { LoginSeasonalBackdrop, LoginSeasonalPill } from './LoginSeasonalAtmosphere';
import FestiveCanvasEngine, { type TimeMoodId } from './FestiveCanvasEngine';
import { useTheme } from '@/context/ThemeContext';

export type MotionIntensityMode = 'meriah' | 'halus' | 'jeda';

const MOTION_MODE_STORAGE_KEY = 'sipjam_motion_mode';
const LEGACY_PAUSED_KEY = 'sipjam_motion_paused';

function resolveWitaTimeMood(timeStr: string): TimeMoodId {
  const hour = parseInt(String(timeStr || '08:00').split(':')[0] || '8', 10);
  if (Number.isNaN(hour)) return 'pagi';
  if (hour >= 4 && hour < 11) return 'pagi';
  if (hour >= 11 && hour < 15) return 'siang';
  if (hour >= 15 && hour < 18) return 'sore';
  return 'malam';
}

const TIME_MOOD_LABELS: Record<TimeMoodId, string> = {
  pagi: 'Pagi',
  siang: 'Siang',
  sore: 'Sore',
  malam: 'Malam',
};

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
 * Global Visual Skin & Festive Atmosphere Orchestrator (All Pages, All Menus, All Roles)
 * 100% Client-Side: 0 DB Queries, 0 Network Calls, 0 Console Logs, 0 Supabase Egress/Logs.
 *
 * Mengubah tampilan visual aplikasi secara menyeluruh (hanya tampilan, 0% perubahan logika/DB):
 * 1. Menyuntikkan html[data-time-mood="pagi|siang|sore|malam"] & html[data-festive-skin="..."]
 * 2. Merender Top Festive Ribbon Bar berkilau di tepi paling atas viewport
 * 3. Menjalankan FestiveCanvasEngine (8 preset SKB + 4 preset waktu WITA hari kerja)
 * 4. Menampilkan Momen Perayaan Pembuka 4.4 detik pada Hari Puncak / Cuti Bersama SKB
 * 5. Menyediakan kontrol 3-mode (Meriah -> Halus -> Jeda) di localStorage setiap hari
 */
export default function GlobalSeasonalAtmosphere() {
  const { liteMode } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [theme, setTheme] = useState<LoginSeasonalTheme | null>(null);
  const [timeMood, setTimeMood] = useState<TimeMoodId>('pagi');
  const [mode, setMode] = useState<MotionIntensityMode>('meriah');
  const [showCelebration, setShowCelebration] = useState(false);

  useEffect(() => {
    setMounted(true);

    const syncAtmosphere = (allowCelebration: boolean) => {
      const todayWita = getWitaDateStr();
      const currentMood = resolveWitaTimeMood(getWitaTimeStr());
      const resolved = resolveLoginSeasonalTheme(todayWita);

      setTheme(resolved);
      setTimeMood(currentMood);

      const savedMode = readSavedMotionMode();
      setMode(savedMode);

      const root = document.documentElement;
      root.dataset.timeMood = currentMood;
      root.dataset.festiveSkin = resolved ? resolved.id : 'none';
      root.dataset.motionMode = savedMode;
      root.dataset.motionPaused = savedMode === 'jeda' ? 'true' : 'false';

      if (allowCelebration && resolved && (resolved.isPeakDay || resolved.isCutiBersama) && savedMode !== 'jeda') {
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
    };

    syncAtmosphere(true);
    // Pembaruan jam WITA & pergantian hari murni di RAM browser setiap 60 detik (0 network/DB)
    const interval = window.setInterval(() => syncAtmosphere(false), 60_000);
    return () => window.clearInterval(interval);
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
        document.documentElement.dataset.motionMode = next;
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

  if (!mounted) return null;

  const contextLabel = theme ? theme.badgeLabel.split('·')[0].trim() : TIME_MOOD_LABELS[timeMood];
  const modeLabel = mode === 'meriah' ? 'Meriah' : mode === 'halus' ? 'Halus' : 'Jeda';
  const modeTip =
    mode === 'meriah'
      ? `Suasana ${contextLabel} aktif meriah · Klik untuk ubah ke Halus`
      : mode === 'halus'
      ? `Suasana ${contextLabel} mode halus · Klik untuk Jeda`
      : `Animasi dijeda · Klik untuk aktifkan mode Meriah`;

  if (liteMode) return null;

  return (
    <>
      {/* Pita Dekoratif Meriah di Tepi Paling Atas Layar */}
      {mode !== 'jeda' && (
        <div
          aria-hidden="true"
          data-festive-ribbon="true"
          className="fixed top-0 inset-x-0 h-[3px] z-[55] pointer-events-none select-none print:hidden no-print festive-top-ribbon"
        />
      )}

      {/* Lapisan Ornamen Vektor Sudut saat Hari Besar SKB / Peringatan */}
      {theme && mode !== 'jeda' && <LoginSeasonalBackdrop theme={theme} variant="global" />}

      {/* Mesin Partikel Canvas 2D (Hari Besar SKB + Siklus Pagi/Siang/Sore/Malam) */}
      {mode === 'meriah' && (
        <FestiveCanvasEngine theme={theme} timeMood={timeMood} intensity="meriah" />
      )}

      {/* Momen Perayaan Pembuka 4.4 Detik pada Hari Puncak / Cuti Bersama SKB */}
      {theme && showCelebration && mode !== 'jeda' && (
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
        title={modeTip}
        data-motion-toggle="true"
        data-motion-mode={mode}
        className="fixed bottom-3 left-3 z-[35] print:hidden no-print inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-[10px] sm:text-[11px] font-semibold bg-slate-900/72 hover:bg-slate-900/88 dark:bg-slate-800/82 dark:hover:bg-slate-700/90 text-white border border-white/18 backdrop-blur-sm shadow-sm transition-transform active:scale-95 cursor-pointer"
      >
        <i
          className={`fa-solid ${mode === 'meriah' ? 'fa-wand-magic-sparkles text-amber-300' : mode === 'halus' ? 'fa-feather text-sky-300' : 'fa-pause text-slate-300'} text-[10px]`}
          aria-hidden="true"
        ></i>
        <span className="max-w-[130px] truncate">{contextLabel} · {modeLabel}</span>
      </button>
    </>
  );
}
