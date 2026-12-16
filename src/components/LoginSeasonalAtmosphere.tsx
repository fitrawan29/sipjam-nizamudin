'use client';

import React from 'react';
import type { LoginSeasonalEffectId, LoginSeasonalTheme } from '@/lib/loginSeasonalTheme';

/**
 * Pure Presentational Login Seasonal Atmosphere (Indonesian Holidays & Related Months)
 * (0 DB Queries, 0 Network Calls, 0 Console Logs, 0 External Assets, GPU-Only CSS Keyframes)
 *
 * Merender:
 * 1. LoginSeasonalBackdrop    — animasi ambient berlapis 2-kedalaman di latar #login-screen
 * 2. LoginSeasonalBannerDecor — aksen vektor halus + shimmer hari puncak di .portal-hero-banner
 * 3. LoginSeasonalPill        — micro-badge status hari besar / bulan terkait
 */

function SeasonalMiniIcon({ id }: { id: LoginSeasonalEffectId }) {
  switch (id) {
    case 'ramadan':
    case 'tahun_baru_islam':
    case 'maulid_isra':
      return (
        <svg viewBox="0 0 18 18" className="w-3.5 h-3.5 shrink-0" fill="none" aria-hidden="true">
          <path
            d="M11.6 12.2A5.2 5.2 0 0 1 6.2 4.3a5.2 5.2 0 1 0 7.5 6.8 5.2 5.2 0 0 1-2.1 1.1Z"
            fill="#FDE68A"
          />
          <circle cx="13.2" cy="4.8" r="1.1" fill="#FEF3C7" className="login-season-twinkle" />
        </svg>
      );

    case 'idul_fitri':
    case 'idul_adha':
      return (
        <svg viewBox="0 0 18 18" className="w-3.5 h-3.5 shrink-0" fill="none" aria-hidden="true">
          <path d="M9 2.2L15 9L9 15.8L3 9L9 2.2Z" stroke="#FDE68A" strokeWidth="1.4" fill="#10B981" fillOpacity="0.45" />
          <path d="M6 5.6L12 12.4M12 5.6L6 12.4" stroke="#FEF3C7" strokeWidth="1" opacity="0.85" />
        </svg>
      );

    case 'natal':
      return (
        <svg viewBox="0 0 18 18" className="w-3.5 h-3.5 shrink-0" fill="none" aria-hidden="true">
          <path
            d="M9 2.4v13.2M2.4 9h13.2M4.4 4.4l9.2 9.2M13.6 4.4l-9.2 9.2"
            stroke="#FEF3C7"
            strokeWidth="1.4"
            strokeLinecap="round"
            className="login-season-twinkle"
          />
        </svg>
      );

    case 'paskah':
      return (
        <svg viewBox="0 0 18 18" className="w-3.5 h-3.5 shrink-0" fill="none" aria-hidden="true">
          <circle cx="9" cy="9" r="3.2" fill="#FDE68A" />
          <path
            d="M9 2.2v2.4M9 13.4v2.4M2.2 9h2.4M13.4 9h2.4"
            stroke="#FEF3C7"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
        </svg>
      );

    case 'nyepi':
      return (
        <svg viewBox="0 0 18 18" className="w-3.5 h-3.5 shrink-0" fill="none" aria-hidden="true">
          <circle cx="9" cy="9" r="4.5" stroke="#FDE68A" strokeWidth="1.3" strokeDasharray="2 2" />
          <circle cx="9" cy="9" r="1.8" fill="#FEF3C7" className="login-season-twinkle" />
        </svg>
      );

    case 'waisak':
      return (
        <svg viewBox="0 0 18 18" className="w-3.5 h-3.5 shrink-0" fill="none" aria-hidden="true">
          <path
            d="M9 3.5c2 2.4 2.6 5.2 0 8.5-2.6-3.3-2-6.1 0-8.5Z"
            fill="#FDE68A"
            fillOpacity="0.9"
          />
          <path
            d="M4.2 9.2c1.8.4 3.4 1.6 4.8 3.2-2.2.2-4-.6-4.8-3.2ZM13.8 9.2c-1.8.4-3.4 1.6-4.8 3.2 2.2.2 4-.6 4.8-3.2Z"
            fill="#FDBA74"
            fillOpacity="0.85"
          />
        </svg>
      );

    case 'imlek':
      return (
        <svg viewBox="0 0 18 18" className="w-3.5 h-3.5 shrink-0" fill="none" aria-hidden="true">
          <ellipse cx="9" cy="9" rx="4.6" ry="4" fill="#EF4444" stroke="#FDE68A" strokeWidth="1.3" />
          <path d="M9 3v2M9 13v2.5" stroke="#FDE68A" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );

    case 'kemerdekaan':
      return (
        <svg viewBox="0 0 18 18" className="w-3.5 h-3.5 shrink-0" fill="none" aria-hidden="true">
          <rect x="2.5" y="4.2" width="13" height="4.8" rx="1" fill="#EF4444" />
          <rect x="2.5" y="9" width="13" height="4.8" rx="1" fill="#FFFFFF" />
        </svg>
      );

    case 'pendidikan_nasional':
      return (
        <svg viewBox="0 0 18 18" className="w-3.5 h-3.5 shrink-0" fill="none" aria-hidden="true">
          <path d="M9 3l1.4 3.1 3.4.5-2.5 2.4.6 3.4L9 10.7 6.1 12.4l.6-3.4-2.5-2.4 3.4-.5L9 3Z" fill="#FDE68A" />
        </svg>
      );

    case 'tahun_baru':
    case 'nasional_lainnya':
    default:
      return (
        <svg viewBox="0 0 18 18" className="w-3.5 h-3.5 shrink-0" fill="none" aria-hidden="true">
          <path d="M9 2.5L10.6 7.4L15.5 9L10.6 10.6L9 15.5L7.4 10.6L2.5 9L7.4 7.4L9 2.5Z" fill="#FDE68A" />
        </svg>
      );
  }
}

