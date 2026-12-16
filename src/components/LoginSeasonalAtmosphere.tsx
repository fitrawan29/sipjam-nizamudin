'use client';

import React from 'react';
import type { LoginSeasonalEffectId, LoginSeasonalTheme } from '@/lib/loginSeasonalTheme';

/**
 * Pure Presentational Login Seasonal Atmosphere (Indonesian Holidays & Related Months)
 * (0 DB Queries, 0 Network Calls, 0 Console Logs, 0 External Assets, GPU-Only CSS Keyframes)
 *
 * Merender:
 * 1. LoginSeasonalBackdrop    — partikel & ornamen ambient halus di latar #login-screen
 * 2. LoginSeasonalBannerDecor — aksen vektor halus di pojok .portal-hero-banner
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
 * Ornamen vektor halus di dalam .portal-hero-banner (tidak menutupi teks atau LoginSignatureScene).
 */
export function LoginSeasonalBannerDecor({ theme }: { theme: LoginSeasonalTheme }) {
  return (
    <div
      className="pointer-events-none select-none absolute inset-0 overflow-hidden"
      aria-hidden="true"
    >
      {/* Islam: Ramadan, Idul Fitri, Idul Adha, Tahun Baru Islam, Maulid / Isra Mi'raj */}
      {(theme.id === 'ramadan' ||
        theme.id === 'idul_fitri' ||
        theme.id === 'idul_adha' ||
        theme.id === 'tahun_baru_islam' ||
        theme.id === 'maulid_isra') && (
        <svg viewBox="0 0 360 120" className="absolute right-0 top-0 h-28 w-72 opacity-55" fill="none">
          {/* Lentera gantung kiri */}
          <g className="login-season-sway">
            <line x1="210" y1="0" x2="210" y2="20" stroke="#FDE68A" strokeWidth="1.2" strokeOpacity="0.7" />
            <path d="M204 20h12l3 8-3 10h-12l-3-10 3-8Z" fill="#FDE68A" fillOpacity="0.22" stroke="#FDE68A" strokeWidth="1.2" />
            <circle cx="210" cy="29" r="2.2" fill="#FEF3C7" className="login-season-twinkle" />
          </g>
          {/* Ketupat (khusus Idul Fitri) atau Lentera kedua */}
          {theme.id === 'idul_fitri' ? (
            <g className="login-season-sway" style={{ animationDelay: '0.8s' }}>
              <line x1="262" y1="0" x2="262" y2="16" stroke="#A7F3D0" strokeWidth="1.2" strokeOpacity="0.75" />
              <path d="M262 16l11 11-11 11-11-11 11-11Z" fill="#34D399" fillOpacity="0.25" stroke="#FEF3C7" strokeWidth="1.2" />
              <path d="M256.5 21.5l11 11M267.5 21.5l-11 11" stroke="#FEF3C7" strokeWidth="0.9" strokeOpacity="0.65" />
            </g>
          ) : (
            <g className="login-season-sway" style={{ animationDelay: '0.9s' }}>
              <line x1="262" y1="0" x2="262" y2="14" stroke="#FDE68A" strokeWidth="1.1" strokeOpacity="0.6" />
              <path d="M257.5 14h9l2 6.5-2 7.5h-9l-2-7.5 2-6.5Z" fill="#FEF3C7" fillOpacity="0.18" stroke="#FDE68A" strokeWidth="1.1" />
            </g>
          )}
          {/* Bulan sabit & bintang kilau */}
          <path
            d="M320 40a12 12 0 0 1-13-16.5 12 12 0 1 0 17 15.2c-1.3.7-2.6 1.1-4 1.3Z"
            fill="#FDE68A"
            fillOpacity="0.55"
            className="login-season-float"
          />
          <circle cx="292" cy="22" r="1.8" fill="#FEF3C7" className="login-season-twinkle" />
          <circle cx="338" cy="18" r="1.5" fill="#FFFFFF" className="login-season-twinkle" style={{ animationDelay: '0.7s' }} />
        </svg>
      )}

      {/* Kristen / Katolik: Natal & Masa Adven */}
      {theme.id === 'natal' && (
        <svg viewBox="0 0 360 120" className="absolute right-0 top-0 h-28 w-72 opacity-60" fill="none">
          {/* Bintang Natal */}
          <g className="login-season-twinkle">
            <path d="M312 14v22M301 25h22M305 18l14 14M319 18l-14 14" stroke="#FEF3C7" strokeWidth="1.5" strokeLinecap="round" />
            <circle cx="312" cy="25" r="3" fill="#FDE68A" />
          </g>
          {/* Ornamen gantung lembut */}
          <g className="login-season-sway">
            <line x1="234" y1="0" x2="234" y2="20" stroke="#FEF3C7" strokeWidth="1.1" strokeOpacity="0.7" />
            <circle cx="234" cy="27" r="7" fill="#F59E0B" fillOpacity="0.25" stroke="#FDE68A" strokeWidth="1.2" />
          </g>
          {/* Keping salju halus */}
          <circle cx="268" cy="18" r="2.2" fill="#FFFFFF" fillOpacity="0.75" className="login-season-float" />
          <circle cx="286" cy="44" r="1.6" fill="#E0F2FE" fillOpacity="0.7" className="login-season-float" style={{ animationDelay: '1.1s' }} />
          <circle cx="204" cy="34" r="1.8" fill="#FFFFFF" fillOpacity="0.65" className="login-season-float" style={{ animationDelay: '0.5s' }} />
        </svg>
      )}

      {/* Kristen / Katolik: Paskah, Jumat Agung, Kenaikan */}
      {theme.id === 'paskah' && (
        <svg viewBox="0 0 360 120" className="absolute right-0 top-0 h-28 w-72 opacity-55" fill="none">
          <g className="login-season-float">
            <circle cx="308" cy="30" r="14" fill="#FDE68A" fillOpacity="0.28" />
            <path d="M308 10v40M294 26h28" stroke="#FEF3C7" strokeWidth="2" strokeLinecap="round" strokeOpacity="0.75" />
          </g>
          <circle cx="250" cy="26" r="2" fill="#FEF3C7" className="login-season-twinkle" />
          <circle cx="272" cy="48" r="1.6" fill="#FFFFFF" className="login-season-twinkle" style={{ animationDelay: '0.9s' }} />
        </svg>
      )}

      {/* Hindu: Hari Suci Nyepi */}
      {theme.id === 'nyepi' && (
        <svg viewBox="0 0 360 120" className="absolute right-0 top-0 h-28 w-72 opacity-55" fill="none">
          <circle cx="306" cy="34" r="18" stroke="#FDE68A" strokeWidth="1.2" strokeDasharray="3 4" strokeOpacity="0.65" className="login-season-float" />
          <circle cx="306" cy="34" r="7" fill="#FEF3C7" fillOpacity="0.28" />
          <circle cx="242" cy="20" r="1.8" fill="#FFFFFF" className="login-season-twinkle" />
          <circle cx="268" cy="38" r="1.4" fill="#FDE68A" className="login-season-twinkle" style={{ animationDelay: '0.8s' }} />
          <circle cx="334" cy="22" r="1.6" fill="#BAE6FD" className="login-season-twinkle" style={{ animationDelay: '1.4s' }} />
        </svg>
      )}

      {/* Buddha: Hari Raya Waisak (Lampion Borobudur + Teratai) */}
      {theme.id === 'waisak' && (
        <svg viewBox="0 0 360 120" className="absolute right-0 top-0 h-28 w-72 opacity-60" fill="none">
          <circle cx="318" cy="28" r="12" fill="#FEF3C7" fillOpacity="0.3" />
          <g className="login-season-rise">
            <rect x="230" y="34" width="14" height="18" rx="5" fill="#F59E0B" fillOpacity="0.35" stroke="#FDE68A" strokeWidth="1.2" />
            <circle cx="237" cy="46" r="2.2" fill="#FEF3C7" />
          </g>
          <g className="login-season-rise" style={{ animationDelay: '1.3s' }}>
            <rect x="272" y="22" width="12" height="15" rx="4" fill="#F59E0B" fillOpacity="0.3" stroke="#FEF3C7" strokeWidth="1.1" />
            <circle cx="278" cy="32" r="1.8" fill="#FEF3C7" />
          </g>
        </svg>
      )}

      {/* Konghucu: Tahun Baru Imlek & Cap Go Meh */}
      {theme.id === 'imlek' && (
        <svg viewBox="0 0 360 120" className="absolute right-0 top-0 h-28 w-72 opacity-65" fill="none">
          <g className="login-season-sway">
            <line x1="232" y1="0" x2="232" y2="14" stroke="#FDE68A" strokeWidth="1.2" />
            <ellipse cx="232" cy="25" rx="11" ry="9.5" fill="#DC2626" fillOpacity="0.45" stroke="#FDE68A" strokeWidth="1.3" />
            <line x1="232" y1="34.5" x2="232" y2="45" stroke="#FDE68A" strokeWidth="1.3" strokeLinecap="round" />
          </g>
          <g className="login-season-sway" style={{ animationDelay: '0.85s' }}>
            <line x1="304" y1="0" x2="304" y2="18" stroke="#FDE68A" strokeWidth="1.2" />
            <ellipse cx="304" cy="30" rx="13" ry="11" fill="#DC2626" fillOpacity="0.4" stroke="#FDE68A" strokeWidth="1.3" />
            <line x1="304" y1="41" x2="304" y2="53" stroke="#FDE68A" strokeWidth="1.3" strokeLinecap="round" />
          </g>
          <circle cx="268" cy="24" r="2" fill="#FDE68A" className="login-season-twinkle" />
        </svg>
      )}

      {/* Nasional: Bulan Kemerdekaan & HUT RI */}
      {theme.id === 'kemerdekaan' && (
        <svg viewBox="0 0 360 120" className="absolute right-0 top-0 h-28 w-72 opacity-60" fill="none">
          <g className="login-season-ribbon">
            <path d="M196 18C236 6 286 30 356 12v11C286 41 236 17 196 29V18Z" fill="#EF4444" fillOpacity="0.55" />
            <path d="M196 29C236 17 286 41 356 23v11C286 52 236 28 196 40V29Z" fill="#FFFFFF" fillOpacity="0.5" />
          </g>
          <path d="M314 48l1.6 3.4 3.7.5-2.7 2.6.6 3.7-3.2-1.7-3.2 1.7.6-3.7-2.7-2.6 3.7-.5 1.6-3.4Z" fill="#FDE68A" className="login-season-twinkle" />
        </svg>
      )}

      {/* Tahun Baru Masehi, Pendidikan Nasional, & Nasional Lainnya */}
      {(theme.id === 'tahun_baru' || theme.id === 'pendidikan_nasional' || theme.id === 'nasional_lainnya') && (
        <svg viewBox="0 0 360 120" className="absolute right-0 top-0 h-28 w-72 opacity-55" fill="none">
          <g className="login-season-twinkle">
            <path d="M306 16l2.4 5.2 5.6.8-4 4 .9 5.6-4.9-2.6-4.9 2.6.9-5.6-4-4 5.6-.8 2.4-5.2Z" fill="#FDE68A" fillOpacity="0.7" />
          </g>
          <circle cx="246" cy="24" r="2.2" fill="#FEF3C7" className="login-season-twinkle" style={{ animationDelay: '0.6s' }} />
          <circle cx="274" cy="44" r="1.8" fill="#FFFFFF" className="login-season-twinkle" style={{ animationDelay: '1.1s' }} />
          <circle cx="334" cy="36" r="1.6" fill="#FDE68A" className="login-season-twinkle" style={{ animationDelay: '1.5s' }} />
        </svg>
      )}
    </div>
  );
}

