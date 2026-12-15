'use client';

import React from 'react';

/**
 * SIPJAM Signature Login Animation — Gerbang Sekolah Digital & Check-In Presensi
 *
 * Pure presentational component (0 DB Queries, 0 Network Calls, 0 External Assets).
 * Berbeda dari animasi karakter harian Dashboard: menampilkan identitas inti SIPJAM
 * (Presensi Gerbang QR/GPS + Jurnal Mengajar + Ekosistem Multi-Sekolah) dengan
 * langit adaptif waktu WITA (Pagi / Siang / Sore / Malam).
 */

export type LoginTimeMood = 'morning' | 'day' | 'sunset' | 'night';

export function LoginSignatureBadge() {
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/15 border border-white/25 text-[10px] sm:text-[11px] font-semibold text-white/95 tracking-tight max-w-full">
      <span className="w-1.5 h-1.5 rounded-full bg-emerald-300 shrink-0 login-sig-check" />
      <span className="truncate">SIPJAM &middot; Gerbang Presensi &amp; Jurnal</span>
    </span>
  );
}

export function LoginSignatureScene({
  timeMood = 'morning',
  compact = false,
}: {
  timeMood?: LoginTimeMood;
  compact?: boolean;
}) {
  const isNight = timeMood === 'night';
  const isSunset = timeMood === 'sunset';

  return (
    <div
      className={
        compact
          ? 'flex items-center justify-center shrink-0 w-[84px] h-[54px] sm:w-32 sm:h-20 rounded-xl bg-white/10 border border-white/20 backdrop-blur-[2px] px-1 py-0.5 select-none pointer-events-none'
          : 'flex items-center justify-center shrink-0 w-36 h-24 xl:w-44 xl:h-28 rounded-xl bg-white/10 border border-white/20 backdrop-blur-[2px] px-1.5 py-1 select-none pointer-events-none'
      }
      aria-hidden="true"
      title="SIPJAM — Gerbang Presensi & Jurnal Terpadu"
    >
      <svg viewBox="0 0 180 112" className="w-full h-full" fill="none">
        {/* Ground shadow */}
        <ellipse cx="90" cy="101" rx="72" ry="5.5" fill="#FFFFFF" fillOpacity="0.16" />

        {/* WITA Sky Cue (Client-Only) */}
        {isNight ? (
          <g>
            <path
              d="M28 24a8 8 0 0 1-8.8-11.2 8 8 0 1 0 11.2 10.4c-.8.4-1.6.7-2.4.8Z"
              fill="#FDE68A"
              className="day-anim-float"
            />
            <circle cx="38" cy="14" r="1.4" fill="#FFFFFF" className="day-anim-twinkle" />
            <circle cx="15" cy="13" r="1.1" fill="#BAE6FD" className="day-anim-twinkle" style={{ animationDelay: '0.8s' }} />
          </g>
        ) : (
          <g className="day-anim-sun">
            <circle cx="24" cy="20" r="7.5" fill={isSunset ? '#FDBA74' : '#FDE68A'} />
            <path
              d="M24 9.5v2.2M24 28.3v2.2M13.5 20h2.2M32.3 20h2.2"
              stroke={isSunset ? '#FDBA74' : '#FDE68A'}
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </g>
        )}

        {/* Flowing Data Pulse Lines from Check-In Gate to SIPJAM Pillar Chips */}
        <path
          d="M78 58 C92 38, 108 32, 124 26"
          stroke="#BAE6FD"
          strokeWidth="1.4"
          strokeDasharray="4 4"
          className="login-sig-pulse"
          opacity="0.8"
        />
        <path
          d="M84 62 C102 52, 118 48, 138 44"
          stroke="#A7F3D0"
          strokeWidth="1.4"
          strokeDasharray="4 4"
          className="login-sig-pulse"
          style={{ animationDelay: '0.6s' }}
          opacity="0.8"
        />

        {/* Floating Mini SIPJAM Pillar Chips (Jurnal & Rapor) */}
        <g className="day-anim-float">
          <rect x="122" y="13" width="24" height="16" rx="4" fill="#FFFFFF" fillOpacity="0.2" stroke="#E0F2FE" strokeWidth="1.2" />
          <path d="M127 19h14M127 23h9" stroke="#FFFFFF" strokeWidth="1.4" strokeLinecap="round" />
        </g>
        <g className="day-anim-float" style={{ animationDelay: '0.7s' }}>
          <rect x="148" y="30" width="22" height="16" rx="4" fill="#FFFFFF" fillOpacity="0.2" stroke="#FDE68A" strokeWidth="1.2" />
          <path
            d="M159 33.5l1.2 2.4 2.7.4-2 1.9.5 2.7-2.4-1.3-2.4 1.3.5-2.7-2-1.9 2.7-.4 1.2-2.4Z"
            fill="#FDE68A"
          />
        </g>

        {/* Institutional School Gate & Building Silhouette (Right-Center) */}
        <g>
          {/* Main Building Wing */}
          <rect x="102" y="56" width="58" height="42" rx="4" fill="#FFFFFF" fillOpacity="0.16" stroke="#E2E8F0" strokeWidth="1.5" />
          {/* Triangular Pediment Roof */}
          <path d="M98 56L131 38L164 56H98Z" fill="#0F766E" stroke="#CCFBF1" strokeWidth="1.5" strokeLinejoin="round" />
          {/* School Clock / Emblem on Roof */}
          <circle cx="131" cy="49.5" r="4" fill="#FEF3C7" />
          <path d="M131 47.5v2.2l1.4 1" stroke="#0F766E" strokeWidth="1.2" strokeLinecap="round" />
          {/* Arch Gate Entrance */}
          <path d="M122 98V77a9 9 0 0 1 18 0v21h-18Z" fill="#0F172A" fillOpacity="0.38" stroke="#FFFFFF" strokeWidth="1.3" />
          {/* Warm Classroom Windows */}
          <rect x="108" y="66" width="9" height="10" rx="1.8" fill="#FEF3C7" fillOpacity="0.85" />
          <rect x="145" y="66" width="9" height="10" rx="1.8" fill="#FEF3C7" fillOpacity="0.85" />
          <rect x="108" y="81" width="9" height="9" rx="1.8" fill="#BAE6FD" fillOpacity="0.7" />
          <rect x="145" y="81" width="9" height="9" rx="1.8" fill="#BAE6FD" fillOpacity="0.7" />
        </g>

        {/* Smart Gate Check-In Kiosk / QR Terminal (Center) */}
        <g>
          {/* Expanding GPS Radar Rings */}
          <circle cx="78" cy="60" r="14" stroke="#6EE7B7" strokeWidth="1.5" className="login-sig-radar" />
          <circle cx="78" cy="60" r="14" stroke="#BAE6FD" strokeWidth="1.2" className="login-sig-radar" style={{ animationDelay: '1.1s' }} />

          {/* Kiosk Stand */}
          <rect x="75" y="72" width="6" height="26" rx="2" fill="#CBD5E1" />
          <rect x="68" y="95" width="20" height="4" rx="2" fill="#E2E8F0" />
          {/* Terminal Screen */}
          <rect x="67" y="48" width="22" height="26" rx="4.5" fill="#0F172A" stroke="#FFFFFF" strokeWidth="1.8" />
          {/* Mini QR Pattern */}
          <rect x="71.5" y="53" width="5" height="5" rx="0.8" stroke="#E2E8F0" strokeWidth="1.2" />
          <rect x="79.5" y="53" width="5" height="5" rx="0.8" stroke="#E2E8F0" strokeWidth="1.2" />
          <rect x="71.5" y="61" width="5" height="5" rx="0.8" stroke="#E2E8F0" strokeWidth="1.2" />
          <rect x="80" y="61.5" width="4" height="4" rx="0.6" fill="#6EE7B7" />

          {/* Moving Vertical QR Scan Beam */}
          <line x1="70" y1="53" x2="86" y2="53" stroke="#34D399" strokeWidth="1.8" strokeLinecap="round" className="login-sig-beam" />

          {/* Verified Check Badge */}
          <g className="login-sig-check">
            <circle cx="88" cy="49" r="6" fill="#10B981" stroke="#FFFFFF" strokeWidth="1.4" />
            <path d="M85.2 49.2l1.8 1.9 3.8-4" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        </g>

        {/* Teacher / Staff Character Checking In at the Gate (Left) */}
        <g className="day-char-breathe">
          {/* Legs */}
          <path d="M34 78v20M44 78v20" stroke="#0F172A" strokeWidth="5.2" strokeLinecap="round" />
          {/* Torso (Crisp Institutional Shirt) */}
          <rect x="27" y="52" width="24" height="28" rx="8" fill="#FFFFFF" />
          {/* Subtle Tie / Lanyard ID */}
          <path d="M39 52v11" stroke="#0F766E" strokeWidth="2.2" strokeLinecap="round" />
          <rect x="36.5" y="62" width="5" height="6" rx="1" fill="#FDE68A" />
          {/* Left Arm Carrying Teaching Journal Book */}
          <path d="M28 59l-7 13" stroke="#E2E8F0" strokeWidth="4.4" strokeLinecap="round" />
          <rect x="13" y="68" width="12" height="15" rx="2" fill="#0D9488" stroke="#CCFBF1" strokeWidth="1.2" />
          {/* Right Arm Holding Smartphone Scanning at Gate */}
          <g className="login-sig-hand">
            <path d="M50 58l12-3" stroke="#FFFFFF" strokeWidth="4.4" strokeLinecap="round" />
            <circle cx="62" cy="55" r="2.8" fill="#FED7AA" />
            <rect x="61" y="48.5" width="4.5" height="8" rx="1" fill="#38BDF8" stroke="#FFFFFF" strokeWidth="1" />
          </g>
          {/* Head */}
          <g className="day-char-nod">
            <circle cx="39" cy="40" r="9.2" fill="#FED7AA" />
            <path d="M29.8 38c1-5.8 4.8-8.2 9.2-8.2s8.2 2.4 9.2 8.2c-2.8-1.9-5.8-2.4-9.2-2.4s-6.4.5-9.2 2.4Z" fill="#1E293B" />
            <circle cx="36.5" cy="40" r="1.15" fill="#0F172A" />
            <circle cx="42" cy="40" r="1.15" fill="#0F172A" />
            <path d="M36.8 44c1.3 1.1 3.1 1.1 4.4 0" stroke="#9A3412" strokeWidth="1.2" strokeLinecap="round" />
          </g>
        </g>
      </svg>
    </div>
  );
}