function GeometricFirework({
  top,
  left,
  size,
  colorClass,
  delay,
}: {
  top: string;
  left: string;
  size: number;
  colorClass: string;
  delay: string;
}) {
  return (
    <svg
      viewBox="0 0 48 48"
      width={size}
      height={size}
      className={`absolute ${colorClass} login-season-firework`}
      style={{ top, left, animationDelay: delay }}
      fill="none"
    >
      <path
        d="M24 4v9M24 35v9M4 24h9M35 24h9M9.8 9.8l6.4 6.4M31.8 31.8l6.4 6.4M38.2 9.8l-6.4 6.4M16.2 31.8l-6.4 6.4"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <circle cx="24" cy="24" r="3" fill="currentColor" />
    </svg>
  );
}

export function LoginSeasonalPill({ theme }: { theme: LoginSeasonalTheme }) {
  return (
    <span
      className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/16 border border-white/25 text-[10px] sm:text-[11px] font-semibold text-white tracking-tight max-w-full"
      title={`${theme.title} — ${theme.subtitle}`}
      data-seasonal-theme={theme.id}
    >
      <SeasonalMiniIcon id={theme.id} />
      <span className="truncate">{theme.badgeLabel}</span>
    </span>
  );
}

/**
 * Ornamen vektor halus di dalam .portal-hero-banner + shimmer lembut pada hari puncak.
 */
