'use client';

import { useState, useEffect } from 'react';
import { getWitaDateStr, getWitaTimeStr } from '@/lib/wita';
import { resolveLoginSeasonalTheme, type LoginSeasonalTheme } from '@/lib/loginSeasonalTheme';
import { LoginSeasonalBannerDecor, LoginSeasonalPill } from './LoginSeasonalAtmosphere';
import VectorPeopleScene from './VectorPeopleScene';

interface PreLoginSplashProps {
  onFinish: () => void;
  durationMs?: number;
}

type SplashTimeMood = 'pagi' | 'siang' | 'sore' | 'malam';

function resolveSplashTimeMood(timeStr: string): SplashTimeMood {
  const hour = parseInt(String(timeStr || '08:00').split(':')[0] || '8', 10);
  if (Number.isNaN(hour)) return 'pagi';
  if (hour >= 4 && hour < 11) return 'pagi';
  if (hour >= 11 && hour < 15) return 'siang';
  if (hour >= 15 && hour < 18) return 'sore';
  return 'malam';
}

const SPLASH_TIME_META: Record<SplashTimeMood, { badge: string; greeting: string; icon: string }> = {
  pagi: { badge: 'Suasana Pagi · WITA', greeting: 'Selamat Pagi · Menyiapkan Sistem...', icon: 'fa-sun' },
  siang: { badge: 'Suasana Siang · WITA', greeting: 'Selamat Siang · Menyiapkan Sistem...', icon: 'fa-cloud-sun' },
  sore: { badge: 'Suasana Sore · WITA', greeting: 'Selamat Sore · Menyiapkan Sistem...', icon: 'fa-sun' },
  malam: { badge: 'Mode Malam · WITA', greeting: 'Selamat Malam · Menyiapkan Sistem...', icon: 'fa-moon' },
};

/**
 * Adaptive App Startup Splash Screen (0 DB Queries, 0 Network Calls, Free-Tier Safe)
 * Otomatis menyesuaikan emblem logo SIPJAM, ornamen latar, dan sapaan awal
 * dengan Kalender SKB 3 Menteri, peringatan nasional, serta siklus waktu WITA.
 */