/**
 * Lapisan partikel ambient ultra-ringan di latar belakang #login-screen.
 * Opacity rendah & pointer-events-none sehingga tidak pernah mengganggu keterbacaan form login.
 */
export function LoginSeasonalBackdrop({ theme }: { theme: LoginSeasonalTheme | null }) {
  if (!theme) return null;

  const isPeak = theme.isPeakDay;

  return (
    <div
      className="pointer-events-none select-none absolute inset-0 z-0 overflow-hidden"
      aria-hidden="true"
      data-login-seasonal-backdrop={theme.id}
    >
      {/* 1. Natal / Adven: keping salju & bintang jatuh perlahan */}
      {theme.id === 'natal' && (
        <div className={`absolute inset-0 ${isPeak ? 'opacity-55 dark:opacity-45' : 'opacity-35 dark:opacity-30'}`}>
          {[
            { left: '8%', delay: '0s', dur: '11s', size: 12 },
            { left: '22%', delay: '2.4s', dur: '13s', size: 9 },
            { left: '39%', delay: '4.8s', dur: '12s', size: 11 },
            { left: '58%', delay: '1.2s', dur: '14s', size: 10 },
            { left: '76%', delay: '3.6s', dur: '11.5s', size: 13 },
            { left: '91%', delay: '5.5s', dur: '12.5s', size: 9 },
          ].map((flake, idx) => (
            <svg
              key={idx}
              viewBox="0 0 20 20"
              width={flake.size}
              height={flake.size}
              className="absolute -top-4 text-sky-400/75 dark:text-sky-200/70 login-season-fall"
              style={{ left: flake.left, animationDelay: flake.delay, animationDuration: flake.dur }}
              fill="none"
            >
              <path
                d="M10 2v16M2 10h16M4.5 4.5l11 11M15.5 4.5l-11 11"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
            </svg>
          ))}
        </div>
      )}

      {/* 2. Waisak: lampion cahaya naik perlahan (Borobudur lantern atmosphere) */}
      {theme.id === 'waisak' && (
        <div className={`absolute inset-0 ${isPeak ? 'opacity-50 dark:opacity-45' : 'opacity-35 dark:opacity-30'}`}>
          {[
            { left: '10%', delay: '0s', dur: '14s', w: 16 },
            { left: '28%', delay: '3.2s', dur: '16s', w: 13 },
            { left: '66%', delay: '1.8s', dur: '15s', w: 15 },
            { left: '86%', delay: '4.6s', dur: '13.5s', w: 14 },
          ].map((lantern, idx) => (
            <svg
              key={idx}
              viewBox="0 0 20 26"
              width={lantern.w}
              height={Math.round(lantern.w * 1.3)}
              className="absolute -bottom-6 text-amber-500/70 dark:text-amber-300/65 login-season-rise-bg"
              style={{ left: lantern.left, animationDelay: lantern.delay, animationDuration: lantern.dur }}
              fill="none"
            >
              <rect x="3" y="2" width="14" height="19" rx="5" fill="currentColor" fillOpacity="0.22" stroke="currentColor" strokeWidth="1.4" />
              <circle cx="10" cy="17" r="2.2" fill="#FDE68A" />
            </svg>
          ))}
        </div>
      )}

      {/* 3. Imlek & Cap Go Meh: lampion merah-emas berayun di tepi atas + kelopak halus */}
      {theme.id === 'imlek' && (
        <div className={`absolute inset-0 ${isPeak ? 'opacity-45 dark:opacity-40' : 'opacity-30 dark:opacity-28'}`}>
          <svg
            viewBox="0 0 44 64"
            className="absolute top-14 left-4 sm:left-8 w-8 sm:w-10 text-red-500/80 dark:text-red-400/75 login-season-sway"
            fill="none"
          >
            <line x1="22" y1="0" x2="22" y2="14" stroke="#D97706" strokeWidth="1.5" />
            <ellipse cx="22" cy="28" rx="14" ry="12" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="1.6" />
            <line x1="22" y1="40" x2="22" y2="56" stroke="#D97706" strokeWidth="1.6" strokeLinecap="round" />
          </svg>
          <svg
            viewBox="0 0 44 64"
            className="absolute top-14 right-4 sm:right-8 w-8 sm:w-10 text-red-500/80 dark:text-red-400/75 login-season-sway"
            style={{ animationDelay: '1.1s' }}
            fill="none"
          >
            <line x1="22" y1="0" x2="22" y2="14" stroke="#D97706" strokeWidth="1.5" />
            <ellipse cx="22" cy="28" rx="14" ry="12" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="1.6" />
            <line x1="22" y1="40" x2="22" y2="56" stroke="#D97706" strokeWidth="1.6" strokeLinecap="round" />
          </svg>
        </div>
      )}

      {/* 4. Islam (Ramadan, Idul Fitri, Idul Adha, Muharram, Maulid/Isra): kilau bintang & bulan halus */}
      {(theme.id === 'ramadan' ||
        theme.id === 'idul_fitri' ||
        theme.id === 'idul_adha' ||
        theme.id === 'tahun_baru_islam' ||
        theme.id === 'maulid_isra') && (
        <div className={`absolute inset-0 ${isPeak ? 'opacity-45 dark:opacity-45' : 'opacity-30 dark:opacity-35'}`}>
          {[
            { top: '16%', left: '7%', delay: '0s', size: 12 },
            { top: '24%', left: '90%', delay: '0.8s', size: 14 },
            { top: '76%', left: '6%', delay: '1.4s', size: 10 },
            { top: '82%', left: '92%', delay: '0.4s', size: 12 },
            { top: '14%', left: '48%', delay: '1.9s', size: 9 },
          ].map((star, idx) => (
            <svg
              key={idx}
              viewBox="0 0 20 20"
              width={star.size}
              height={star.size}
              className="absolute text-amber-500/70 dark:text-amber-300/75 login-season-twinkle"
              style={{ top: star.top, left: star.left, animationDelay: star.delay }}
              fill="none"
            >
              <path d="M10 2L11.8 8.2L18 10L11.8 11.8L10 18L8.2 11.8L2 10L8.2 8.2L10 2Z" fill="currentColor" />
            </svg>
          ))}
        </div>
      )}

      {/* 5. Kemerdekaan (Agustus / HUT RI): pita merah putih & kilau bintang emas halus */}
      {theme.id === 'kemerdekaan' && (
        <div className={`absolute inset-0 ${isPeak ? 'opacity-45 dark:opacity-40' : 'opacity-30 dark:opacity-28'}`}>
          <div className="absolute -top-12 -right-12 w-72 h-72 rounded-full bg-red-500/10 blur-3xl" />
          <div className="absolute -bottom-16 -left-12 w-72 h-72 rounded-full bg-amber-400/10 blur-3xl" />
          {[
            { left: '12%', delay: '0s', dur: '12s', color: 'text-red-500/65' },
            { left: '46%', delay: '3s', dur: '14s', color: 'text-amber-500/65' },
            { left: '84%', delay: '1.5s', dur: '13s', color: 'text-red-500/65' },
          ].map((item, idx) => (
            <svg
              key={idx}
              viewBox="0 0 18 18"
              width={11}
              height={11}
              className={`absolute -top-4 ${item.color} login-season-fall`}
              style={{ left: item.left, animationDelay: item.delay, animationDuration: item.dur }}
              fill="none"
            >
              <path d="M9 2L10.7 7.3L16 9L10.7 10.7L9 16L7.3 10.7L2 9L7.3 7.3L9 2Z" fill="currentColor" />
            </svg>
          ))}
        </div>
      )}

      {/* 6. Nyepi, Paskah, Tahun Baru, Pendidikan, Nasional Lainnya: bintang & cahaya lembut */}
      {(theme.id === 'nyepi' ||
        theme.id === 'paskah' ||
        theme.id === 'tahun_baru' ||
        theme.id === 'pendidikan_nasional' ||
        theme.id === 'nasional_lainnya') && (
        <div className={`absolute inset-0 ${isPeak ? 'opacity-45 dark:opacity-40' : 'opacity-30 dark:opacity-30'}`}>
          {[
            { top: '18%', left: '8%', delay: '0.2s', size: 11 },
            { top: '22%', left: '89%', delay: '1.1s', size: 13 },
            { top: '78%', left: '9%', delay: '1.8s', size: 10 },
            { top: '80%', left: '90%', delay: '0.6s', size: 11 },
          ].map((spark, idx) => (
            <svg
              key={idx}
              viewBox="0 0 20 20"
              width={spark.size}
              height={spark.size}
              className="absolute text-amber-500/65 dark:text-amber-300/70 login-season-twinkle"
              style={{ top: spark.top, left: spark.left, animationDelay: spark.delay }}
              fill="none"
            >
              <path d="M10 2L11.6 8.4L18 10L11.6 11.6L10 18L8.4 11.6L2 10L8.4 8.4L10 2Z" fill="currentColor" />
            </svg>
          ))}
        </div>
      )}
    </div>
  );
}
