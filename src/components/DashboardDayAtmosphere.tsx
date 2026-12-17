'use client';

import React from 'react';
import type { DashboardDayTheme } from '@/lib/dashboardDayTheme';
import { LoginSeasonalBannerDecor, LoginSeasonalPill } from './LoginSeasonalAtmosphere';
import VectorPeopleScene from './VectorPeopleScene';
import { useTheme } from '@/context/ThemeContext';

/**
 * Pure Presentational Dashboard Day Atmosphere & Moving Human Vector Characters
 * (0 DB Queries, 0 Network Calls, 0 External Assets, GPU-Only CSS Keyframes)
 *
 * Merender:
 * 1. DashboardDayBackdrop       — latar glow atmosfer halus di dalam .portal-hero-banner
 * 2. DashboardDayCharacterScene — ilustrasi vektor karakter orang bergerak untuk 13 skenario hari
 * 3. DashboardDayIcon           — ikon emblem ringkas untuk kotak kiri hero banner (terutama mobile)
 * 4. DashboardDayBadge          — pill status konteks hari (Senin–Minggu, 5/6 hari, kegiatan, libur, liburan)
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
          </g>
          <path d="M4.5 22.8c2.2-1 4.4-1 6.6 0s4.4 1 6.6 0 4.4-1 5.8 0" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" className="day-anim-wave" opacity="0.85" />
        </svg>
      );

    case 'cuti_bersama':
      return (
        <svg viewBox="0 0 28 28" className="w-5 h-5 sm:w-6 sm:h-6 text-white" fill="none" aria-hidden="true">
          <rect x="4.5" y="7" width="19" height="16" rx="3.2" stroke="currentColor" strokeWidth="1.7" fill="currentColor" fillOpacity="0.14" />
          <path d="M4.5 11.5h19M9.5 4.8v3.4M18.5 4.8v3.4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
          <path d="M10.2 17.2l2.5 2.4 5.2-5.2" stroke="#FDE68A" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className="day-anim-twinkle" />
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
            <path d="M11.5 5v1.6M11.5 15.4V17M5.5 11h1.6M15.9 11h1.6" stroke="#FDE68A" strokeWidth="1.4" strokeLinecap="round" />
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

    case 'kegiatan_rapat':
      return (
        <svg viewBox="0 0 28 28" className="w-5 h-5 sm:w-6 sm:h-6 text-white" fill="none" aria-hidden="true">
          <rect x="4.8" y="6.5" width="18.4" height="12.5" rx="2.4" stroke="currentColor" strokeWidth="1.6" fill="currentColor" fillOpacity="0.14" />
          <path d="M8.5 11h11M8.5 14.8h7" stroke="#FDE68A" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M10 22.5l4-3.5 4 3.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    case 'kegiatan_rapor':
      return (
        <svg viewBox="0 0 28 28" className="w-5 h-5 sm:w-6 sm:h-6 text-white" fill="none" aria-hidden="true">
          <path d="M6 6.5h11a3 3 0 0 1 3 3v12.5H8.5A2.5 2.5 0 0 1 6 19.5v-13Z" stroke="currentColor" strokeWidth="1.7" fill="currentColor" fillOpacity="0.14" />
          <path d="M9.5 11h7M9.5 14.8h5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          <circle cx="20.5" cy="18.5" r="3.6" className="fill-amber-300 day-anim-twinkle" />
        </svg>
      );

    case 'kegiatan_lomba':
      return (
        <svg viewBox="0 0 28 28" className="w-5 h-5 sm:w-6 sm:h-6 text-white" fill="none" aria-hidden="true">
          <path d="M9 6.5h10v5a5 5 0 0 1-10 0v-5Z" stroke="currentColor" strokeWidth="1.7" fill="currentColor" fillOpacity="0.16" />
          <path d="M9 8.5H6.5a2 2 0 0 0 2 4M19 8.5h2.5a2 2 0 0 1-2 4M14 16.5v4M10.5 21.5h7" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          <circle cx="14" cy="10.5" r="1.5" className="fill-amber-300 day-anim-twinkle" />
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
          <circle cx="13.5" cy="8.2" r="3" fill="#FED7AA" />
          <path d="M8.5 22v-5.8a4.2 4.2 0 0 1 4.2-4.2h1.6a4.2 4.2 0 0 1 4.2 4.2V22" fill="currentColor" fillOpacity="0.92" />
          <path d="M18.2 14l3.5-4.2" stroke="#FDE68A" strokeWidth="2.1" strokeLinecap="round" className="day-char-wave" />
        </svg>
      );

    case 'kerja_selasa':
      return (
        <svg viewBox="0 0 28 28" className="w-5 h-5 sm:w-6 sm:h-6 text-white" fill="none" aria-hidden="true">
          <rect x="13" y="6" width="10.5" height="8.5" rx="1.6" stroke="currentColor" strokeWidth="1.5" fill="currentColor" fillOpacity="0.16" />
          <circle cx="8.5" cy="9.2" r="2.8" fill="#FED7AA" />
          <path d="M4.5 22v-5a3.5 3.5 0 0 1 3.5-3.5h1a3.5 3.5 0 0 1 3.5 3.5v5" fill="currentColor" fillOpacity="0.92" />
          <path d="M11.5 15l4.8-3.8" stroke="#FDE68A" strokeWidth="1.8" strokeLinecap="round" className="day-char-point" />
        </svg>
      );

    case 'kerja_rabu':
      return (
        <svg viewBox="0 0 28 28" className="w-5 h-5 sm:w-6 sm:h-6 text-white" fill="none" aria-hidden="true">
          <circle cx="14" cy="8.2" r="2.9" fill="#FED7AA" className="day-char-nod" />
          <path d="M9.2 17.5a4.8 4.8 0 0 1 9.6 0" fill="currentColor" fillOpacity="0.9" />
          <rect x="6.5" y="17.5" width="15" height="4.5" rx="1.2" fill="#E0F2FE" />
          <circle cx="14" cy="19.7" r="1" fill="#0284C7" />
        </svg>
      );

    case 'kerja_kamis':
      return (
        <svg viewBox="0 0 28 28" className="w-5 h-5 sm:w-6 sm:h-6 text-white" fill="none" aria-hidden="true">
          <circle cx="9.2" cy="9" r="2.6" fill="#FED7AA" />
          <circle cx="18.8" cy="9" r="2.6" fill="#FDBA74" />
          <path d="M5.2 21.5v-4.2a3.4 3.4 0 0 1 3.4-3.4h1.2a3.4 3.4 0 0 1 3.4 3.4v4.2" fill="currentColor" fillOpacity="0.92" />
          <path d="M14.8 21.5v-4.2a3.4 3.4 0 0 1 3.4-3.4h1.2a3.4 3.4 0 0 1 3.4 3.4v4.2" fill="#CCFBF1" fillOpacity="0.9" />
        </svg>
      );

    case 'kerja_jumat_5':
      return (
        <svg viewBox="0 0 28 28" className="w-5 h-5 sm:w-6 sm:h-6 text-white" fill="none" aria-hidden="true">
          <circle cx="13" cy="8.2" r="2.9" fill="#FED7AA" />
          <path d="M8.5 22v-5.5a4 4 0 0 1 4-4h1a4 4 0 0 1 4 4V22" fill="currentColor" fillOpacity="0.92" />
          <path d="M17.2 14.2l3.8-3.8" stroke="#FDE68A" strokeWidth="2" strokeLinecap="round" className="day-char-wave" />
          <circle cx="22.5" cy="7.5" r="1.4" className="fill-amber-300 day-anim-twinkle" />
        </svg>
      );

    case 'kerja_jumat_6':
      return (
        <svg viewBox="0 0 28 28" className="w-5 h-5 sm:w-6 sm:h-6 text-white" fill="none" aria-hidden="true">
          <circle cx="12.5" cy="8.5" r="2.8" fill="#FED7AA" />
          <path d="M8 22v-5.2a3.8 3.8 0 0 1 3.8-3.8h1.4a3.8 3.8 0 0 1 3.8 3.8V22" fill="currentColor" fillOpacity="0.92" />
          <circle cx="21" cy="8.5" r="1.6" className="fill-amber-300 day-anim-twinkle" />
        </svg>
      );

    case 'kerja_sabtu_6':
    default:
      return (
        <svg viewBox="0 0 28 28" className="w-5 h-5 sm:w-6 sm:h-6 text-white" fill="none" aria-hidden="true">
          <circle cx="13.5" cy="9" r="2.8" fill="#FED7AA" />
          <path d="M8.8 22v-5a3.8 3.8 0 0 1 3.8-3.8h1.8a3.8 3.8 0 0 1 3.8 3.8v5" fill="currentColor" fillOpacity="0.92" />
          <path
            d="M21 5.5l.9 1.9 2.1.3-1.5 1.4.4 2.1-1.9-1-1.9 1 .4-2.1-1.5-1.4 2.1-.3.9-1.9Z"
            className="fill-amber-300 day-char-cheer"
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
      : theme.shiftId === 'pulang'
      ? 'bg-emerald-300'
      : theme.shiftId === 'sore'
      ? 'bg-amber-300'
      : theme.shiftId === 'malam'
      ? 'bg-sky-200'
      : 'bg-emerald-300';

  const shiftSuffix =
    theme.category === 'kerja' && theme.shiftLabel ? ` · ${theme.shiftLabel}` : '';

  const showSeasonalPill = Boolean(
    theme.seasonalTheme &&
    theme.id !== 'cuti_bersama' &&
    !theme.badgeLabel.toLowerCase().includes(theme.seasonalTheme.badgeLabel.toLowerCase().slice(0, 10))
  );

  return (
    <span className="inline-flex flex-wrap items-center gap-1.5 max-w-full">
      <span
        className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] sm:text-[11px] font-semibold bg-white/14 border border-white/20 text-white/95 tracking-tight max-w-full"
        title={theme.shiftLabel ? `${theme.accentTitle} (${theme.shiftLabel})` : theme.accentTitle}
      >
        <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotColor} day-anim-twinkle`} />
        <span className="truncate">{theme.badgeLabel}{shiftSuffix}</span>
      </span>
      {showSeasonalPill && theme.seasonalTheme && (
        <LoginSeasonalPill theme={theme.seasonalTheme} />
      )}
    </span>
  );
}

export function DashboardDayBackdrop({ theme }: { theme: DashboardDayTheme }) {
  const { liteMode } = useTheme();
  if (liteMode) return null;
  const isNight = theme.shiftId === 'malam';
  const isSunset = theme.shiftId === 'sore';
  const isPulang = theme.shiftId === 'pulang';
  const isMorningOrDay = !isNight && !isSunset && !isPulang;
  const hasBunting =
    theme.id === 'kegiatan_lomba' || theme.id === 'kegiatan' || theme.id === 'kegiatan_rapor';
  const isUjian = theme.id === 'kegiatan_ujian';
  const isFestiveRest =
    theme.id === 'cuti_bersama' || theme.id === 'liburan' || theme.id === 'libur_nasional';

  return (
    <div
      className="pointer-events-none select-none absolute inset-0 overflow-hidden"
      aria-hidden="true"
    >
      {/* Lapisan 1: Ambient Depth Orbs */}
      <div className="absolute -right-12 -top-16 w-60 h-60 sm:w-80 sm:h-80 rounded-full bg-white/12 blur-2xl day-anim-float" />
      <div className="absolute -left-10 -bottom-20 w-48 h-48 rounded-full bg-amber-200/10 blur-2xl" />

      {/* Lapisan 2: Dinamika Langit & Cahaya WITA */}
      {isMorningOrDay && (
        <div className="absolute -inset-y-8 left-1/4 w-1/3 bg-gradient-to-r from-transparent via-white/14 to-transparent -skew-x-12 day-sunbeam-sweep" />
      )}

      {isSunset && (
        <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-amber-300/20 via-orange-300/10 to-transparent" />
      )}

      {isPulang && (
        <>
          <div className="absolute inset-y-0 -left-1/3 w-1/3 bg-gradient-to-r from-transparent via-emerald-200/22 to-transparent -skew-x-12 login-season-shimmer" />
          <svg viewBox="0 0 240 90" className="absolute right-4 top-1 w-56 h-20 opacity-65" fill="none">
            <path d="M180 18l2 4.2 4.6.6-3.3 3.2.8 4.6-4.1-2.2-4.1 2.2.8-4.6-3.3-3.2 4.6-.6 2-4.2Z" fill="#FDE68A" className="day-anim-twinkle" />
            <circle cx="145" cy="24" r="2.2" fill="#A7F3D0" className="day-anim-twinkle" style={{ animationDelay: '0.6s' }} />
            <circle cx="215" cy="36" r="1.8" fill="#FFFFFF" className="day-anim-twinkle" style={{ animationDelay: '1.1s' }} />
          </svg>
        </>
      )}

      {isNight && (
        <svg viewBox="0 0 360 120" className="absolute right-0 top-0 w-72 h-28 opacity-75" fill="none">
          <circle cx="190" cy="22" r="1.6" fill="#FFFFFF" className="day-anim-twinkle" />
          <circle cx="240" cy="34" r="2" fill="#FDE68A" className="day-anim-twinkle" style={{ animationDelay: '0.6s' }} />
          <circle cx="295" cy="18" r="1.5" fill="#BAE6FD" className="day-anim-twinkle" style={{ animationDelay: '1.2s' }} />
          <circle cx="332" cy="40" r="1.8" fill="#FFFFFF" className="day-anim-twinkle" style={{ animationDelay: '1.7s' }} />
          <line x1="210" y1="10" x2="255" y2="30" stroke="#FEF3C7" strokeWidth="1.6" strokeLinecap="round" className="day-shooting-star" />
        </svg>
      )}

      {/* Lapisan 3: Dekorasi Konteks Kegiatan / Ujian / Libur */}
      {hasBunting && (
        <svg viewBox="0 0 420 52" className="absolute top-0 right-0 w-72 sm:w-96 h-12 opacity-65 day-bunting-sway" fill="none">
          <path d="M10 4 Q 110 26, 210 10 T 410 8" stroke="#FEF3C7" strokeWidth="1.2" strokeOpacity="0.7" />
          <polygon points="48,13 62,15 53,27" fill="#FDE68A" fillOpacity="0.85" />
          <polygon points="94,18 108,19 100,31" fill="#34D399" fillOpacity="0.82" />
          <polygon points="142,17 156,16 149,29" fill="#38BDF8" fillOpacity="0.82" />
          <polygon points="190,11 204,10 197,23" fill="#F59E0B" fillOpacity="0.85" />
          <polygon points="242,14 256,16 248,28" fill="#FEF3C7" fillOpacity="0.8" />
          <polygon points="292,16 306,15 299,28" fill="#34D399" fillOpacity="0.82" />
          <polygon points="342,13 356,11 349,24" fill="#FDE68A" fillOpacity="0.85" />
        </svg>
      )}

      {isUjian && (
        <svg viewBox="0 0 200 120" className="absolute right-8 top-0 w-48 h-28 opacity-40" fill="none">
          <circle cx="130" cy="56" r="24" stroke="#FDE68A" strokeWidth="1.2" strokeDasharray="4 4" className="login-season-slow-spin" />
          <circle cx="130" cy="56" r="42" stroke="#BAE6FD" strokeWidth="1" strokeDasharray="3 6" className="login-season-ray-pulse" />
        </svg>
      )}

      {isFestiveRest && (
        <div className="absolute inset-y-0 -left-1/3 w-1/3 bg-gradient-to-r from-transparent via-amber-200/18 to-transparent -skew-x-12 login-season-shimmer" />
      )}

      {theme.seasonalTheme && <LoginSeasonalBannerDecor theme={theme.seasonalTheme} />}
    </div>
  );
}