export function LoginSeasonalBannerDecor({ theme }: { theme: LoginSeasonalTheme }) {
  return (
    <div
      className="pointer-events-none select-none absolute inset-0 overflow-hidden"
      aria-hidden="true"
    >
      {/* Kilau cahaya tipis melintasi banner saat hari puncak */}
      {theme.isPeakDay && (
        <div className="absolute inset-y-0 -left-1/3 w-1/3 bg-gradient-to-r from-transparent via-white/15 to-transparent -skew-x-12 login-season-shimmer" />
      )}

      {/* Islam: Ramadan, Idul Fitri, Idul Adha, Tahun Baru Islam, Maulid / Isra Mi'raj */}
      {(theme.id === 'ramadan' ||
        theme.id === 'idul_fitri' ||
        theme.id === 'idul_adha' ||
        theme.id === 'tahun_baru_islam' ||
        theme.id === 'maulid_isra') && (
        <svg viewBox="0 0 360 120" className="absolute right-0 top-0 h-28 w-72 opacity-60" fill="none">
          <g className="login-season-sway">
            <line x1="196" y1="0" x2="196" y2="20" stroke="#FDE68A" strokeWidth="1.2" strokeOpacity="0.75" />
            <path d="M190 20h12l3 8-3 10h-12l-3-10 3-8Z" fill="#FDE68A" fillOpacity="0.22" stroke="#FDE68A" strokeWidth="1.2" />
            <circle cx="196" cy="29" r="2.2" fill="#FEF3C7" className="login-season-twinkle" />
          </g>
          {theme.id === 'idul_fitri' ? (
            <g className="login-season-sway" style={{ animationDelay: '0.8s' }}>
              <line x1="252" y1="0" x2="252" y2="16" stroke="#A7F3D0" strokeWidth="1.2" strokeOpacity="0.8" />
              <path d="M252 16l11 11-11 11-11-11 11-11Z" fill="#34D399" fillOpacity="0.28" stroke="#FEF3C7" strokeWidth="1.2" />
              <path d="M246.5 21.5l11 11M257.5 21.5l-11 11" stroke="#FEF3C7" strokeWidth="0.9" strokeOpacity="0.7" />
            </g>
          ) : (
            <g className="login-season-sway" style={{ animationDelay: '0.9s' }}>
              <line x1="252" y1="0" x2="252" y2="14" stroke="#FDE68A" strokeWidth="1.1" strokeOpacity="0.65" />
              <path d="M247.5 14h9l2 6.5-2 7.5h-9l-2-7.5 2-6.5Z" fill="#FEF3C7" fillOpacity="0.2" stroke="#FDE68A" strokeWidth="1.1" />
            </g>
          )}
          <path
            d="M320 40a12 12 0 0 1-13-16.5 12 12 0 1 0 17 15.2c-1.3.7-2.6 1.1-4 1.3Z"
            fill="#FDE68A"
            fillOpacity="0.6"
            className="login-season-float"
          />
          <circle cx="290" cy="22" r="1.8" fill="#FEF3C7" className="login-season-twinkle" />
          <circle cx="338" cy="18" r="1.5" fill="#FFFFFF" className="login-season-twinkle" style={{ animationDelay: '0.7s' }} />
          <circle cx="224" cy="48" r="1.4" fill="#FDE68A" className="login-season-twinkle" style={{ animationDelay: '1.3s' }} />
        </svg>
      )}

      {/* Kristen / Katolik: Natal & Masa Adven */}
      {theme.id === 'natal' && (
        <svg viewBox="0 0 360 120" className="absolute right-0 top-0 h-28 w-72 opacity-65" fill="none">
          <g className="login-season-twinkle">
            <path d="M312 14v22M301 25h22M305 18l14 14M319 18l-14 14" stroke="#FEF3C7" strokeWidth="1.5" strokeLinecap="round" />
            <circle cx="312" cy="25" r="3" fill="#FDE68A" />
          </g>
          <g className="login-season-sway">
            <line x1="224" y1="0" x2="224" y2="20" stroke="#FEF3C7" strokeWidth="1.1" strokeOpacity="0.75" />
            <circle cx="224" cy="27" r="7" fill="#F59E0B" fillOpacity="0.28" stroke="#FDE68A" strokeWidth="1.2" />
          </g>
          <g className="login-season-sway" style={{ animationDelay: '1.1s' }}>
            <line x1="266" y1="0" x2="266" y2="14" stroke="#FEF3C7" strokeWidth="1.1" strokeOpacity="0.65" />
            <circle cx="266" cy="20" r="5.5" fill="#EF4444" fillOpacity="0.32" stroke="#FEF3C7" strokeWidth="1.1" />
          </g>
          <circle cx="286" cy="44" r="1.8" fill="#E0F2FE" fillOpacity="0.75" className="login-season-float" style={{ animationDelay: '1.1s' }} />
          <circle cx="196" cy="34" r="2" fill="#FFFFFF" fillOpacity="0.7" className="login-season-float" style={{ animationDelay: '0.5s' }} />
        </svg>
      )}

      {/* Kristen / Katolik: Paskah, Jumat Agung, Kenaikan */}
      {theme.id === 'paskah' && (
        <svg viewBox="0 0 360 120" className="absolute right-0 top-0 h-28 w-72 opacity-60" fill="none">
          <g className="login-season-ray-pulse">
            <circle cx="308" cy="30" r="22" fill="#FDE68A" fillOpacity="0.2" />
            <path d="M308 8v44M292 26h32" stroke="#FEF3C7" strokeWidth="2" strokeLinecap="round" strokeOpacity="0.8" />
          </g>
          <circle cx="246" cy="24" r="2" fill="#FEF3C7" className="login-season-twinkle" />
          <circle cx="272" cy="48" r="1.6" fill="#FFFFFF" className="login-season-twinkle" style={{ animationDelay: '0.9s' }} />
        </svg>
      )}

      {/* Hindu: Hari Suci Nyepi */}
      {theme.id === 'nyepi' && (
        <svg viewBox="0 0 360 120" className="absolute right-0 top-0 h-28 w-72 opacity-60" fill="none">
          <circle cx="306" cy="34" r="20" stroke="#FDE68A" strokeWidth="1.2" strokeDasharray="3 4" strokeOpacity="0.7" className="login-season-slow-spin" />
          <circle cx="306" cy="34" r="8" fill="#FEF3C7" fillOpacity="0.3" />
          <circle cx="236" cy="20" r="1.8" fill="#FFFFFF" className="login-season-twinkle" />
          <circle cx="264" cy="38" r="1.5" fill="#FDE68A" className="login-season-twinkle" style={{ animationDelay: '0.8s' }} />
          <circle cx="336" cy="22" r="1.6" fill="#BAE6FD" className="login-season-twinkle" style={{ animationDelay: '1.4s' }} />
        </svg>
      )}

      {/* Buddha: Hari Raya Waisak */}
      {theme.id === 'waisak' && (
        <svg viewBox="0 0 360 120" className="absolute right-0 top-0 h-28 w-72 opacity-65" fill="none">
          <circle cx="320" cy="28" r="13" fill="#FEF3C7" fillOpacity="0.32" />
          <g className="login-season-rise">
            <rect x="218" y="34" width="14" height="18" rx="5" fill="#F59E0B" fillOpacity="0.38" stroke="#FDE68A" strokeWidth="1.2" />
            <circle cx="225" cy="46" r="2.2" fill="#FEF3C7" />
          </g>
          <g className="login-season-rise" style={{ animationDelay: '1.2s' }}>
            <rect x="266" y="20" width="12" height="15" rx="4" fill="#F59E0B" fillOpacity="0.32" stroke="#FEF3C7" strokeWidth="1.1" />
            <circle cx="272" cy="30" r="1.8" fill="#FEF3C7" />
          </g>
          <g className="login-season-rise" style={{ animationDelay: '2.1s' }}>
            <rect x="292" y="42" width="10" height="13" rx="3.5" fill="#F59E0B" fillOpacity="0.28" stroke="#FDE68A" strokeWidth="1" />
          </g>
        </svg>
      )}

      {/* Konghucu: Tahun Baru Imlek & Cap Go Meh */}
      {theme.id === 'imlek' && (
        <svg viewBox="0 0 360 120" className="absolute right-0 top-0 h-28 w-72 opacity-70" fill="none">
          <g className="login-season-sway">
            <line x1="224" y1="0" x2="224" y2="14" stroke="#FDE68A" strokeWidth="1.2" />
            <ellipse cx="224" cy="25" rx="11" ry="9.5" fill="#DC2626" fillOpacity="0.48" stroke="#FDE68A" strokeWidth="1.3" />
            <line x1="224" y1="34.5" x2="224" y2="46" stroke="#FDE68A" strokeWidth="1.3" strokeLinecap="round" />
          </g>
          <g className="login-season-sway" style={{ animationDelay: '0.85s' }}>
            <line x1="304" y1="0" x2="304" y2="18" stroke="#FDE68A" strokeWidth="1.2" />
            <ellipse cx="304" cy="30" rx="13" ry="11" fill="#DC2626" fillOpacity="0.42" stroke="#FDE68A" strokeWidth="1.3" />
            <line x1="304" y1="41" x2="304" y2="54" stroke="#FDE68A" strokeWidth="1.3" strokeLinecap="round" />
          </g>
          <circle cx="264" cy="24" r="2.2" fill="#FDE68A" className="login-season-twinkle" />
          <circle cx="278" cy="44" r="1.6" fill="#FEF3C7" className="login-season-twinkle" style={{ animationDelay: '0.7s' }} />
        </svg>
      )}

      {/* Nasional: Bulan Kemerdekaan & HUT RI */}
      {theme.id === 'kemerdekaan' && (
        <svg viewBox="0 0 360 120" className="absolute right-0 top-0 h-28 w-72 opacity-65" fill="none">
          <g className="login-season-ribbon">
            <path d="M192 16C234 4 284 28 356 10v11C284 39 234 15 192 27V16Z" fill="#EF4444" fillOpacity="0.58" />
            <path d="M192 27C234 15 284 39 356 21v11C284 50 234 26 192 38V27Z" fill="#FFFFFF" fillOpacity="0.52" />
          </g>
          <path d="M314 48l1.6 3.4 3.7.5-2.7 2.6.6 3.7-3.2-1.7-3.2 1.7.6-3.7-2.7-2.6 3.7-.5 1.6-3.4Z" fill="#FDE68A" className="login-season-twinkle" />
        </svg>
      )}

      {/* Tahun Baru Masehi, Pendidikan Nasional, & Nasional Lainnya */}
      {(theme.id === 'tahun_baru' || theme.id === 'pendidikan_nasional' || theme.id === 'nasional_lainnya') && (
        <svg viewBox="0 0 360 120" className="absolute right-0 top-0 h-28 w-72 opacity-60" fill="none">
          <g className="login-season-twinkle">
            <path d="M306 16l2.4 5.2 5.6.8-4 4 .9 5.6-4.9-2.6-4.9 2.6.9-5.6-4-4 5.6-.8 2.4-5.2Z" fill="#FDE68A" fillOpacity="0.75" />
          </g>
          <circle cx="242" cy="24" r="2.2" fill="#FEF3C7" className="login-season-twinkle" style={{ animationDelay: '0.6s' }} />
          <circle cx="272" cy="44" r="1.8" fill="#FFFFFF" className="login-season-twinkle" style={{ animationDelay: '1.1s' }} />
          <circle cx="334" cy="36" r="1.6" fill="#FDE68A" className="login-season-twinkle" style={{ animationDelay: '1.5s' }} />
        </svg>
      )}
    </div>
  );
}