export default function PreLoginSplash({ onFinish, durationMs = 1800 }: PreLoginSplashProps) {
  const [progress, setProgress] = useState(15);
  const [isFadingOut, setIsFadingOut] = useState(false);
  const [seasonalTheme, setSeasonalTheme] = useState<LoginSeasonalTheme | null>(null);
  const [timeMood, setTimeMood] = useState<SplashTimeMood>('pagi');

  useEffect(() => {
    const todayWita = getWitaDateStr();
    const resolved = resolveLoginSeasonalTheme(todayWita);
    const mood = resolveSplashTimeMood(getWitaTimeStr());
    setSeasonalTheme(resolved);
    setTimeMood(mood);

    // Pastikan token skin & waktu aktif sejak frame pertama splash screen
    const root = document.documentElement;
    if (!root.dataset.timeMood) root.dataset.timeMood = mood;
    if (!root.dataset.festiveSkin) root.dataset.festiveSkin = resolved ? resolved.id : 'none';

    const progressTimer1 = setTimeout(() => setProgress(55), durationMs * 0.25);
    const progressTimer2 = setTimeout(() => setProgress(85), durationMs * 0.6);
    const progressTimer3 = setTimeout(() => setProgress(100), durationMs * 0.85);

    const fadeTimer = setTimeout(() => {
      setIsFadingOut(true);
    }, Math.max(durationMs - 300, 500));

    const finishTimer = setTimeout(() => {
      onFinish();
    }, durationMs);

    return () => {
      clearTimeout(progressTimer1);
      clearTimeout(progressTimer2);
      clearTimeout(progressTimer3);
      clearTimeout(fadeTimer);
      clearTimeout(finishTimer);
    };
  }, [durationMs, onFinish]);

  const timeMeta = SPLASH_TIME_META[timeMood];
  const loadingText = seasonalTheme
    ? `${seasonalTheme.title} · Memuat Sistem...`
    : timeMeta.greeting;

  return (
    <div
      id="pre-login-splash"
      data-testid="pre-login-splash"
      data-splash-skin={seasonalTheme ? seasonalTheme.id : timeMood}
      className={`fixed inset-0 z-50 min-h-dvh flex flex-col items-center justify-center splash-canvas overflow-hidden select-none transition-opacity duration-300 ${
        isFadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      onClick={(e) => {
        e.stopPropagation();
      }}
    >
      {/* Ornamen Halus Hari Besar SKB di Latar Splash */}
      {seasonalTheme && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden opacity-75" aria-hidden="true">
          <LoginSeasonalBannerDecor theme={seasonalTheme} />
        </div>
      )}

      <div className="relative z-10 flex flex-col items-center text-center px-6 splash-enter">
        {/* Emblem Logo SIPJAM dengan Animasi Start Awal & Cincin Pendar Adaptif */}
        <div className="relative mb-5 sm:mb-6">
          <div
            className="pointer-events-none absolute -inset-3 rounded-[2rem] border-2 opacity-40 splash-ring-pulse"
            style={{ borderColor: 'var(--festive-accent)' }}
            aria-hidden="true"
          />
          <div className="neu-card w-22 h-22 sm:w-24 sm:h-24 rounded-3xl flex items-center justify-center p-2.5 splash-logo-reveal">
            <div className="splash-emblem-core sipjam-brand-emblem w-full h-full rounded-2xl flex items-center justify-center text-white relative overflow-hidden">
              <i className="fa-solid fa-graduation-cap text-3xl sm:text-[34px] relative z-10"></i>
              {seasonalTheme?.isPeakDay && (
                <span
                  className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-amber-300 day-anim-twinkle"
                  aria-hidden="true"
                />
              )}
            </div>
          </div>
        </div>

        {/* Badge Konteks SKB / Waktu WITA */}
        <div className="mb-2.5">
          {seasonalTheme ? (
            <div className={`portal-hero-banner ${seasonalTheme.bannerClass} rounded-full px-1 py-0.5 shadow-sm`}>
              <LoginSeasonalPill theme={seasonalTheme} />
            </div>
          ) : (
            <span
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] sm:text-[11px] font-bold tracking-wide border"
              style={{
                backgroundColor: 'var(--festive-menu-bg)',
                color: 'var(--festive-accent)',
                borderColor: 'var(--festive-shell-tint)',
              }}
            >
              <i className={`fa-solid ${timeMeta.icon} text-[10px]`} aria-hidden="true"></i>
              <span>{timeMeta.badge}</span>
            </span>
          )}
        </div>

        {/* Brand Title */}
        <h1 className="sipjam-brand-wordmark text-3xl sm:text-4xl font-extrabold tracking-widest mb-1.5 fade-in">
          SIPJAM
        </h1>

        {/* Educational Domain Subtitle */}
        <p className="text-[11px] sm:text-xs uppercase font-bold tracking-wider text-[var(--neu-muted)] max-w-xs text-center fade-in">
          {'Sistem Informasi Presensi & Jurnal Mengajar'}
        </p>

        {/* Panggung Vektor Kegiatan Orang (Perayaan SKB / Aktivitas Pagi-Siang-Sore-Malam) */}
        <div className="mt-4 sm:mt-5 fade-in">
          <VectorPeopleScene
            seasonalId={seasonalTheme?.id || null}
            timeMood={timeMood}
            size="splash"
            title={seasonalTheme ? seasonalTheme.title : timeMeta.badge}
          />
        </div>

        {/* Theme-Synced Progress Track */}
        <div className="w-48 sm:w-56 neu-inset rounded-full h-2 p-0.5 overflow-hidden mt-5 sm:mt-6">
          <div
            className="splash-progress-fill h-full rounded-full transition-all duration-300 ease-out"
            style={{ width: `${progress}%` }}
          ></div>
        </div>

        <p className="inline-flex items-center gap-2 text-[10px] font-semibold text-[var(--neu-muted)] tracking-wider uppercase mt-3 max-w-xs">
          <span
            className="w-1.5 h-1.5 rounded-full animate-pulse shrink-0"
            style={{ backgroundColor: 'var(--festive-accent)' }}
            aria-hidden="true"
          />
          <span className="truncate">{loadingText}</span>
        </p>
      </div>
    </div>
  );
}