/**
 * Panggung Karakter Vektor Orang Bergerak (Articulated Editorial Inline SVG)
 * Tampil jelas & proporsional di dalam .portal-hero-banner tanpa mengganggu CTA atau teks.
 * - Pada jam kerja inti (Pagi/Siang): menampilkan karakter unik Senin–Sabtu.
 * - Pada jam transisi (Sore, Absen Pulang, Malam): menampilkan adegan shift kontekstual.
 */
export function DashboardDayCharacterScene({ theme }: { theme: DashboardDayTheme }) {
  const { liteMode } = useTheme();
  if (liteMode) return null;
  // Prioritaskan adegan vektor orang merayakan Hari Besar SKB / Peringatan saat hari tersebut aktif
  if (theme.seasonalTheme) {
    const mappedMood =
      theme.shiftId === 'siang'
        ? 'siang'
        : theme.shiftId === 'sore' || theme.shiftId === 'pulang'
        ? 'sore'
        : theme.shiftId === 'malam'
        ? 'malam'
        : 'pagi';
    return (
      <VectorPeopleScene
        seasonalId={theme.seasonalTheme.id}
        timeMood={mappedMood}
        size="dashboard"
        title={theme.seasonalTheme.title}
      />
    );
  }

  const activeShift =
    theme.category === 'kerja' &&
    (theme.shiftId === 'sore' || theme.shiftId === 'pulang' || theme.shiftId === 'malam')
      ? theme.shiftId
      : undefined;
  const sceneTitle = theme.shiftLabel
    ? `${theme.accentTitle} · ${theme.shiftLabel}`
    : theme.accentTitle;

  return (
    <div
      className="flex items-center justify-center shrink-0 w-[78px] h-[52px] sm:w-32 sm:h-20 lg:w-44 lg:h-24 rounded-xl bg-gradient-to-b from-white/16 to-white/8 border border-white/25 shadow-inner backdrop-blur-[3px] px-1 py-0.5 sm:px-2 sm:py-1 select-none pointer-events-none"
      aria-hidden="true"
      title={sceneTitle}
      data-shift-scene={activeShift || theme.id}
    >
      {/* === SHIFT TRANSITION HUMAN VECTOR SCENES (SORE / PULANG / MALAM) === */}

      {/* SHIFT SORE: Matahari senja jingga, figur merapikan berkas/buku di meja jelang selesai */}
      {activeShift === 'sore' && (
        <svg viewBox="0 0 144 96" className="w-full h-full" fill="none">
          <ellipse cx="72" cy="86" rx="48" ry="5" fill="#FFFFFF" fillOpacity="0.18" />
          {/* Matahari sore jingga rendah di cakrawala */}
          <circle cx="116" cy="40" r="11" fill="#FDBA74" opacity="0.9" className="day-anim-float" />
          <path d="M98 52h36" stroke="#FDE68A" strokeWidth="1.8" strokeLinecap="round" opacity="0.6" />
          {/* Jam dinding sore */}
          <circle cx="28" cy="24" r="10" fill="#FFFFFF" fillOpacity="0.16" stroke="#FDE68A" strokeWidth="2" />
          <path d="M28 19v5l4 2.5" stroke="#FDE68A" strokeWidth="1.8" strokeLinecap="round" className="day-anim-compass" />
          {/* Karakter Sore merapikan meja */}
          <g className="day-char-breathe">
            <rect x="46" y="42" width="27" height="24" rx="8.5" fill="#FEF3C7" />
            <g className="day-char-nod">
              <circle cx="59.5" cy="29" r="9.4" fill="#FED7AA" />
              <path d="M50 27c1-6 5-8.5 9.5-8.5S68 21 69 27c-3-2-6-2.5-9.5-2.5S53 25 50 27Z" fill="#1E293B" />
              <circle cx="57" cy="29" r="1.2" fill="#0F172A" />
              <circle cx="62.5" cy="29" r="1.2" fill="#0F172A" />
              <path d="M57.5 33c1.3 1 2.8 1 4 0" stroke="#9A3412" strokeWidth="1.2" strokeLinecap="round" />
            </g>
            {/* Lengan merapikan tumpukan dokumen sore */}
            <g className="day-char-pack">
              <path d="M49 51l12 8M71 51l13 6" stroke="#FDE68A" strokeWidth="4.5" strokeLinecap="round" />
              <circle cx="62" cy="59" r="2.9" fill="#FED7AA" />
              <circle cx="85" cy="57" r="2.9" fill="#FED7AA" />
              <rect x="74" y="51" width="18" height="11" rx="2.5" fill="#FFFFFF" stroke="#D97706" strokeWidth="1.4" />
              <path d="M78 55h10M78 58.5h7" stroke="#0F766E" strokeWidth="1.4" strokeLinecap="round" />
            </g>
          </g>
          {/* Meja kerja sore */}
          <rect x="32" y="63" width="82" height="7" rx="3" fill="#FFFFFF" />
          <line x1="42" y1="70" x2="42" y2="85" stroke="#CBD5E1" strokeWidth="3.2" strokeLinecap="round" />
          <line x1="104" y1="70" x2="104" y2="85" stroke="#CBD5E1" strokeWidth="3.2" strokeLinecap="round" />
        </svg>
      )}

      {/* ABSEN PULANG: Lencana selesai centang emas-hijau, figur melambai ceria membawa tas pulang */}
      {activeShift === 'pulang' && (
        <svg viewBox="0 0 144 96" className="w-full h-full" fill="none">
          <ellipse cx="72" cy="86" rx="48" ry="5" fill="#FFFFFF" fillOpacity="0.18" />
          {/* Gerbang / pintu pulang di sisi kanan */}
          <rect x="102" y="34" width="26" height="48" rx="4" fill="#FFFFFF" fillOpacity="0.16" stroke="#CCFBF1" strokeWidth="2" />
          <circle cx="108" cy="59" r="1.8" fill="#FDE68A" />
          {/* Lencana Centang Pulang Selesai */}
          <g className="day-anim-float">
            <circle cx="28" cy="24" r="11" fill="#10B981" stroke="#ECFDF5" strokeWidth="2" />
            <path d="M23 24.5l3.5 3.5 6.8-7" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          </g>
          <circle cx="122" cy="18" r="2.8" fill="#FDE68A" className="day-anim-twinkle" />
          {/* Karakter Pulang Ceria */}
          <g className="day-char-walk">
            <path d="M58 66l-5 18M72 66l6 18" stroke="#0F172A" strokeWidth="5.2" strokeLinecap="round" />
            <rect x="52" y="41" width="26" height="27" rx="8" fill="#CCFBF1" />
            {/* Lengan kiri membawa tas pulang */}
            <g className="day-char-sway">
              <path d="M53 48l-9 13" stroke="#99F6E4" strokeWidth="4.6" strokeLinecap="round" />
              <rect x="30" y="59" width="18" height="13" rx="3" fill="#D97706" stroke="#FEF3C7" strokeWidth="1.5" />
            </g>
            {/* Lengan kanan melambai pamit pulang */}
            <g className="day-char-cheer">
              <path d="M77 45l14-14" stroke="#CCFBF1" strokeWidth="4.6" strokeLinecap="round" />
              <circle cx="92" cy="30" r="3.3" fill="#FED7AA" />
            </g>
            <g className="day-char-nod">
              <circle cx="65" cy="28" r="9.5" fill="#FED7AA" />
              <path d="M55.5 26c1-6 5-8.5 9.5-8.5s8.5 2.5 9.5 8.5c-3-2-6-2.5-9.5-2.5s-6.5.5-9.5 2.5Z" fill="#1E293B" />
              <circle cx="62.5" cy="28" r="1.2" fill="#0F172A" />
              <circle cx="68" cy="28" r="1.2" fill="#0F172A" />
              <path d="M62.5 32.5c1.5 1.4 3.5 1.4 5 0" stroke="#9A3412" strokeWidth="1.4" strokeLinecap="round" />
            </g>
          </g>
        </svg>
      )}

      {/* SHIFT MALAM: Bulan sabit + bintang berkelip, figur santai istirahat membaca di dekat lampu meja */}
      {activeShift === 'malam' && (
        <svg viewBox="0 0 144 96" className="w-full h-full" fill="none">
          <ellipse cx="72" cy="86" rx="48" ry="5" fill="#FFFFFF" fillOpacity="0.14" />
          {/* Bulan sabit & bintang malam */}
          <path d="M114 33a10.5 10.5 0 0 1-11.5-14.5 10.5 10.5 0 1 0 14.8 13.5c-1 .6-2.1.9-3.3 1Z" fill="#FDE68A" className="day-anim-moon" />
          <circle cx="122" cy="18" r="2.2" fill="#FFFFFF" className="day-anim-twinkle" />
          <circle cx="96" cy="22" r="1.8" fill="#BAE6FD" className="day-anim-twinkle" style={{ animationDelay: '0.7s' }} />
          {/* Lampu meja hangat di sisi kiri */}
          <path d="M26 82V50" stroke="#CBD5E1" strokeWidth="2.8" strokeLinecap="round" />
          <path d="M16 50h20l-4-11H20l-4 11Z" fill="#FDE68A" opacity="0.92" />
          <path d="M18 50l-4 16h24l-4-16H18Z" fill="#FDE68A" fillOpacity="0.18" />
          {/* Karakter Istirahat Malam */}
          <g className="day-char-breathe">
            <rect x="48" y="44" width="28" height="24" rx="9" fill="#E0F2FE" />
            <g className="day-char-nod">
              <circle cx="62" cy="30" r="9.4" fill="#FED7AA" />
              <path d="M52.5 28c1-6 5-8.5 9.5-8.5s8.5 2.5 9.5 8.5c-3-2-6-2.5-9.5-2.5s-6.5.5-9.5 2.5Z" fill="#1E293B" />
              <path d="M58.5 30c1 .7 2 .7 3 0M64.5 30c1 .7 2 .7 3 0" stroke="#0F172A" strokeWidth="1.3" strokeLinecap="round" />
            </g>
            {/* Buku terbuka santai malam */}
            <path d="M48 56c6-2 10 0 14 3 4-3 8-5 14-3v14c-6-2-10 0-14 3-4-3-8-5-14-3V56Z" fill="#FFFFFF" />
            <line x1="62" y1="59" x2="62" y2="73" stroke="#94A3B8" strokeWidth="1.5" />
          </g>
          {/* Kursi / meja istirahat */}
          <rect x="42" y="71" width="44" height="7" rx="3.5" fill="#FFFFFF" fillOpacity="0.28" />
        </svg>
      )}

      {/* === DAY-SPECIFIC HUMAN VECTOR SCENES (LIBUR / LIBURAN / KEGIATAN / FALLBACK) === */}

      {/* 1. SENIN: Figur semangat pagi memberi salam di samping bendera */}
      {!activeShift && theme.id === 'kerja_senin' && (
        <svg viewBox="0 0 144 96" className="w-full h-full" fill="none">
          <ellipse cx="72" cy="86" rx="46" ry="5" fill="#FFFFFF" fillOpacity="0.18" />
          {/* Matahari pagi */}
          <circle cx="116" cy="24" r="10" fill="#FDE68A" className="day-anim-float" />
          {/* Tiang & Bendera Senin */}
          <line x1="26" y1="84" x2="26" y2="18" stroke="#E2E8F0" strokeWidth="3" strokeLinecap="round" />
          <g className="day-anim-flag">
            <path d="M28 21h26v10H28V21Z" fill="#EF4444" />
            <path d="M28 31h26v10H28V31Z" fill="#FFFFFF" />
          </g>
          {/* Karakter Orang (Guru / Staf) */}
          <g className="day-char-breathe">
            {/* Kaki */}
            <path d="M74 66v18M86 66v18" stroke="#0F172A" strokeWidth="5.5" strokeLinecap="round" />
            {/* Badan kemeja kerja */}
            <rect x="67" y="41" width="26" height="27" rx="8" fill="#FFFFFF" />
            <path d="M80 41v15" stroke="#0284C7" strokeWidth="2.4" strokeLinecap="round" />
            {/* Lengan kiri */}
            <path d="M68 47l-7 13" stroke="#E2E8F0" strokeWidth="4.8" strokeLinecap="round" />
            {/* Lengan kanan melambai semangat */}
            <g className="day-char-wave">
              <path d="M92 46l12-12" stroke="#FFFFFF" strokeWidth="4.8" strokeLinecap="round" />
              <circle cx="105" cy="33" r="3.4" fill="#FED7AA" />
            </g>
            {/* Kepala & Rambut */}
            <g className="day-char-nod">
              <circle cx="80" cy="28" r="10" fill="#FED7AA" />
              <path d="M70 26c1-6 5-9 10-9s9 3 10 9c-3-2-6-3-10-3s-7 1-10 3Z" fill="#1E293B" />
              <circle cx="77" cy="28" r="1.2" fill="#0F172A" />
              <circle cx="83" cy="28" r="1.2" fill="#0F172A" />
              <path d="M77.5 32.5c1.5 1.3 3.5 1.3 5 0" stroke="#9A3412" strokeWidth="1.3" strokeLinecap="round" />
            </g>
          </g>
        </svg>
      )}

      {/* 2. SELASA: Figur guru mengajar menunjuk papan tulis + percikan ide */}
      {!activeShift && theme.id === 'kerja_selasa' && (
        <svg viewBox="0 0 144 96" className="w-full h-full" fill="none">
          <ellipse cx="72" cy="86" rx="48" ry="5" fill="#FFFFFF" fillOpacity="0.18" />
          {/* Papan tulis */}
          <rect x="66" y="16" width="60" height="42" rx="6" fill="#0F766E" stroke="#E2E8F0" strokeWidth="2.5" />
          <path d="M76 28h28M76 36h36M76 44h22" stroke="#CCFBF1" strokeWidth="2.4" strokeLinecap="round" opacity="0.9" />
          <circle cx="116" cy="26" r="3.2" fill="#FDE68A" className="day-anim-spark" />
          <line x1="80" y1="58" x2="74" y2="83" stroke="#CBD5E1" strokeWidth="2.8" strokeLinecap="round" />
          <line x1="112" y1="58" x2="118" y2="83" stroke="#CBD5E1" strokeWidth="2.8" strokeLinecap="round" />
          {/* Karakter Guru */}
          <g className="day-char-breathe">
            <path d="M38 66v18M49 66v18" stroke="#0F172A" strokeWidth="5.2" strokeLinecap="round" />
            <rect x="31" y="42" width="25" height="26" rx="8" fill="#E0F2FE" />
            <path d="M32 48l-6 12" stroke="#BAE6FD" strokeWidth="4.6" strokeLinecap="round" />
            {/* Lengan penunjuk materi */}
            <g className="day-char-point">
              <path d="M55 47l18-10" stroke="#E0F2FE" strokeWidth="4.6" strokeLinecap="round" />
              <line x1="72" y1="37" x2="86" y2="29" stroke="#FDE68A" strokeWidth="2" strokeLinecap="round" />
              <circle cx="73" cy="37" r="3.2" fill="#FED7AA" />
            </g>
            <g className="day-char-nod">
              <circle cx="43.5" cy="29" r="9.5" fill="#FED7AA" />
              <path d="M34 27c1-6 5-8.5 9.5-8.5S52 21 53 27c-3-2-6-2.5-9.5-2.5S37 25 34 27Z" fill="#1E293B" />
              <circle cx="41" cy="29" r="1.2" fill="#0F172A" />
              <circle cx="46.5" cy="29" r="1.2" fill="#0F172A" />
              <path d="M41.5 33c1.3 1.1 3 1.1 4.2 0" stroke="#9A3412" strokeWidth="1.2" strokeLinecap="round" />
            </g>
          </g>
        </svg>
      )}

      {/* 3. RABU: Figur duduk fokus mengetik di laptop meja kerja */}
      {!activeShift && theme.id === 'kerja_rabu' && (
        <svg viewBox="0 0 144 96" className="w-full h-full" fill="none">
          <ellipse cx="72" cy="86" rx="48" ry="5" fill="#FFFFFF" fillOpacity="0.18" />
          {/* Ikon progres mengapung */}
          <rect x="100" y="16" width="24" height="16" rx="4" fill="#FFFFFF" fillOpacity="0.22" className="day-anim-float" />
          <path d="M106 24l4 3 8-7" stroke="#FDE68A" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="day-anim-float" />
          {/* Karakter Duduk */}
          <g className="day-char-breathe">
            <rect x="44" y="43" width="28" height="24" rx="9" fill="#CCFBF1" />
            <g className="day-char-nod">
              <circle cx="58" cy="29" r="9.5" fill="#FED7AA" />
              <path d="M48.5 27c1-6 5-8.5 9.5-8.5s8.5 2.5 9.5 8.5c-3-2-6-2.5-9.5-2.5s-6.5.5-9.5 2.5Z" fill="#1E293B" />
              <circle cx="55.5" cy="29" r="1.2" fill="#0F172A" />
              <circle cx="61" cy="29" r="1.2" fill="#0F172A" />
            </g>
            {/* Lengan mengetik */}
            <g className="day-char-type">
              <path d="M48 52l14 7M68 52l10 7" stroke="#99F6E4" strokeWidth="4.6" strokeLinecap="round" />
              <circle cx="63" cy="59" r="3" fill="#FED7AA" />
              <circle cx="79" cy="59" r="3" fill="#FED7AA" />
            </g>
          </g>
          {/* Laptop & Meja */}
          <path d="M74 62h32l6-18H80l-6 18Z" fill="#E2E8F0" />
          <rect x="30" y="62" width="88" height="7" rx="3" fill="#FFFFFF" />
          <line x1="40" y1="69" x2="40" y2="85" stroke="#CBD5E1" strokeWidth="3.5" strokeLinecap="round" />
          <line x1="108" y1="69" x2="108" y2="85" stroke="#CBD5E1" strokeWidth="3.5" strokeLinecap="round" />
        </svg>
      )}

      {/* 4. KAMIS: Dua figur kolaborasi + grafik progres naik */}
      {!activeShift && theme.id === 'kerja_kamis' && (
        <svg viewBox="0 0 144 96" className="w-full h-full" fill="none">
          <ellipse cx="72" cy="86" rx="50" ry="5" fill="#FFFFFF" fillOpacity="0.18" />
          {/* Grafik progres belakang */}
          <rect x="96" y="38" width="8" height="24" rx="2" fill="#CCFBF1" fillOpacity="0.7" className="day-anim-bar" />
          <rect x="108" y="28" width="8" height="34" rx="2" fill="#A7F3D0" fillOpacity="0.85" className="day-anim-bar" style={{ animationDelay: '0.25s' }} />
          <rect x="120" y="18" width="8" height="44" rx="2" fill="#FDE68A" className="day-anim-bar" style={{ animationDelay: '0.5s' }} />
          {/* Figur 1 (Kiri) */}
          <g className="day-char-breathe">
            <path d="M32 66v18M42 66v18" stroke="#0F172A" strokeWidth="4.8" strokeLinecap="round" />
            <rect x="26" y="43" width="22" height="25" rx="7" fill="#FFFFFF" />
            <g className="day-char-gesture">
              <path d="M47 49l10-4" stroke="#FFFFFF" strokeWidth="4.2" strokeLinecap="round" />
              <circle cx="58" cy="45" r="2.8" fill="#FED7AA" />
            </g>
            <circle cx="37" cy="30" r="8.5" fill="#FED7AA" />
            <path d="M28.5 28c1-5 4.5-7.5 8.5-7.5s7.5 2.5 8.5 7.5c-2.5-1.8-5.5-2.2-8.5-2.2s-6 .4-8.5 2.2Z" fill="#1E293B" />
          </g>
          {/* Figur 2 (Tengah) */}
          <g className="day-char-breathe" style={{ animationDelay: '0.4s' }}>
            <path d="M68 66v18M78 66v18" stroke="#0F172A" strokeWidth="4.8" strokeLinecap="round" />
            <rect x="62" y="43" width="22" height="25" rx="7" fill="#CCFBF1" />
            <g className="day-char-nod">
              <circle cx="73" cy="30" r="8.5" fill="#FDBA74" />
              <path d="M64.5 28c1-5 4.5-7.5 8.5-7.5s7.5 2.5 8.5 7.5c-2.5-1.8-5.5-2.2-8.5-2.2s-6 .4-8.5 2.2Z" fill="#0F172A" />
            </g>
            <path d="M63 50l-8 4" stroke="#99F6E4" strokeWidth="4.2" strokeLinecap="round" />
          </g>
        </svg>
      )}

      {/* 5a. JUMAT (5 Hari Kerja): Figur ceria melambai bawa tas penutup pekan */}
      {!activeShift && theme.id === 'kerja_jumat_5' && (
        <svg viewBox="0 0 144 96" className="w-full h-full" fill="none">
          <ellipse cx="72" cy="86" rx="44" ry="5" fill="#FFFFFF" fillOpacity="0.18" />
          <circle cx="114" cy="22" r="3.5" fill="#FDE68A" className="day-anim-twinkle" />
          <circle cx="30" cy="26" r="2.5" fill="#FFFFFF" className="day-anim-twinkle" style={{ animationDelay: '0.7s' }} />
          <g className="day-char-walk">
            <path d="M64 66l-4 18M78 66l5 18" stroke="#0F172A" strokeWidth="5.2" strokeLinecap="round" />
            <rect x="58" y="41" width="26" height="27" rx="8" fill="#FEF3C7" />
            {/* Lengan kiri bawa tas kerja */}
            <g className="day-char-sway">
              <path d="M59 48l-8 14" stroke="#FDE68A" strokeWidth="4.6" strokeLinecap="round" />
              <rect x="38" y="60" width="18" height="13" rx="3" fill="#B45309" stroke="#FEF3C7" strokeWidth="1.5" />
            </g>
            {/* Lengan kanan melambai ceria */}
            <g className="day-char-wave">
              <path d="M83 46l13-13" stroke="#FEF3C7" strokeWidth="4.6" strokeLinecap="round" />
              <circle cx="97" cy="32" r="3.3" fill="#FED7AA" />
            </g>
            <g className="day-char-nod">
              <circle cx="71" cy="28" r="9.5" fill="#FED7AA" />
              <path d="M61.5 26c1-6 5-8.5 9.5-8.5s8.5 2.5 9.5 8.5c-3-2-6-2.5-9.5-2.5s-6.5.5-9.5 2.5Z" fill="#1E293B" />
              <circle cx="68.5" cy="28" r="1.2" fill="#0F172A" />
              <circle cx="74" cy="28" r="1.2" fill="#0F172A" />
              <path d="M68.5 32.5c1.5 1.3 3.5 1.3 5 0" stroke="#9A3412" strokeWidth="1.3" strokeLinecap="round" />
            </g>
          </g>
        </svg>
      )}

      {/* 5b. JUMAT (6 Hari Kerja): Figur Jumat Berkah tenang membawa buku */}
      {!activeShift && theme.id === 'kerja_jumat_6' && (
        <svg viewBox="0 0 144 96" className="w-full h-full" fill="none">
          <ellipse cx="72" cy="86" rx="44" ry="5" fill="#FFFFFF" fillOpacity="0.18" />
          {/* Bulan sabit & bintang tenang */}
          <path d="M114 34a10 10 0 0 1-11-14 10 10 0 1 0 14 13c-1 .6-2 .9-3 1Z" fill="#FDE68A" className="day-anim-float" />
          <circle cx="120" cy="20" r="2.2" fill="#FFFFFF" className="day-anim-twinkle" />
          <g className="day-char-breathe">
            <path d="M58 66v18M70 66v18" stroke="#0F172A" strokeWidth="5.2" strokeLinecap="round" />
            <rect x="51" y="41" width="26" height="27" rx="8" fill="#FFFFFF" />
            {/* Memegang buku di dada */}
            <rect x="57" y="49" width="16" height="12" rx="2.5" fill="#0D9488" />
            <path d="M52 48l7 8M76 48l-5 8" stroke="#E2E8F0" strokeWidth="4.4" strokeLinecap="round" />
            <g className="day-char-nod">
              <circle cx="64" cy="28" r="9.5" fill="#FED7AA" />
              <path d="M55 24h18v-3a6 6 0 0 0-6-6h-6a6 6 0 0 0-6 6v3Z" fill="#0F766E" />
              <circle cx="61.5" cy="28.5" r="1.2" fill="#0F172A" />
              <circle cx="67" cy="28.5" r="1.2" fill="#0F172A" />
              <path d="M62 32.5c1.3 1.1 3 1.1 4.2 0" stroke="#9A3412" strokeWidth="1.2" strokeLinecap="round" />
            </g>
          </g>
        </svg>
      )}

      {/* 6. SABTU (6 Hari Kerja): Figur mengangkat bintang pencapaian pekanan */}
      {!activeShift && theme.id === 'kerja_sabtu_6' && (
        <svg viewBox="0 0 144 96" className="w-full h-full" fill="none">
          <ellipse cx="72" cy="86" rx="44" ry="5" fill="#FFFFFF" fillOpacity="0.18" />
          <circle cx="106" cy="28" r="13" stroke="#FDE68A" strokeWidth="2" strokeDasharray="4 4" className="day-anim-sun" opacity="0.7" />
          <g className="day-char-breathe">
            <path d="M62 66v18M74 66v18" stroke="#0F172A" strokeWidth="5.2" strokeLinecap="round" />
            <rect x="55" y="42" width="26" height="26" rx="8" fill="#CCFBF1" />
            <path d="M56 49l-8 11" stroke="#99F6E4" strokeWidth="4.6" strokeLinecap="round" />
            {/* Lengan kanan mengangkat bintang */}
            <g className="day-char-cheer">
              <path d="M80 46l18-13" stroke="#CCFBF1" strokeWidth="4.6" strokeLinecap="round" />
              <circle cx="99" cy="32" r="3.2" fill="#FED7AA" />
              <path d="M106 18l2.5 5 5.5.8-4 3.9.9 5.5-4.9-2.6-4.9 2.6.9-5.5-4-3.9 5.5-.8L106 18Z" fill="#FDE68A" />
            </g>
            <g className="day-char-nod">
              <circle cx="68" cy="29" r="9.5" fill="#FED7AA" />
              <path d="M58.5 27c1-6 5-8.5 9.5-8.5s8.5 2.5 9.5 8.5c-3-2-6-2.5-9.5-2.5s-6.5.5-9.5 2.5Z" fill="#1E293B" />
              <circle cx="65.5" cy="29" r="1.2" fill="#0F172A" />
              <circle cx="71" cy="29" r="1.2" fill="#0F172A" />
              <path d="M65.5 33.2c1.5 1.3 3.5 1.3 5 0" stroke="#9A3412" strokeWidth="1.3" strokeLinecap="round" />
            </g>
          </g>
        </svg>
      )}

      {/* 7a. KEGIATAN: Figur koordinator acara mengibarkan bendera kegiatan + bintang */}
      {theme.id === 'kegiatan' && (
        <svg viewBox="0 0 144 96" className="w-full h-full" fill="none">
          <ellipse cx="72" cy="86" rx="46" ry="5" fill="#FFFFFF" fillOpacity="0.18" />
          <circle cx="28" cy="22" r="3" fill="#FDE68A" className="day-anim-twinkle" />
          <circle cx="122" cy="26" r="3.2" fill="#FFFFFF" className="day-anim-twinkle" style={{ animationDelay: '0.6s' }} />
          <circle cx="114" cy="50" r="2.2" fill="#FDE68A" className="day-anim-twinkle" style={{ animationDelay: '1.1s' }} />
          <g className="day-char-breathe">
            <path d="M58 66v18M70 66v18" stroke="#0F172A" strokeWidth="5.2" strokeLinecap="round" />
            <rect x="51" y="42" width="26" height="26" rx="8" fill="#FEF3C7" />
            <path d="M52 48l-10-6" stroke="#FDE68A" strokeWidth="4.6" strokeLinecap="round" />
            {/* Lengan kanan mengibarkan bendera kegiatan */}
            <g className="day-char-wave">
              <path d="M76 47l14-10" stroke="#FEF3C7" strokeWidth="4.6" strokeLinecap="round" />
              <line x1="90" y1="54" x2="90" y2="16" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" />
              <path d="M92 18c8-3 15 3 23-1v15c-8 4-15-2-23 1V18Z" fill="#F59E0B" className="day-anim-flag" />
              <circle cx="90" cy="37" r="3.2" fill="#FED7AA" />
            </g>
            <g className="day-char-nod">
              <circle cx="64" cy="29" r="9.5" fill="#FED7AA" />
              <path d="M54.5 27c1-6 5-8.5 9.5-8.5s8.5 2.5 9.5 8.5c-3-2-6-2.5-9.5-2.5s-6.5.5-9.5 2.5Z" fill="#1E293B" />
              <circle cx="61.5" cy="29" r="1.2" fill="#0F172A" />
              <circle cx="67" cy="29" r="1.2" fill="#0F172A" />
              <path d="M61.5 33.2c1.5 1.3 3.5 1.3 5 0" stroke="#9A3412" strokeWidth="1.3" strokeLinecap="round" />
            </g>
          </g>
        </svg>
      )}

      {/* 7b. KEGIATAN UJIAN: Figur pengawas membawa clipboard & jam ujian */}
      {theme.id === 'kegiatan_ujian' && (
        <svg viewBox="0 0 144 96" className="w-full h-full" fill="none">
          <ellipse cx="72" cy="86" rx="46" ry="5" fill="#FFFFFF" fillOpacity="0.18" />
          {/* Jam Ujian */}
          <circle cx="110" cy="28" r="13" fill="#FFFFFF" fillOpacity="0.18" stroke="#FDE68A" strokeWidth="2.4" />
          <path d="M110 21v7l5 3" stroke="#FDE68A" strokeWidth="2.2" strokeLinecap="round" className="day-anim-compass" />
          <g className="day-char-breathe">
            <path d="M54 66v18M66 66v18" stroke="#0F172A" strokeWidth="5.2" strokeLinecap="round" />
            <rect x="47" y="42" width="26" height="26" rx="8" fill="#E0F2FE" />
            {/* Clipboard ujian */}
            <rect x="64" y="46" width="18" height="22" rx="3" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="1.5" />
            <rect x="69" y="44" width="8" height="4" rx="1.2" fill="#D97706" />
            <path d="M68 53h10M68 58h8M68 63h6" stroke="#1E40AF" strokeWidth="1.6" strokeLinecap="round" />
            <path d="M48 49l-6 12" stroke="#BAE6FD" strokeWidth="4.6" strokeLinecap="round" />
            <g className="day-char-nod">
              <circle cx="60" cy="29" r="9.5" fill="#FED7AA" />
              <path d="M50.5 27c1-6 5-8.5 9.5-8.5s8.5 2.5 9.5 8.5c-3-2-6-2.5-9.5-2.5s-6.5.5-9.5 2.5Z" fill="#1E293B" />
              <circle cx="57.5" cy="29" r="1.2" fill="#0F172A" />
              <circle cx="63" cy="29" r="1.2" fill="#0F172A" />
            </g>
          </g>
        </svg>
      )}

      {/* 7c. KEGIATAN RAPAT / WORKSHOP / IHT: Dua figur berdiskusi di depan layar presentasi */}
      {theme.id === 'kegiatan_rapat' && (
        <svg viewBox="0 0 144 96" className="w-full h-full" fill="none">
          <ellipse cx="72" cy="86" rx="50" ry="5" fill="#FFFFFF" fillOpacity="0.18" />
          <rect x="74" y="16" width="54" height="36" rx="5" fill="#0F766E" stroke="#E2E8F0" strokeWidth="2.2" />
          <path d="M84 26h24M84 34h34M84 42h18" stroke="#FDE68A" strokeWidth="2.2" strokeLinecap="round" />
          <line x1="101" y1="52" x2="101" y2="66" stroke="#CBD5E1" strokeWidth="2.6" />
          <g className="day-char-breathe">
            <path d="M36 66v18M47 66v18" stroke="#0F172A" strokeWidth="5" strokeLinecap="round" />
            <rect x="29" y="42" width="25" height="26" rx="8" fill="#FFFFFF" />
            <g className="day-char-point">
              <path d="M53 47l18-10" stroke="#FFFFFF" strokeWidth="4.4" strokeLinecap="round" />
              <circle cx="72" cy="36" r="3" fill="#FED7AA" />
            </g>
            <g className="day-char-nod">
              <circle cx="41.5" cy="29" r="9.2" fill="#FED7AA" />
              <path d="M32 27c1-6 5-8.5 9.5-8.5s8.5 2.5 9.5 8.5c-3-2-6-2.5-9.5-2.5s-6.5.5-9.5 2.5Z" fill="#1E293B" />
            </g>
          </g>
          <rect x="70" y="66" width="54" height="7" rx="3" fill="#FFFFFF" fillOpacity="0.85" />
        </svg>
      )}

      {/* 7d. KEGIATAN RAPOR: Figur membawa map rapor emas + bintang apresiasi */}
      {theme.id === 'kegiatan_rapor' && (
        <svg viewBox="0 0 144 96" className="w-full h-full" fill="none">
          <ellipse cx="72" cy="86" rx="46" ry="5" fill="#FFFFFF" fillOpacity="0.18" />
          <path d="M112 18l2.6 5.2 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8L112 18Z" fill="#FDE68A" className="day-anim-twinkle" />
          <g className="day-char-breathe">
            <path d="M56 66v18M68 66v18" stroke="#0F172A" strokeWidth="5.2" strokeLinecap="round" />
            <rect x="49" y="42" width="26" height="26" rx="8" fill="#CCFBF1" />
            <g className="day-char-cheer">
              <path d="M74 48l16-8" stroke="#CCFBF1" strokeWidth="4.6" strokeLinecap="round" />
              <rect x="86" y="28" width="18" height="24" rx="3" fill="#D97706" stroke="#FEF3C7" strokeWidth="1.6" />
              <path d="M90 36h10M90 41h7" stroke="#FEF3C7" strokeWidth="1.5" strokeLinecap="round" />
            </g>
            <g className="day-char-nod">
              <circle cx="62" cy="29" r="9.5" fill="#FED7AA" />
              <path d="M52.5 27c1-6 5-8.5 9.5-8.5s8.5 2.5 9.5 8.5c-3-2-6-2.5-9.5-2.5s-6.5.5-9.5 2.5Z" fill="#1E293B" />
              <path d="M59.5 33c1.5 1.3 3.5 1.3 5 0" stroke="#9A3412" strokeWidth="1.3" strokeLinecap="round" />
            </g>
          </g>
        </svg>
      )}

      {/* 7e. KEGIATAN LOMBA / CLASSMEETING / P5 / PRAMUKA: Figur mengangkat piala prestasi */}
      {theme.id === 'kegiatan_lomba' && (
        <svg viewBox="0 0 144 96" className="w-full h-full" fill="none">
          <ellipse cx="72" cy="86" rx="46" ry="5" fill="#FFFFFF" fillOpacity="0.18" />
          <circle cx="28" cy="24" r="3" fill="#FDE68A" className="day-anim-twinkle" />
          <circle cx="118" cy="22" r="3.2" fill="#FFFFFF" className="day-anim-twinkle" style={{ animationDelay: '0.7s' }} />
          <g className="day-char-breathe">
            <path d="M58 66v18M70 66v18" stroke="#0F172A" strokeWidth="5.2" strokeLinecap="round" />
            <rect x="51" y="42" width="26" height="26" rx="8" fill="#FEF3C7" />
            <path d="M52 48l-10-8" stroke="#FDE68A" strokeWidth="4.6" strokeLinecap="round" />
            <g className="day-char-cheer">
              <path d="M76 47l15-11" stroke="#FEF3C7" strokeWidth="4.6" strokeLinecap="round" />
              <path d="M89 20h14v7a7 7 0 0 1-14 0v-7Z" fill="#F59E0B" stroke="#FEF3C7" strokeWidth="1.5" />
              <path d="M96 34v5M91 39h10" stroke="#FEF3C7" strokeWidth="1.8" strokeLinecap="round" />
            </g>
            <g className="day-char-nod">
              <circle cx="64" cy="29" r="9.5" fill="#FED7AA" />
              <path d="M54.5 27c1-6 5-8.5 9.5-8.5s8.5 2.5 9.5 8.5c-3-2-6-2.5-9.5-2.5s-6.5.5-9.5 2.5Z" fill="#1E293B" />
              <path d="M61.5 33c1.5 1.3 3.5 1.3 5 0" stroke="#9A3412" strokeWidth="1.3" strokeLinecap="round" />
            </g>
          </g>
        </svg>
      )}

      {/* 8a. CUTI BERSAMA SKB: Kalender centang SKB + figur santai melambai */}
      {theme.id === 'cuti_bersama' && (
        <svg viewBox="0 0 144 96" className="w-full h-full" fill="none">
          <ellipse cx="72" cy="86" rx="48" ry="5" fill="#FFFFFF" fillOpacity="0.18" />
          <rect x="86" y="20" width="40" height="38" rx="6" fill="#FFFFFF" fillOpacity="0.16" stroke="#FDE68A" strokeWidth="2.2" />
          <path d="M86 31h40" stroke="#FDE68A" strokeWidth="2" />
          <path d="M98 44l5 5 11-11" stroke="#A7F3D0" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" className="day-anim-twinkle" />
          <g className="day-char-breathe">
            <path d="M44 66v18M56 66v18" stroke="#0F172A" strokeWidth="5.2" strokeLinecap="round" />
            <rect x="37" y="42" width="26" height="26" rx="8" fill="#E0F2FE" />
            <path d="M38 49l-6 12" stroke="#BAE6FD" strokeWidth="4.6" strokeLinecap="round" />
            <g className="day-char-wave">
              <path d="M62 47l13-12" stroke="#E0F2FE" strokeWidth="4.6" strokeLinecap="round" />
              <circle cx="76" cy="34" r="3.2" fill="#FED7AA" />
            </g>
            <g className="day-char-nod">
              <circle cx="50" cy="29" r="9.5" fill="#FED7AA" />
              <path d="M40.5 27c1-6 5-8.5 9.5-8.5s8.5 2.5 9.5 8.5c-3-2-6-2.5-9.5-2.5s-6.5.5-9.5 2.5Z" fill="#1E293B" />
              <path d="M47.5 33c1.5 1.3 3.5 1.3 5 0" stroke="#9A3412" strokeWidth="1.3" strokeLinecap="round" />
            </g>
          </g>
        </svg>
      )}

      {/* 8. LIBUR NASIONAL: Figur santai melambai di sebelah kalender bintang */}
      {theme.id === 'libur_nasional' && (
        <svg viewBox="0 0 144 96" className="w-full h-full" fill="none">
          <ellipse cx="72" cy="86" rx="46" ry="5" fill="#FFFFFF" fillOpacity="0.18" />
          {/* Kalender Tanggal Merah */}
          <rect x="88" y="22" width="38" height="36" rx="6" fill="#FFFFFF" fillOpacity="0.16" stroke="#FFFFFF" strokeWidth="2.2" />
          <path d="M88 33h38" stroke="#FFFFFF" strokeWidth="2" />
          <path d="M107 37l2.2 4.4 4.8.7-3.5 3.4.8 4.8-4.3-2.3-4.3 2.3.8-4.8-3.5-3.4 4.8-.7L107 37Z" fill="#FDE68A" className="day-anim-twinkle" />
          <g className="day-char-breathe">
            <path d="M46 66v18M58 66v18" stroke="#0F172A" strokeWidth="5.2" strokeLinecap="round" />
            <rect x="39" y="42" width="26" height="26" rx="8" fill="#FEF3C7" />
            <path d="M40 49l-6 12" stroke="#FDE68A" strokeWidth="4.6" strokeLinecap="round" />
            <g className="day-char-wave">
              <path d="M64 47l12-11" stroke="#FEF3C7" strokeWidth="4.6" strokeLinecap="round" />
              <circle cx="77" cy="35" r="3.2" fill="#FED7AA" />
            </g>
            <g className="day-char-nod">
              <circle cx="52" cy="29" r="9.5" fill="#FED7AA" />
              <path d="M42.5 27c1-6 5-8.5 9.5-8.5s8.5 2.5 9.5 8.5c-3-2-6-2.5-9.5-2.5s-6.5.5-9.5 2.5Z" fill="#1E293B" />
              <circle cx="49.5" cy="29" r="1.2" fill="#0F172A" />
              <circle cx="55" cy="29" r="1.2" fill="#0F172A" />
            </g>
          </g>
        </svg>
      )}

      {/* 9. SABTU LIBUR (5 Hari Kerja): Figur duduk santai menikmati kopi/teh hangat */}
      {theme.id === 'libur_sabtu' && (
        <svg viewBox="0 0 144 96" className="w-full h-full" fill="none">
          <ellipse cx="72" cy="86" rx="46" ry="5" fill="#FFFFFF" fillOpacity="0.18" />
          {/* Awan santai */}
          <path d="M92 30h28a7 7 0 0 0 1-13.9 10 10 0 0 0-19.2-2.4A7.5 7.5 0 0 0 92 30Z" fill="#FFFFFF" fillOpacity="0.28" className="day-anim-float" />
          {/* Kursi santai */}
          <rect x="34" y="64" width="44" height="8" rx="4" fill="#FFFFFF" fillOpacity="0.3" />
          <g className="day-char-breathe">
            <rect x="44" y="42" width="26" height="24" rx="8" fill="#E0F2FE" />
            <g className="day-char-nod">
              <circle cx="57" cy="29" r="9.5" fill="#FED7AA" />
              <path d="M47.5 27c1-6 5-8.5 9.5-8.5s8.5 2.5 9.5 8.5c-3-2-6-2.5-9.5-2.5s-6.5.5-9.5 2.5Z" fill="#1E293B" />
              <path d="M53.5 29c1 .8 2 .8 3 0M59.5 29c1 .8 2 .8 3 0" stroke="#0F172A" strokeWidth="1.3" strokeLinecap="round" />
            </g>
            {/* Lengan memegang cangkir hangat */}
            <g className="day-char-sip">
              <path d="M68 50l14-4" stroke="#E0F2FE" strokeWidth="4.6" strokeLinecap="round" />
              <rect x="81" y="42" width="13" height="12" rx="3" fill="#FFFFFF" />
              <path d="M94 45h3a2.5 2.5 0 0 1 0 5h-3" stroke="#FFFFFF" strokeWidth="2" />
              <path d="M85 38c0-3 2-4 2-7" stroke="#FDE68A" strokeWidth="1.8" strokeLinecap="round" className="day-anim-steam" />
              <path d="M90 38c0-3 2-4 2-7" stroke="#FDE68A" strokeWidth="1.8" strokeLinecap="round" className="day-anim-steam" style={{ animationDelay: '0.5s' }} />
            </g>
          </g>
        </svg>
      )}

      {/* 10. MINGGU LIBUR: Figur membaca santai di bawah matahari & awan */}
      {theme.id === 'libur_minggu' && (
        <svg viewBox="0 0 144 96" className="w-full h-full" fill="none">
          <ellipse cx="72" cy="86" rx="46" ry="5" fill="#FFFFFF" fillOpacity="0.18" />
          <circle cx="110" cy="24" r="10" fill="#FDE68A" className="day-anim-sun" />
          <path d="M90 42h32a8 8 0 0 0 1-15.8 11 11 0 0 0-21.2-2.6A8 8 0 0 0 90 42Z" fill="#FFFFFF" fillOpacity="0.32" className="day-anim-float" />
          <g className="day-char-breathe">
            <rect x="42" y="44" width="28" height="24" rx="9" fill="#CCFBF1" />
            <g className="day-char-nod">
              <circle cx="56" cy="30" r="9.5" fill="#FED7AA" />
              <path d="M46.5 28c1-6 5-8.5 9.5-8.5s8.5 2.5 9.5 8.5c-3-2-6-2.5-9.5-2.5s-6.5.5-9.5 2.5Z" fill="#1E293B" />
            </g>
            {/* Buku terbuka santai */}
            <path d="M44 56c6-2 10 0 14 3 4-3 8-5 14-3v14c-6-2-10 0-14 3-4-3-8-5-14-3V56Z" fill="#FFFFFF" />
            <line x1="58" y1="59" x2="58" y2="73" stroke="#94A3B8" strokeWidth="1.5" />
          </g>
        </svg>
      )}

      {/* 11. LIBURAN PANJANG / SEMESTER: Figur topi pantai + koper melambai di dekat pohon palem & ombak */}
      {theme.id === 'liburan' && (
        <svg viewBox="0 0 144 96" className="w-full h-full" fill="none">
          <ellipse cx="72" cy="86" rx="50" ry="5" fill="#FFFFFF" fillOpacity="0.18" />
          {/* Matahari liburan */}
          <circle cx="118" cy="20" r="9.5" fill="#FDE68A" className="day-anim-sun" />
          {/* Pohon Palem bergoyang */}
          <g className="day-anim-palm">
            <path d="M104 82c2-16 5-28 9-39" stroke="#FDE68A" strokeWidth="3.6" strokeLinecap="round" />
            <path d="M113 43c-10-6-19-4-25 3 8-1 16 0 22 4" fill="#A7F3D0" />
            <path d="M113 43c9-6 18-4 24 2-7-1-14 1-20 4" fill="#A7F3D0" />
            <path d="M112 42c-4-9 2-16 9-19-2 6-2 12 0 17" fill="#6EE7B7" />
          </g>
          {/* Koper liburan */}
          <rect x="20" y="57" width="16" height="24" rx="3.5" fill="#F59E0B" stroke="#FEF3C7" strokeWidth="1.6" />
          <path d="M25 57v-5h6v5" stroke="#FEF3C7" strokeWidth="1.8" strokeLinecap="round" />
          {/* Karakter Liburan */}
          <g className="day-char-breathe">
            <path d="M52 66v16M64 66v16" stroke="#0F172A" strokeWidth="5" strokeLinecap="round" />
            <rect x="45" y="42" width="26" height="26" rx="8" fill="#FEF3C7" />
            <path d="M46 49l-9 10" stroke="#FDE68A" strokeWidth="4.4" strokeLinecap="round" />
            <g className="day-char-wave">
              <path d="M70 46l13-13" stroke="#FEF3C7" strokeWidth="4.6" strokeLinecap="round" />
              <circle cx="84" cy="32" r="3.2" fill="#FED7AA" />
            </g>
            <g className="day-char-nod">
              <circle cx="58" cy="29" r="9.2" fill="#FED7AA" />
              {/* Topi Pantai */}
              <ellipse cx="58" cy="22" rx="14" ry="3.2" fill="#FDE68A" />
              <path d="M50 22c1-5 4-7 8-7s7 2 8 7H50Z" fill="#F59E0B" />
              <circle cx="55.5" cy="29" r="1.2" fill="#0F172A" />
              <circle cx="61" cy="29" r="1.2" fill="#0F172A" />
              <path d="M55.5 33c1.5 1.3 3.5 1.3 5 0" stroke="#9A3412" strokeWidth="1.3" strokeLinecap="round" />
            </g>
          </g>
          {/* Ombak pantai */}
          <path d="M14 84c12-4 24-4 36 0s24 4 36 0 24-4 38 0" stroke="#BAE6FD" strokeWidth="2.4" strokeLinecap="round" className="day-anim-wave" />
        </svg>
      )}
    </div>
  );
}
