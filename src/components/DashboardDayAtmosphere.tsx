'use client';

import React from 'react';
import type { DashboardDayTheme } from '@/lib/dashboardDayTheme';

/**
 * Pure Presentational Dashboard Day Atmosphere Components (0 DB Queries, GPU-Only CSS)
 *
 * Merender:
 * 1. DashboardDayBackdrop — latar dekoratif SVG halus di sisi kanan .portal-hero-banner
 * 2. DashboardDayIcon     — ikon emblem SVG animasi 24x24 untuk kotak kiri hero banner
 * 3. DashboardDayBadge    — pill status konteks hari (Senin–Minggu, 5/6 hari, kegiatan, libur, liburan)
 */

export function DashboardDayIcon({ theme }: { theme: DashboardDayTheme }) {
  switch (theme.id) {
    case 'liburan':
      return (
        <svg viewBox="0 0 28 28" className="w-5 h-5 sm:w-6 sm:h-6 text-white" fill="none" aria-hidden="true">
          <circle cx="20.5" cy="7.5" r="3" className="fill-amber-300/95 day-anim-sun" />
          <g className="day-anim-palm">
            <path d="M12.5 22c.4-4.2 1.2-7.5 2-10" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            <path d="M14.5 12c-2.8-1.8-5.4-1.2-7 .6 2.2-.3 4.4.1 6.2 1.2" fill="currentColor" opacity="0.9" />
            <path d="M14.5 12c2.5-1.8 5-1.4 6.5.3-2-.2-4 .2-5.6 1.2" fill="currentColor" opacity="0.85" />
            <path d="M14.3 11.7c-1.4-2.6.2-4.8 2.2-5.6-.7 1.7-.7 3.4-.1 4.9" fill="currentColor" opacity="0.75" />
          </g>
          <path d="M4.5 22.8c2.2-1 4.4-1 6.6 0s4.4 1 6.6 0 4.4-1 5.8 0" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" className="day-anim-wave" opacity="0.85" />
        </svg>
      );

    case 'libur_nasional':
      return (
        <svg viewBox="0 0 28 28" className="w-5 h-5 sm:w-6 sm:h-6 text-white" fill="none" aria-hidden="true">
          <rect x="5" y="7" width="18" height="16" rx="3.2" stroke="currentColor" strokeWidth="1.7" />
          <path d="M5 11.5h18M9.5 4.8v3.4M18.5 4.8v3.4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
          <path
            d="M14 14.2l1.1 2.2 2.4.3-1.8 1.7.4 2.4L14 19.6l-2.1 1.2.4-2.4-1.8-1.7 2.4-.3L14 14.2Z"
            className="fill-amber-300 day-anim-twinkle"
          />
        </svg>
      );

    case 'libur_sabtu':
      return (
        <svg viewBox="0 0 28 28" className="w-5 h-5 sm:w-6 sm:h-6 text-white" fill="none" aria-hidden="true">
          <path d="M10.2 9.5c0-1.4 1-1.8 1-3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" className="day-anim-steam" />
          <path d="M14.2 9.5c0-1.4 1-1.8 1-3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" className="day-anim-steam" style={{ animationDelay: '0.6s' }} />
          <path d="M6.5 12.5h11.5v5.2a4.8 4.8 0 0 1-4.8 4.8h-1.9a4.8 4.8 0 0 1-4.8-4.8v-5.2Z" stroke="currentColor" strokeWidth="1.7" fill="currentColor" fillOpacity="0.16" />
          <path d="M18 14h2.2a2.2 2.2 0 0 1 0 4.4H18" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
        </svg>
      );

    case 'libur_minggu':
      return (
        <svg viewBox="0 0 28 28" className="w-5 h-5 sm:w-6 sm:h-6 text-white" fill="none" aria-hidden="true">
          <g className="day-anim-sun">
            <circle cx="11.5" cy="11" r="3.6" className="fill-amber-300" />
            <path d="M11.5 5v1.6M11.5 15.4V17M5.5 11h1.6M15.9 11h1.6M7.3 6.8l1.1 1.1M14.6 14.1l1.1 1.1M15.7 6.8l-1.1 1.1" stroke="#FDE68A" strokeWidth="1.4" strokeLinecap="round" />
          </g>
          <path
            d="M10.8 21.5h9.8a3.2 3.2 0 0 0 .4-6.36 4.6 4.6 0 0 0-8.8-1.14 3.4 3.4 0 0 0-1.4 7.5Z"
            fill="currentColor"
            fillOpacity="0.92"
            className="day-anim-float"
          />
        </svg>
      );

    case 'kegiatan_ujian':
      return (
        <svg viewBox="0 0 28 28" className="w-5 h-5 sm:w-6 sm:h-6 text-white" fill="none" aria-hidden="true">
          <rect x="6" y="4.8" width="14" height="18.4" rx="2.5" stroke="currentColor" strokeWidth="1.7" fill="currentColor" fillOpacity="0.14" />
          <path d="M9.5 10h7M9.5 13.8h5M9.5 17.6h4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          <circle cx="20.2" cy="18.8" r="4.2" className="fill-amber-300/95" />
          <path d="M20.2 16.8v2.2l1.4 1" stroke="#1E3A8A" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="day-anim-compass" />
        </svg>
      );

    case 'kegiatan':
      return (
        <svg viewBox="0 0 28 28" className="w-5 h-5 sm:w-6 sm:h-6 text-white" fill="none" aria-hidden="true">
          <path d="M7.5 23V6.2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M8.5 7.2c3-1.6 6.2 1.4 9.5-.2 1.2-.6 2.1-.4 2.5-.2v7.8c-3.4 1.6-6.6-1.4-12 .2V7.2Z" className="fill-amber-300/90 day-anim-flag" />
          <circle cx="22" cy="7.5" r="1.4" className="fill-white day-anim-twinkle" />
        </svg>
      );

    case 'kerja_senin':
      return (
        <svg viewBox="0 0 28 28" className="w-5 h-5 sm:w-6 sm:h-6 text-white" fill="none" aria-hidden="true">
          <path d="M7 22.5V6.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M8 7.5c2.8-1.4 5.4 1.3 8.8-.2v6.8c-3.4 1.5-6-1.2-8.8.2V7.5Z" fill="currentColor" fillOpacity="0.9" className="day-anim-flag" />
          <circle cx="20.5" cy="18.5" r="3" className="fill-amber-300/95 day-anim-float" />
          <path d="M4.5 22.5h19" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" opacity="0.6" />
        </svg>
      );

    case 'kerja_selasa':
      return (
        <svg viewBox="0 0 28 28" className="w-5 h-5 sm:w-6 sm:h-6 text-white" fill="none" aria-hidden="true">
          <path d="M5 9.2c3-.8 6-.2 9 1.6 3-1.8 6-2.4 9-1.6v11.6c-3-.8-6-.2-9 1.6-3-1.8-6-2.4-9-1.6V9.2Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" fill="currentColor" fillOpacity="0.14" />
          <path d="M14 10.8v11.6" stroke="currentColor" strokeWidth="1.6" />
          <circle cx="14" cy="6.2" r="1.5" className="fill-amber-300 day-anim-spark" />
        </svg>
      );

    case 'kerja_rabu':
      return (
        <svg viewBox="0 0 28 28" className="w-5 h-5 sm:w-6 sm:h-6 text-white" fill="none" aria-hidden="true">
          <circle cx="14" cy="14" r="8.5" stroke="currentColor" strokeWidth="1.7" fill="currentColor" fillOpacity="0.12" />
          <g className="day-anim-compass">
            <polygon points="14,7.5 16,14 14,15.5 12,14" className="fill-amber-300" />
            <polygon points="14,20.5 16,14 14,12.5 12,14" fill="currentColor" opacity="0.7" />
          </g>
        </svg>
      );

    case 'kerja_kamis':
      return (
        <svg viewBox="0 0 28 28" className="w-5 h-5 sm:w-6 sm:h-6 text-white" fill="none" aria-hidden="true">
          <rect x="6" y="15" width="3.6" height="7" rx="1.2" fill="currentColor" opacity="0.75" className="day-anim-bar" />
          <rect x="12.2" y="11" width="3.6" height="11" rx="1.2" fill="currentColor" opacity="0.9" className="day-anim-bar" style={{ animationDelay: '0.25s' }} />
          <rect x="18.4" y="7" width="3.6" height="15" rx="1.2" className="fill-amber-300 day-anim-bar" style={{ animationDelay: '0.5s' }} />
        </svg>
      );

    case 'kerja_jumat_5':
      return (
        <svg viewBox="0 0 28 28" className="w-5 h-5 sm:w-6 sm:h-6 text-white" fill="none" aria-hidden="true">
          <path d="M14 5.5c4.5 2 6.8 6.4 5.2 11.4-1.2 3.6-4.4 5.3-5.2 5.6-.8-.3-4-2-5.2-5.6C7.2 11.9 9.5 7.5 14 5.5Z" stroke="currentColor" strokeWidth="1.7" fill="currentColor" fillOpacity="0.18" className="day-anim-float" />
          <path d="M14 9.5v9.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" opacity="0.75" />
          <circle cx="21" cy="7.5" r="1.6" className="fill-amber-300 day-anim-twinkle" />
        </svg>
      );

    case 'kerja_jumat_6':
      return (
        <svg viewBox="0 0 28 28" className="w-5 h-5 sm:w-6 sm:h-6 text-white" fill="none" aria-hidden="true">
          <path d="M18.2 18.4A6.8 6.8 0 0 1 10.6 8a6.8 6.8 0 1 0 10.1 9.1c-.8.6-1.6 1-2.5 1.3Z" fill="currentColor" fillOpacity="0.9" className="day-anim-float" />
          <circle cx="20.5" cy="8" r="1.4" className="fill-amber-300 day-anim-twinkle" />
          <circle cx="22.8" cy="12.6" r="1" className="fill-white/90 day-anim-twinkle" style={{ animationDelay: '0.8s' }} />
        </svg>
      );

    case 'kerja_sabtu_6':
    default:
      return (
        <svg viewBox="0 0 28 28" className="w-5 h-5 sm:w-6 sm:h-6 text-white" fill="none" aria-hidden="true">
          <circle cx="14" cy="14" r="7.5" stroke="currentColor" strokeWidth="1.6" strokeDasharray="3 2.5" className="day-anim-sun" opacity="0.85" />
          <path
            d="M14 9.2l1.4 2.8 3.1.4-2.2 2.2.5 3.1L14 16.2l-2.8 1.5.5-3.1-2.2-2.2 3.1-.4L14 9.2Z"
            className="fill-amber-300 day-anim-float"
          />
        </svg>
      );
  }
}

