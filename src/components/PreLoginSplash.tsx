'use client';

import { useState, useEffect } from 'react';

interface PreLoginSplashProps {
  onFinish: () => void;
  durationMs?: number;
}

export default function PreLoginSplash({ onFinish, durationMs = 1800 }: PreLoginSplashProps) {
  const [progress, setProgress] = useState(15);
  const [isFadingOut, setIsFadingOut] = useState(false);

  useEffect(() => {
    // Gradual progress animation
    const progressTimer1 = setTimeout(() => setProgress(55), durationMs * 0.25);
    const progressTimer2 = setTimeout(() => setProgress(85), durationMs * 0.6);
    const progressTimer3 = setTimeout(() => setProgress(100), durationMs * 0.85);

    // Fade-out trigger
    const fadeTimer = setTimeout(() => {
      setIsFadingOut(true);
    }, Math.max(durationMs - 300, 500));

    // Finish callback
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

  return (
    <div
      id="pre-login-splash"
      data-testid="pre-login-splash"
      className={`fixed inset-0 z-50 min-h-dvh flex flex-col items-center justify-center splash-canvas overflow-hidden select-none transition-opacity duration-300 ${
        isFadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      onClick={(e) => {
        // Prevent accidental state changes during animation
        e.stopPropagation();
      }}
    >
      <div className="relative z-10 flex flex-col items-center text-center px-6 splash-enter">
        {/* Theme-Synced Brand Emblem */}
        <div className="relative mb-6 sm:mb-7">
          <div className="neu-card w-22 h-22 sm:w-24 sm:h-24 rounded-3xl flex items-center justify-center p-2.5">
            <div className="splash-emblem-core w-full h-full rounded-2xl flex items-center justify-center text-white">
              <i className="fa-solid fa-graduation-cap text-3xl sm:text-[34px]"></i>
            </div>
          </div>
        </div>

        {/* Brand Title with Wide Tracking */}
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-widest text-[var(--foreground)] mb-2 fade-in">
          SIPJAM
        </h1>

        {/* Educational Domain Subtitle */}
        <p className="text-[11px] sm:text-xs uppercase font-bold tracking-wider text-[var(--neu-muted)] max-w-xs text-center fade-in">
          {'Sistem Informasi Presensi & Jurnal Mengajar'}
        </p>

        {/* Theme-Synced Progress Track */}
        <div className="w-48 sm:w-56 neu-inset rounded-full h-2 p-0.5 overflow-hidden mt-7 sm:mt-8">
          <div
            className="splash-progress-fill h-full rounded-full transition-all duration-300 ease-out"
            style={{ width: `${progress}%` }}
          ></div>
        </div>

        <p className="inline-flex items-center gap-2 text-[10px] font-semibold text-[var(--neu-muted)] tracking-widest uppercase mt-3">
          <span
            className="w-1.5 h-1.5 rounded-full animate-pulse"
            style={{ backgroundColor: 'var(--neu-accent)' }}
            aria-hidden="true"
          />
          <span>Memuat Sistem...</span>
        </p>
      </div>
    </div>
  );
}