/**
 * Lapisan partikel ambient berlapis 2-kedalaman di latar belakang #login-screen.
 * 100% GPU-only (transform & opacity), 0 Supabase egress, pointer-events-none, opacity terukur.
 */
export function LoginSeasonalBackdrop({
  theme,
  variant = 'login',
}: {
  theme: LoginSeasonalTheme | null;
  variant?: 'login' | 'global';
}) {
  if (!theme) return null;

  const isPeak = theme.isPeakDay;
  const isGlobal = variant === 'global';

  return (
    <div
      className={
        isGlobal
          ? 'pointer-events-none select-none fixed inset-0 z-[25] overflow-hidden print:hidden no-print opacity-80'
          : 'pointer-events-none select-none absolute inset-0 z-0 overflow-hidden print:hidden no-print'
      }
      aria-hidden="true"
      data-login-seasonal-backdrop={theme.id}
      data-global-seasonal-atmosphere={isGlobal ? 'true' : undefined}
    >
      {/* 1. Natal & Masa Adven (Desember): salju berlapis 2-kedalaman bergoyang + ornamen sudut + bintang Natal */}
      {theme.id === 'natal' && (
        <div className={`absolute inset-0 ${isPeak ? 'opacity-65 dark:opacity-55' : 'opacity-45 dark:opacity-38'}`}>
          {/* Ornamen gantung sudut kiri & kanan */}
          <svg
            viewBox="0 0 48 76"
            className="hidden sm:block absolute top-14 left-5 w-10 text-amber-500/75 dark:text-amber-300/70 login-season-sway"
            fill="none"
          >
            <line x1="24" y1="0" x2="24" y2="26" stroke="currentColor" strokeWidth="1.4" />
            <circle cx="24" cy="40" r="12" fill="currentColor" fillOpacity="0.16" stroke="currentColor" strokeWidth="1.5" />
            <path d="M18 40h12M24 34v12" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
          </svg>
          <svg
            viewBox="0 0 48 76"
            className="hidden sm:block absolute top-14 right-5 w-10 text-emerald-600/70 dark:text-emerald-300/65 login-season-sway"
            style={{ animationDelay: '1.2s' }}
            fill="none"
          >
            <line x1="24" y1="0" x2="24" y2="20" stroke="#D97706" strokeWidth="1.4" />
            <path d="M24 20L36 42H12L24 20Z" fill="currentColor" fillOpacity="0.18" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
            <circle cx="24" cy="18" r="2.2" fill="#F59E0B" className="login-season-twinkle" />
          </svg>

          {/* 14 keping salju 2-kedalaman jatuh sambil bergoyang */}
          {[
            { left: '4%', delay: '0s', dur: '10.5s', size: 14, crystal: true },
            { left: '12%', delay: '3.2s', dur: '13.5s', size: 8, crystal: false },
            { left: '19%', delay: '1.4s', dur: '11.8s', size: 12, crystal: true },
            { left: '27%', delay: '5.1s', dur: '14.2s', size: 7, crystal: false },
            { left: '35%', delay: '2.6s', dur: '12.4s', size: 13, crystal: true },
            { left: '44%', delay: '6.4s', dur: '15s', size: 7, crystal: false },
            { left: '53%', delay: '0.9s', dur: '11.2s', size: 11, crystal: true },
            { left: '61%', delay: '4.3s', dur: '13.8s', size: 8, crystal: false },
            { left: '69%', delay: '2.1s', dur: '12s', size: 14, crystal: true },
            { left: '77%', delay: '5.8s', dur: '14.5s', size: 7, crystal: false },
            { left: '84%', delay: '1.7s', dur: '11.5s', size: 12, crystal: true },
            { left: '91%', delay: '3.9s', dur: '13s', size: 9, crystal: false },
            { left: '96%', delay: '0.5s', dur: '12.8s', size: 11, crystal: true },
            { left: '48%', delay: '7.2s', dur: '14s', size: 9, crystal: false },
          ].map((flake, idx) => (
            <svg
              key={idx}
              viewBox="0 0 20 20"
              width={flake.size}
              height={flake.size}
              className="absolute -top-5 text-sky-400/80 dark:text-sky-200/75 login-season-fall-sway"
              style={{ left: flake.left, animationDelay: flake.delay, animationDuration: flake.dur }}
              fill="none"
            >
              {flake.crystal ? (
                <path
                  d="M10 2v16M2 10h16M4.5 4.5l11 11M15.5 4.5l-11 11"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
              ) : (
                <circle cx="10" cy="10" r="4" fill="currentColor" fillOpacity="0.75" />
              )}
            </svg>
          ))}

          {/* Bintang Natal berkilau di sudut */}
          <svg viewBox="0 0 28 28" className="absolute bottom-10 left-8 w-6 text-amber-500/75 dark:text-amber-300/70 login-season-twinkle" fill="none">
            <path d="M14 2v24M2 14h24M6 6l16 16M22 6L6 22" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
          <svg viewBox="0 0 28 28" className="absolute bottom-14 right-10 w-5 text-amber-500/70 dark:text-amber-300/65 login-season-twinkle" style={{ animationDelay: '1.1s' }} fill="none">
            <path d="M14 2v24M2 14h24M6 6l16 16M22 6L6 22" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
        </div>
      )}

      {/* 2. Islam — Ramadan, Idul Fitri, Idul Adha, Muharram, Maulid / Isra Mi'raj */}
      {(theme.id === 'ramadan' ||
        theme.id === 'idul_fitri' ||
        theme.id === 'idul_adha' ||
        theme.id === 'tahun_baru_islam' ||
        theme.id === 'maulid_isra') && (
        <div className={`absolute inset-0 ${isPeak ? 'opacity-55 dark:opacity-50' : 'opacity-40 dark:opacity-40'}`}>
          {/* Lentera / Ketupat gantung kiri & kanan */}
          <svg
            viewBox="0 0 48 80"
            className="hidden sm:block absolute top-14 left-5 w-10 text-amber-500/80 dark:text-amber-300/75 login-season-sway"
            fill="none"
          >
            <line x1="24" y1="0" x2="24" y2="20" stroke="currentColor" strokeWidth="1.4" />
            {theme.id === 'idul_fitri' ? (
              <>
                <path d="M24 20L38 34L24 48L10 34L24 20Z" fill="#10B981" fillOpacity="0.22" stroke="currentColor" strokeWidth="1.5" />
                <path d="M17 27l14 14M31 27L17 41" stroke="currentColor" strokeWidth="1.1" />
              </>
            ) : (
              <>
                <path d="M16 20h16l4 12-4 14H16l-4-14 4-12Z" fill="currentColor" fillOpacity="0.18" stroke="currentColor" strokeWidth="1.5" />
                <circle cx="24" cy="33" r="3" fill="#FDE68A" className="login-season-twinkle" />
              </>
            )}
          </svg>
          <svg
            viewBox="0 0 48 80"
            className="hidden sm:block absolute top-14 right-5 w-10 text-emerald-600/75 dark:text-amber-300/75 login-season-sway"
            style={{ animationDelay: '1.1s' }}
            fill="none"
          >
            <line x1="24" y1="0" x2="24" y2="24" stroke="currentColor" strokeWidth="1.4" />
            <path d="M16 24h16l4 12-4 14H16l-4-14 4-12Z" fill="currentColor" fillOpacity="0.16" stroke="currentColor" strokeWidth="1.5" />
            <circle cx="24" cy="37" r="3" fill="#FDE68A" className="login-season-twinkle" />
          </svg>

          {/* Motif geometris bintang 8-sisi (Rub el Hizb) berputar sangat pelan di sudut bawah */}
          <svg
            viewBox="0 0 64 64"
            className="hidden md:block absolute -bottom-6 -left-6 w-28 h-28 text-emerald-600/18 dark:text-amber-300/16 login-season-slow-spin"
            fill="none"
          >
            <rect x="14" y="14" width="36" height="36" stroke="currentColor" strokeWidth="1.5" />
            <rect x="14" y="14" width="36" height="36" transform="rotate(45 32 32)" stroke="currentColor" strokeWidth="1.5" />
            <circle cx="32" cy="32" r="8" stroke="currentColor" strokeWidth="1.2" />
          </svg>

          {/* Kembang api emas-zamrud halus saat puncak Idul Fitri */}
          {theme.id === 'idul_fitri' && isPeak && (
            <>
              <GeometricFirework top="16%" left="14%" size={42} colorClass="text-amber-500/70 dark:text-amber-300/65" delay="0s" />
              <GeometricFirework top="20%" left="82%" size={38} colorClass="text-emerald-500/70 dark:text-emerald-300/65" delay="1.4s" />
              <GeometricFirework top="74%" left="86%" size={34} colorClass="text-amber-500/65 dark:text-amber-300/60" delay="2.6s" />
            </>
          )}

          {/* Bintang berkilau & partikel cahaya naik lembut */}
          {[
            { top: '16%', left: '8%', delay: '0s', size: 13 },
            { top: '26%', left: '91%', delay: '0.8s', size: 14 },
            { top: '76%', left: '7%', delay: '1.4s', size: 11 },
            { top: '82%', left: '92%', delay: '0.4s', size: 13 },
            { top: '14%', left: '48%', delay: '1.9s', size: 10 },
            { top: '52%', left: '4%', delay: '2.3s', size: 9 },
            { top: '48%', left: '95%', delay: '1.2s', size: 10 },
          ].map((star, idx) => (
            <svg
              key={idx}
              viewBox="0 0 20 20"
              width={star.size}
              height={star.size}
              className="absolute text-amber-500/75 dark:text-amber-300/80 login-season-twinkle"
              style={{ top: star.top, left: star.left, animationDelay: star.delay }}
              fill="none"
            >
              <path d="M10 2L11.8 8.2L18 10L11.8 11.8L10 18L8.2 11.8L2 10L8.2 8.2L10 2Z" fill="currentColor" />
            </svg>
          ))}

          {/* Partikel cahaya emas melayang naik */}
          {[
            { left: '16%', delay: '0s', dur: '14s' },
            { left: '38%', delay: '3.5s', dur: '16s' },
            { left: '68%', delay: '1.8s', dur: '15s' },
            { left: '86%', delay: '4.8s', dur: '13.5s' },
          ].map((orb, idx) => (
            <span
              key={idx}
              className="absolute -bottom-3 w-2 h-2 rounded-full bg-amber-400/60 dark:bg-amber-300/55 login-season-rise-bg"
              style={{ left: orb.left, animationDelay: orb.delay, animationDuration: orb.dur }}
            />
          ))}
        </div>
      )}

      {/* 3. Buddha — Hari Raya Waisak: 10 lampion terbang Borobudur 2-ukuran + bunga teratai sudut */}
      {theme.id === 'waisak' && (
        <div className={`absolute inset-0 ${isPeak ? 'opacity-60 dark:opacity-50' : 'opacity-42 dark:opacity-36'}`}>
          {/* Siluet bunga teratai (lotus) lembut di sudut kanan bawah */}
          <svg
            viewBox="0 0 80 48"
            className="hidden md:block absolute bottom-4 right-6 w-24 text-amber-500/35 dark:text-amber-300/30 login-season-float"
            fill="none"
          >
            <path d="M40 8c7 9 8 19 0 28-8-9-7-19 0-28Z" fill="currentColor" />
            <path d="M22 18c8 2 14 8 18 18-9 0-16-6-18-18ZM58 18c-8 2-14 8-18 18 9 0 16-6 18-18Z" fill="currentColor" fillOpacity="0.75" />
            <path d="M10 30c9-1 18 2 30 6-11 4-22 3-30-6ZM70 30c-9-1-18 2-30 6 11 4 22 3 30-6Z" fill="currentColor" fillOpacity="0.5" />
          </svg>

          {[
            { left: '6%', delay: '0s', dur: '13s', w: 18 },
            { left: '16%', delay: '4.2s', dur: '16s', w: 13 },
            { left: '27%', delay: '1.8s', dur: '14.5s', w: 16 },
            { left: '39%', delay: '6.1s', dur: '17s', w: 12 },
            { left: '52%', delay: '2.9s', dur: '15s', w: 15 },
            { left: '64%', delay: '0.8s', dur: '13.8s', w: 17 },
            { left: '75%', delay: '5.1s', dur: '16.5s', w: 13 },
            { left: '85%', delay: '2.2s', dur: '14s', w: 18 },
            { left: '93%', delay: '7.4s', dur: '15.5s', w: 12 },
            { left: '46%', delay: '9.2s', dur: '16s', w: 14 },
          ].map((lantern, idx) => (
            <svg
              key={idx}
              viewBox="0 0 20 26"
              width={lantern.w}
              height={Math.round(lantern.w * 1.3)}
              className="absolute -bottom-8 text-amber-500/75 dark:text-amber-300/70 login-season-rise-bg"
              style={{ left: lantern.left, animationDelay: lantern.delay, animationDuration: lantern.dur }}
              fill="none"
            >
              <rect x="3" y="2" width="14" height="19" rx="5" fill="currentColor" fillOpacity="0.24" stroke="currentColor" strokeWidth="1.4" />
              <circle cx="10" cy="17" r="2.3" fill="#FDE68A" />
            </svg>
          ))}
        </div>
      )}

      {/* 4. Konghucu — Tahun Baru Imlek & Cap Go Meh: lampion bertingkat + 10 kelopak meihua jatuh bergoyang + kembang api */}
      {theme.id === 'imlek' && (
        <div className={`absolute inset-0 ${isPeak ? 'opacity-60 dark:opacity-50' : 'opacity-42 dark:opacity-36'}`}>
          <svg
            viewBox="0 0 44 68"
            className="absolute top-14 left-3 sm:left-7 w-9 sm:w-11 text-red-500/85 dark:text-red-400/80 login-season-sway"
            fill="none"
          >
            <line x1="22" y1="0" x2="22" y2="14" stroke="#D97706" strokeWidth="1.5" />
            <ellipse cx="22" cy="28" rx="14" ry="12" fill="currentColor" fillOpacity="0.22" stroke="currentColor" strokeWidth="1.6" />
            <line x1="22" y1="40" x2="22" y2="58" stroke="#D97706" strokeWidth="1.6" strokeLinecap="round" />
          </svg>
          <svg
            viewBox="0 0 44 68"
            className="hidden sm:block absolute top-14 left-18 w-8 text-amber-500/80 dark:text-amber-300/75 login-season-sway"
            style={{ animationDelay: '0.6s' }}
            fill="none"
          >
            <line x1="22" y1="0" x2="22" y2="20" stroke="#DC2626" strokeWidth="1.4" />
            <ellipse cx="22" cy="32" rx="11" ry="9.5" fill="#DC2626" fillOpacity="0.18" stroke="currentColor" strokeWidth="1.5" />
            <line x1="22" y1="41.5" x2="22" y2="54" stroke="#DC2626" strokeWidth="1.4" strokeLinecap="round" />
          </svg>
          <svg
            viewBox="0 0 44 68"
            className="absolute top-14 right-3 sm:right-7 w-9 sm:w-11 text-red-500/85 dark:text-red-400/80 login-season-sway"
            style={{ animationDelay: '1.1s' }}
            fill="none"
          >
            <line x1="22" y1="0" x2="22" y2="14" stroke="#D97706" strokeWidth="1.5" />
            <ellipse cx="22" cy="28" rx="14" ry="12" fill="currentColor" fillOpacity="0.22" stroke="currentColor" strokeWidth="1.6" />
            <line x1="22" y1="40" x2="22" y2="58" stroke="#D97706" strokeWidth="1.6" strokeLinecap="round" />
          </svg>

          {/* 10 kelopak bunga meihua jatuh bergoyang */}
          {[
            { left: '8%', delay: '0s', dur: '11s', size: 11 },
            { left: '18%', delay: '2.5s', dur: '13s', size: 9 },
            { left: '29%', delay: '4.8s', dur: '12s', size: 12 },
            { left: '41%', delay: '1.2s', dur: '14s', size: 10 },
            { left: '54%', delay: '3.6s', dur: '11.5s', size: 11 },
            { left: '66%', delay: '5.4s', dur: '13.5s', size: 9 },
            { left: '78%', delay: '0.8s', dur: '12.5s', size: 12 },
            { left: '88%', delay: '2.9s', dur: '11.8s', size: 10 },
            { left: '94%', delay: '4.1s', dur: '13.2s', size: 9 },
            { left: '47%', delay: '6.2s', dur: '12.8s', size: 10 },
          ].map((petal, idx) => (
            <svg
              key={idx}
              viewBox="0 0 18 18"
              width={petal.size}
              height={petal.size}
              className="absolute -top-4 text-rose-400/80 dark:text-amber-300/75 login-season-fall-sway"
              style={{ left: petal.left, animationDelay: petal.delay, animationDuration: petal.dur }}
              fill="none"
            >
              <path d="M9 2c3 2.5 5 6 0 12-5-6-3-9.5 0-12Z" fill="currentColor" fillOpacity="0.75" />
            </svg>
          ))}

          {isPeak && (
            <>
              <GeometricFirework top="18%" left="15%" size={42} colorClass="text-amber-500/75 dark:text-amber-300/70" delay="0.3s" />
              <GeometricFirework top="22%" left="82%" size={38} colorClass="text-red-500/70 dark:text-red-400/65" delay="1.6s" />
            </>
          )}
        </div>
      )}

      {/* 5. Nasional — Bulan Kemerdekaan & HUT RI (Agustus): pita Merah Putih + confetti bergoyang + kembang api puncak */}
      {theme.id === 'kemerdekaan' && (
        <div className={`absolute inset-0 ${isPeak ? 'opacity-60 dark:opacity-50' : 'opacity-40 dark:opacity-35'}`}>
          <div className="absolute -top-12 -right-12 w-72 h-72 rounded-full bg-red-500/10 blur-3xl" />
          <div className="absolute -bottom-16 -left-12 w-72 h-72 rounded-full bg-amber-400/10 blur-3xl" />

          {/* Pita Merah Putih melambai sudut kiri & kanan */}
          <svg viewBox="0 0 120 44" className="hidden sm:block absolute top-16 left-4 w-24 opacity-55 login-season-ribbon" fill="none">
            <path d="M4 12C34 2 74 22 114 8v10C74 32 34 12 4 22V12Z" fill="#EF4444" />
            <path d="M4 22C34 12 74 32 114 18v10C74 42 34 22 4 32V22Z" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="0.6" />
          </svg>

          {[
            { left: '8%', delay: '0s', dur: '11s', color: 'text-red-500/75', star: true },
            { left: '19%', delay: '2.8s', dur: '13.5s', color: 'text-amber-500/75', star: false },
            { left: '32%', delay: '1.2s', dur: '12.2s', color: 'text-red-500/70', star: false },
            { left: '46%', delay: '4.4s', dur: '14s', color: 'text-amber-500/75', star: true },
            { left: '61%', delay: '0.6s', dur: '11.6s', color: 'text-red-500/75', star: false },
            { left: '74%', delay: '3.1s', dur: '13s', color: 'text-amber-500/70', star: true },
            { left: '86%', delay: '1.9s', dur: '12.5s', color: 'text-red-500/75', star: false },
            { left: '93%', delay: '5s', dur: '13.8s', color: 'text-amber-500/75', star: true },
          ].map((item, idx) => (
            <svg
              key={idx}
              viewBox="0 0 18 18"
              width={item.star ? 12 : 9}
              height={item.star ? 12 : 9}
              className={`absolute -top-4 ${item.color} login-season-fall-sway`}
              style={{ left: item.left, animationDelay: item.delay, animationDuration: item.dur }}
              fill="none"
            >
              {item.star ? (
                <path d="M9 2L10.7 7.3L16 9L10.7 10.7L9 16L7.3 10.7L2 9L7.3 7.3L9 2Z" fill="currentColor" />
              ) : (
                <rect x="4" y="5" width="10" height="6" rx="1.5" fill="currentColor" />
              )}
            </svg>
          ))}

          {isPeak && (
            <>
              <GeometricFirework top="18%" left="12%" size={44} colorClass="text-red-500/70 dark:text-red-400/65" delay="0s" />
              <GeometricFirework top="16%" left="84%" size={40} colorClass="text-amber-500/75 dark:text-amber-300/70" delay="1.2s" />
              <GeometricFirework top="76%" left="88%" size={34} colorClass="text-red-500/65 dark:text-amber-300/60" delay="2.4s" />
            </>
          )}
        </div>
      )}

      {/* 6. Tahun Baru Masehi: 4 kembang api geometris bergantian + confetti ringan */}
      {theme.id === 'tahun_baru' && (
        <div className={`absolute inset-0 ${isPeak ? 'opacity-65 dark:opacity-55' : 'opacity-45 dark:opacity-40'}`}>
          <GeometricFirework top="14%" left="10%" size={46} colorClass="text-amber-500/75 dark:text-amber-300/75" delay="0s" />
          <GeometricFirework top="18%" left="84%" size={42} colorClass="text-sky-500/75 dark:text-sky-300/75" delay="0.9s" />
          <GeometricFirework top="74%" left="8%" size={38} colorClass="text-emerald-500/70 dark:text-emerald-300/70" delay="1.8s" />
          <GeometricFirework top="78%" left="86%" size={40} colorClass="text-amber-500/75 dark:text-amber-300/70" delay="2.7s" />
          {[
            { left: '14%', delay: '0s', dur: '11s', color: 'text-amber-500/75' },
            { left: '34%', delay: '2.2s', dur: '13s', color: 'text-sky-500/70' },
            { left: '56%', delay: '1.1s', dur: '12s', color: 'text-emerald-500/70' },
            { left: '76%', delay: '3.4s', dur: '13.5s', color: 'text-amber-500/75' },
            { left: '91%', delay: '1.7s', dur: '11.5s', color: 'text-sky-500/70' },
          ].map((c, idx) => (
            <svg
              key={idx}
              viewBox="0 0 16 16"
              width={10}
              height={10}
              className={`absolute -top-4 ${c.color} login-season-fall-sway`}
              style={{ left: c.left, animationDelay: c.delay, animationDuration: c.dur }}
              fill="none"
            >
              <rect x="3" y="4" width="10" height="6" rx="1.5" fill="currentColor" />
            </svg>
          ))}
        </div>
      )}

      {/* 7. Hindu — Hari Suci Nyepi: gugusan 12 bintang langit malam tenang + cincin harmoni berputar pelan */}
      {theme.id === 'nyepi' && (
        <div className={`absolute inset-0 ${isPeak ? 'opacity-60 dark:opacity-55' : 'opacity-42 dark:opacity-40'}`}>
          <svg
            viewBox="0 0 80 80"
            className="hidden md:block absolute -bottom-8 -right-8 w-32 h-32 text-amber-500/20 dark:text-amber-300/18 login-season-slow-spin"
            fill="none"
          >
            <circle cx="40" cy="40" r="30" stroke="currentColor" strokeWidth="1.4" strokeDasharray="4 5" />
            <circle cx="40" cy="40" r="18" stroke="currentColor" strokeWidth="1.2" />
          </svg>
          {[
            { top: '14%', left: '7%', delay: '0s', size: 11 },
            { top: '20%', left: '24%', delay: '1.1s', size: 8 },
            { top: '16%', left: '74%', delay: '2.2s', size: 9 },
            { top: '24%', left: '91%', delay: '0.6s', size: 12 },
            { top: '42%', left: '5%', delay: '1.8s', size: 9 },
            { top: '48%', left: '94%', delay: '2.7s', size: 10 },
            { top: '72%', left: '9%', delay: '0.9s', size: 11 },
            { top: '82%', left: '22%', delay: '2.1s', size: 8 },
            { top: '78%', left: '84%', delay: '1.4s', size: 10 },
            { top: '86%', left: '92%', delay: '0.3s', size: 12 },
          ].map((star, idx) => (
            <svg
              key={idx}
              viewBox="0 0 20 20"
              width={star.size}
              height={star.size}
              className="absolute text-amber-500/70 dark:text-amber-200/75 login-season-twinkle"
              style={{ top: star.top, left: star.left, animationDelay: star.delay }}
              fill="none"
            >
              <path d="M10 2L11.5 8.5L18 10L11.5 11.5L10 18L8.5 11.5L2 10L8.5 8.5L10 2Z" fill="currentColor" />
            </svg>
          ))}
        </div>
      )}

      {/* 8. Paskah, Pendidikan Nasional, & Nasional Lainnya: sinar fajar lembut + motif Nusantara berputar pelan + bintang/kelopak */}
      {(theme.id === 'paskah' || theme.id === 'pendidikan_nasional' || theme.id === 'nasional_lainnya') && (
        <div className={`absolute inset-0 ${isPeak ? 'opacity-55 dark:opacity-48' : 'opacity-38 dark:opacity-35'}`}>
          {/* Sinar fajar lembut di sudut kiri atas */}
          <div className="absolute -top-20 -left-20 w-80 h-80 rounded-full bg-amber-300/18 dark:bg-amber-300/10 blur-3xl login-season-ray-pulse" />

          {/* Motif geometris kawung/bintang Nusantara berputar sangat pelan */}
          <svg
            viewBox="0 0 64 64"
            className="hidden md:block absolute -bottom-6 -right-6 w-28 h-28 text-blue-600/15 dark:text-amber-300/16 login-season-slow-spin"
            fill="none"
          >
            <circle cx="32" cy="18" r="10" stroke="currentColor" strokeWidth="1.4" />
            <circle cx="32" cy="46" r="10" stroke="currentColor" strokeWidth="1.4" />
            <circle cx="18" cy="32" r="10" stroke="currentColor" strokeWidth="1.4" />
            <circle cx="46" cy="32" r="10" stroke="currentColor" strokeWidth="1.4" />
          </svg>

          {[
            { top: '16%', left: '8%', delay: '0.2s', size: 12 },
            { top: '22%', left: '89%', delay: '1.1s', size: 14 },
            { top: '76%', left: '8%', delay: '1.8s', size: 11 },
            { top: '80%', left: '90%', delay: '0.6s', size: 12 },
            { top: '50%', left: '4%', delay: '2.4s', size: 9 },
            { top: '46%', left: '95%', delay: '1.5s', size: 10 },
          ].map((spark, idx) => (
            <svg
              key={idx}
              viewBox="0 0 20 20"
              width={spark.size}
              height={spark.size}
              className="absolute text-amber-500/70 dark:text-amber-300/75 login-season-twinkle"
              style={{ top: spark.top, left: spark.left, animationDelay: spark.delay }}
              fill="none"
            >
              <path d="M10 2L11.6 8.4L18 10L11.6 11.6L10 18L8.4 11.6L2 10L8.4 8.4L10 2Z" fill="currentColor" />
            </svg>
          ))}

          {[
            { left: '15%', delay: '0s', dur: '14s' },
            { left: '48%', delay: '3.2s', dur: '15.5s' },
            { left: '82%', delay: '1.6s', dur: '13.5s' },
          ].map((orb, idx) => (
            <span
              key={idx}
              className="absolute -bottom-3 w-2 h-2 rounded-full bg-amber-400/55 dark:bg-amber-300/50 login-season-rise-bg"
              style={{ left: orb.left, animationDelay: orb.delay, animationDuration: orb.dur }}
            />
          ))}
        </div>
      )}
    </div>
  );
}