export function DashboardDayBadge({ theme }: { theme: DashboardDayTheme }) {
  const dotColor =
    theme.category === 'liburan'
      ? 'bg-amber-300'
      : theme.category === 'libur'
      ? 'bg-sky-200'
      : theme.category === 'kegiatan'
      ? 'bg-amber-300'
      : 'bg-emerald-300';

  return (
    <span
      className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] sm:text-[11px] font-semibold bg-white/14 border border-white/20 text-white/95 tracking-tight max-w-full"
      title={theme.accentTitle}
    >
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotColor} day-anim-twinkle`} />
      <span className="truncate">{theme.badgeLabel}</span>
    </span>
  );
}

export function DashboardDayBackdrop({ theme }: { theme: DashboardDayTheme }) {
  return (
    <div
      className="pointer-events-none select-none absolute inset-0 overflow-hidden"
      aria-hidden="true"
    >
      {/* Subtle radial atmospheric glow */}
      <div className="absolute -right-12 -top-16 w-56 h-56 sm:w-72 sm:h-72 rounded-full bg-white/10 blur-2xl day-anim-float" />
      <div className="absolute -left-10 -bottom-20 w-44 h-44 rounded-full bg-white/5 blur-2xl" />

      {/* Right-aligned thematic vector scene (subtle, never competes with text or CTA) */}
      <div className="hidden sm:flex items-center justify-end absolute right-36 md:right-48 top-1/2 -translate-y-1/2 opacity-20">
        {theme.id === 'liburan' && (
          <svg viewBox="0 0 140 90" className="w-36 h-24 text-white" fill="none">
            <circle cx="106" cy="24" r="11" className="fill-amber-200 day-anim-sun" />
            <g className="day-anim-palm">
              <path d="M54 78c2-18 6-32 11-44" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
              <path d="M65 34c-12-8-24-5-31 4 10-2 20 0 28 5" fill="currentColor" />
              <path d="M65 34c11-8 22-6 29 2-9-1-18 1-25 5" fill="currentColor" />
              <path d="M64 33c-5-12 2-21 11-24-3 7-3 15 0 22" fill="currentColor" opacity="0.85" />
            </g>
            <path d="M12 76c14-5 28-5 42 0s28 5 42 0 22-5 34 0" stroke="currentColor" strokeWidth="3" strokeLinecap="round" className="day-anim-wave" />
          </svg>
        )}

        {theme.id === 'libur_nasional' && (
          <svg viewBox="0 0 140 90" className="w-36 h-24 text-white" fill="none">
            <rect x="42" y="18" width="56" height="52" rx="10" stroke="currentColor" strokeWidth="3" />
            <path d="M42 33h56M56 12v10M84 12v10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
            <path d="M70 40l3.5 7 7.7 1.1-5.6 5.4 1.3 7.6L70 57.5l-6.9 3.6 1.3-7.6-5.6-5.4 7.7-1.1L70 40Z" className="fill-amber-200 day-anim-twinkle" />
            <circle cx="24" cy="28" r="3" fill="currentColor" className="day-anim-twinkle" style={{ animationDelay: '0.7s' }} />
            <circle cx="116" cy="52" r="2.5" fill="currentColor" className="day-anim-twinkle" style={{ animationDelay: '1.2s' }} />
          </svg>
        )}

        {theme.id === 'libur_sabtu' && (
          <svg viewBox="0 0 140 90" className="w-36 h-24 text-white" fill="none">
            <path d="M56 30c0-6 5-8 5-14" stroke="currentColor" strokeWidth="3" strokeLinecap="round" className="day-anim-steam" />
            <path d="M72 30c0-6 5-8 5-14" stroke="currentColor" strokeWidth="3" strokeLinecap="round" className="day-anim-steam" style={{ animationDelay: '0.6s' }} />
            <path d="M40 38h48v20a18 18 0 0 1-18 18H58a18 18 0 0 1-18-18V38Z" stroke="currentColor" strokeWidth="3.5" fill="currentColor" fillOpacity="0.16" />
            <path d="M88 45h10a9 9 0 0 1 0 18H88" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" />
          </svg>
        )}

        {theme.id === 'libur_minggu' && (
          <svg viewBox="0 0 140 90" className="w-36 h-24 text-white" fill="none">
            <circle cx="52" cy="30" r="14" className="fill-amber-200 day-anim-sun" />
            <path d="M46 68h58a14 14 0 0 0 2-27.8 20 20 0 0 0-38.4-4.8A15 15 0 0 0 46 68Z" fill="currentColor" className="day-anim-float" />
          </svg>
        )}

        {theme.id === 'kegiatan_ujian' && (
          <svg viewBox="0 0 140 90" className="w-36 h-24 text-white" fill="none">
            <rect x="34" y="14" width="48" height="62" rx="8" stroke="currentColor" strokeWidth="3" fill="currentColor" fillOpacity="0.12" />
            <path d="M46 32h24M46 44h18M46 56h14" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
            <circle cx="96" cy="54" r="18" stroke="currentColor" strokeWidth="3" />
            <path d="M96 44v10l7 4" stroke="currentColor" strokeWidth="3" strokeLinecap="round" className="day-anim-compass" />
          </svg>
        )}

        {theme.id === 'kegiatan' && (
          <svg viewBox="0 0 140 90" className="w-36 h-24 text-white" fill="none">
            <path d="M36 78V16" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
            <path d="M40 20c16-8 32 8 52-2v32c-20 10-36-6-52 2V20Z" fill="currentColor" className="day-anim-flag" />
            <circle cx="110" cy="24" r="4" className="fill-amber-200 day-anim-twinkle" />
            <circle cx="120" cy="44" r="3" fill="currentColor" className="day-anim-twinkle" style={{ animationDelay: '0.8s' }} />
          </svg>
        )}

        {theme.id === 'kerja_senin' && (
          <svg viewBox="0 0 140 90" className="w-36 h-24 text-white" fill="none">
            <path d="M34 76V18" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" />
            <path d="M38 22c14-6 28 7 44-1v26c-16 8-30-5-44 1V22Z" fill="currentColor" className="day-anim-flag" />
            <circle cx="104" cy="56" r="14" className="fill-amber-200 day-anim-float" />
            <path d="M18 76h104" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" opacity="0.7" />
          </svg>
        )}

        {theme.id === 'kerja_selasa' && (
          <svg viewBox="0 0 140 90" className="w-36 h-24 text-white" fill="none">
            <path d="M24 28c15-4 30-1 46 8 16-9 31-12 46-8v44c-15-4-30-1-46 8-16-9-31-12-46-8V28Z" stroke="currentColor" strokeWidth="3" fill="currentColor" fillOpacity="0.14" />
            <path d="M70 36v44" stroke="currentColor" strokeWidth="2.5" />
            <circle cx="70" cy="18" r="4.5" className="fill-amber-200 day-anim-spark" />
            <circle cx="54" cy="14" r="2.5" fill="currentColor" className="day-anim-spark" style={{ animationDelay: '0.5s' }} />
            <circle cx="86" cy="14" r="2.5" fill="currentColor" className="day-anim-spark" style={{ animationDelay: '0.9s' }} />
          </svg>
        )}

        {theme.id === 'kerja_rabu' && (
          <svg viewBox="0 0 140 90" className="w-36 h-24 text-white" fill="none">
            <circle cx="70" cy="45" r="30" stroke="currentColor" strokeWidth="3" strokeDasharray="6 5" />
            <g className="day-anim-compass">
              <polygon points="70,22 77,45 70,50 63,45" className="fill-amber-200" />
              <polygon points="70,68 77,45 70,40 63,45" fill="currentColor" opacity="0.75" />
            </g>
          </svg>
        )}

        {theme.id === 'kerja_kamis' && (
          <svg viewBox="0 0 140 90" className="w-36 h-24 text-white" fill="none">
            <rect x="28" y="50" width="16" height="26" rx="4" fill="currentColor" opacity="0.7" className="day-anim-bar" />
            <rect x="56" y="36" width="16" height="40" rx="4" fill="currentColor" opacity="0.85" className="day-anim-bar" style={{ animationDelay: '0.25s' }} />
            <rect x="84" y="20" width="16" height="56" rx="4" className="fill-amber-200 day-anim-bar" style={{ animationDelay: '0.5s' }} />
            <path d="M22 78h92" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" opacity="0.65" />
          </svg>
        )}

        {(theme.id === 'kerja_jumat_5' || theme.id === 'kerja_jumat_6') && (
          <svg viewBox="0 0 140 90" className="w-36 h-24 text-white" fill="none">
            <path d="M88 64A26 26 0 0 1 58 24a26 26 0 1 0 38 35c-2.6 2.2-5.2 3.8-8 5Z" fill="currentColor" className="day-anim-float" />
            <circle cx="96" cy="24" r="4.5" className="fill-amber-200 day-anim-twinkle" />
            <circle cx="110" cy="40" r="3" fill="currentColor" className="day-anim-twinkle" style={{ animationDelay: '0.7s' }} />
          </svg>
        )}

        {theme.id === 'kerja_sabtu_6' && (
          <svg viewBox="0 0 140 90" className="w-36 h-24 text-white" fill="none">
            <circle cx="70" cy="45" r="28" stroke="currentColor" strokeWidth="3" strokeDasharray="8 6" className="day-anim-sun" />
            <path d="M70 25l5.5 11.2 12.4 1.8-9 8.8 2.1 12.4L70 53.3l-11 5.9 2.1-12.4-9-8.8 12.4-1.8L70 25Z" className="fill-amber-200 day-anim-float" />
          </svg>
        )}
      </div>
    </div>
  );
}
