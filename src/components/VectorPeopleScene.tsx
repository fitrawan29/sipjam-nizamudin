'use client';

import React from 'react';
import type { LoginSeasonalEffectId } from '@/lib/loginSeasonalTheme';

export type VectorTimeMood = 'pagi' | 'siang' | 'sore' | 'malam';

export interface VectorPeopleSceneProps {
  seasonalId?: LoginSeasonalEffectId | null;
  timeMood?: VectorTimeMood;
  size?: 'splash' | 'login' | 'compact' | 'dashboard';
  title?: string;
}

const SIZE_CLASSES: Record<NonNullable<VectorPeopleSceneProps['size']>, string> = {
  splash:
    'w-48 h-28 sm:w-56 sm:h-32 rounded-2xl bg-slate-900/80 dark:bg-slate-950/75 border border-white/20 shadow-lg px-2.5 py-1.5',
  login:
    'w-36 h-24 xl:w-44 xl:h-28 rounded-xl bg-white/10 border border-white/20 backdrop-blur-[2px] px-1.5 py-1',
  compact:
    'w-[84px] h-[54px] sm:w-32 sm:h-20 rounded-xl bg-white/10 border border-white/20 backdrop-blur-[2px] px-1 py-0.5',
  dashboard:
    'w-[78px] h-[52px] sm:w-32 sm:h-20 lg:w-44 lg:h-24 rounded-xl bg-gradient-to-b from-white/16 to-white/8 border border-white/25 shadow-inner backdrop-blur-[3px] px-1 py-0.5 sm:px-2 sm:py-1',
};

/**
 * Unified Articulated Human Vector Activity Scenes (0 DB Queries, 0 Network Calls, 0 External Assets)
 * Menampilkan kegiatan nyata karakter vektor manusia untuk:
 * - 14 Hari Perayaan SKB 3 Menteri & Peringatan Nasional
 * - 4 Aktivitas Waktu Kerja WITA (Pagi / Siang / Sore / Malam)
 */
export default function VectorPeopleScene({
  seasonalId = null,
  timeMood = 'pagi',
  size = 'login',
  title,
}: VectorPeopleSceneProps) {
  const sceneKey = seasonalId || `waktu_${timeMood}`;

  return (
    <div
      className={`flex items-center justify-center shrink-0 select-none pointer-events-none ${SIZE_CLASSES[size]}`}
      aria-hidden="true"
      title={title || 'Ilustrasi Kegiatan SIPJAM'}
      data-vector-people-scene={sceneKey}
    >
      {/* ==================== 14 ADEGAN HARI PERAYAAN SKB & PERINGATAN ==================== */}

      {/* 1. IDUL FITRI: Dua orang berbusana muslim saling bersalaman silaturahmi di bawah ketupat */}
      {seasonalId === 'idul_fitri' && (
        <svg viewBox="0 0 180 112" className="w-full h-full" fill="none">
          <ellipse cx="90" cy="100" rx="68" ry="5.5" fill="#FFFFFF" fillOpacity="0.18" />
          {/* Ketupat gantung tengah */}
          <g className="login-season-sway">
            <line x1="90" y1="0" x2="90" y2="16" stroke="#FDE68A" strokeWidth="1.5" />
            <path d="M90 16L102 28L90 40L78 28L90 16Z" fill="#10B981" stroke="#FDE68A" strokeWidth="1.5" />
            <path d="M84 22l12 12M96 22l-12 12" stroke="#FEF3C7" strokeWidth="1" />
          </g>
          <circle cx="30" cy="22" r="2.5" fill="#FDE68A" className="day-anim-twinkle" />
          <circle cx="150" cy="24" r="2.5" fill="#A7F3D0" className="day-anim-twinkle" style={{ animationDelay: '0.7s' }} />
          {/* Orang 1 (Kiri - Baju Koko & Peci) */}
          <g className="day-char-breathe">
            <path d="M52 78v20M64 78v20" stroke="#0F172A" strokeWidth="5.2" strokeLinecap="round" />
            <rect x="45" y="52" width="26" height="28" rx="8" fill="#FFFFFF" />
            <path d="M58 52v14" stroke="#10B981" strokeWidth="2.2" strokeLinecap="round" />
            <g className="day-char-gesture">
              <path d="M70 60l18 2" stroke="#FFFFFF" strokeWidth="4.6" strokeLinecap="round" />
              <circle cx="89" cy="62" r="3.2" fill="#FED7AA" />
            </g>
            <g className="day-char-nod">
              <circle cx="58" cy="39" r="9.2" fill="#FED7AA" />
              <path d="M49 34h18v-3a5 5 0 0 0-5-5h-8a5 5 0 0 0-5 5v3Z" fill="#0F172A" />
              <path d="M55.5 42.5c1.5 1.2 3.5 1.2 5 0" stroke="#9A3412" strokeWidth="1.3" strokeLinecap="round" />
            </g>
          </g>
          {/* Orang 2 (Kanan - Gamis & Hijab) */}
          <g className="day-char-breathe" style={{ animationDelay: '0.4s' }}>
            <path d="M116 78v20M128 78v20" stroke="#0F172A" strokeWidth="5.2" strokeLinecap="round" />
            <path d="M108 54a10 10 0 0 1 28 0l3 26h-34l3-26Z" fill="#A7F3D0" />
            <g className="day-char-gesture" style={{ animationDelay: '0.3s' }}>
              <path d="M110 60l-18 2" stroke="#A7F3D0" strokeWidth="4.6" strokeLinecap="round" />
              <circle cx="91" cy="62" r="3.2" fill="#FDBA74" />
            </g>
            <g className="day-char-nod">
              <circle cx="122" cy="39" r="10.2" fill="#047857" />
              <circle cx="122" cy="40" r="7.4" fill="#FDBA74" />
              <path d="M119.5 43c1.5 1.1 3.5 1.1 5 0" stroke="#9A3412" strokeWidth="1.3" strokeLinecap="round" />
            </g>
          </g>
        </svg>
      )}

      {/* 2. RAMADAN: Orang membawa lentera fanoos & buku tadarus di bawah bulan sabit */}
      {seasonalId === 'ramadan' && (
        <svg viewBox="0 0 180 112" className="w-full h-full" fill="none">
          <ellipse cx="90" cy="100" rx="64" ry="5.5" fill="#FFFFFF" fillOpacity="0.16" />
          {/* Bulan sabit & bintang */}
          <path d="M142 36a13 13 0 0 1-14-18 13 13 0 1 0 18 16.5c-1.3.8-2.6 1.3-4 1.5Z" fill="#FDE68A" className="day-anim-float" />
          <circle cx="152" cy="18" r="2.2" fill="#FFFFFF" className="day-anim-twinkle" />
          <circle cx="34" cy="24" r="2" fill="#FDE68A" className="day-anim-twinkle" style={{ animationDelay: '0.8s' }} />
          {/* Karakter memegang lentera fanoos bercahaya */}
          <g className="day-char-breathe">
            <path d="M74 78v20M86 78v20" stroke="#0F172A" strokeWidth="5.2" strokeLinecap="round" />
            <rect x="66" y="52" width="28" height="28" rx="9" fill="#ECFDF5" />
            {/* Lengan kiri memegang buku tadarus */}
            <path d="M67 60l-11 8" stroke="#A7F3D0" strokeWidth="4.5" strokeLinecap="round" />
            <rect x="44" y="63" width="16" height="12" rx="2.5" fill="#047857" stroke="#FDE68A" strokeWidth="1.3" />
            {/* Lengan kanan mengangkat lentera bercahaya */}
            <g className="day-char-wave">
              <path d="M93 58l16-8" stroke="#ECFDF5" strokeWidth="4.6" strokeLinecap="round" />
              <line x1="112" y1="50" x2="112" y2="58" stroke="#FDE68A" strokeWidth="1.5" />
              <path d="M106 58h12l3 9-3 10h-12l-3-10 3-9Z" fill="#F59E0B" fillOpacity="0.8" stroke="#FEF3C7" strokeWidth="1.4" />
              <circle cx="112" cy="68" r="3" fill="#FEF3C7" className="day-anim-twinkle" />
            </g>
            <g className="day-char-nod">
              <circle cx="80" cy="39" r="9.4" fill="#FED7AA" />
              <path d="M71 34h18v-3a5 5 0 0 0-5-5h-8a5 5 0 0 0-5 5v3Z" fill="#065F46" />
              <path d="M77.5 42.5c1.5 1.2 3.5 1.2 5 0" stroke="#9A3412" strokeWidth="1.3" strokeLinecap="round" />
            </g>
          </g>
        </svg>
      )}

      {/* 3. IDUL ADHA: Dua orang berbagi bingkisan qurban penuh senyum */}
      {seasonalId === 'idul_adha' && (
        <svg viewBox="0 0 180 112" className="w-full h-full" fill="none">
          <ellipse cx="90" cy="100" rx="68" ry="5.5" fill="#FFFFFF" fillOpacity="0.18" />
          <path d="M144 32a11 11 0 0 1-12-15 11 11 0 1 0 15.5 14c-1.1.6-2.3.9-3.5 1Z" fill="#FDE68A" className="day-anim-float" />
          <circle cx="34" cy="24" r="2.2" fill="#FDE68A" className="day-anim-twinkle" />
          {/* Orang 1 menyerahkan paket berbagi */}
          <g className="day-char-breathe">
            <path d="M50 78v20M62 78v20" stroke="#0F172A" strokeWidth="5" strokeLinecap="round" />
            <rect x="43" y="52" width="26" height="28" rx="8" fill="#CCFBF1" />
            <path d="M68 60l14 2" stroke="#CCFBF1" strokeWidth="4.4" strokeLinecap="round" />
            <g className="day-char-nod">
              <circle cx="56" cy="39" r="9" fill="#FED7AA" />
              <path d="M47 34h18v-3a5 5 0 0 0-5-5h-8a5 5 0 0 0-5 5v3Z" fill="#0F766E" />
            </g>
          </g>
          {/* Bingkisan Berbagi di Tengah */}
          <g className="day-anim-float">
            <rect x="78" y="54" width="24" height="18" rx="3.5" fill="#D97706" stroke="#FEF3C7" strokeWidth="1.6" />
            <path d="M90 54v18M78 63h24" stroke="#FEF3C7" strokeWidth="1.8" />
          </g>
          {/* Orang 2 menerima dengan ramah */}
          <g className="day-char-breathe" style={{ animationDelay: '0.4s' }}>
            <path d="M118 78v20M130 78v20" stroke="#0F172A" strokeWidth="5" strokeLinecap="round" />
            <rect x="111" y="52" width="26" height="28" rx="8" fill="#FEF3C7" />
            <path d="M112 60l-12 2" stroke="#FDE68A" strokeWidth="4.4" strokeLinecap="round" />
            <g className="day-char-nod">
              <circle cx="124" cy="39" r="9" fill="#FDBA74" />
              <path d="M115 37c1-5.5 4.5-8 9-8s8 2.5 9 8c-2.5-1.8-5.5-2.2-9-2.2s-6.5.4-9 2.2Z" fill="#1E293B" />
            </g>
          </g>
        </svg>
      )}

      {/* 4. TAHUN BARU ISLAM & MAULID / ISRA MI'RAJ: Pawai lentera / majelis ilmu penuh cahaya */}
      {(seasonalId === 'tahun_baru_islam' || seasonalId === 'maulid_isra') && (
        <svg viewBox="0 0 180 112" className="w-full h-full" fill="none">
          <ellipse cx="90" cy="100" rx="66" ry="5.5" fill="#FFFFFF" fillOpacity="0.16" />
          <path d="M92 28a11 11 0 0 1-12-15 11 11 0 1 0 15.5 14c-1.1.6-2.3.9-3.5 1Z" fill="#FDE68A" className="day-anim-float" />
          <circle cx="32" cy="22" r="2.2" fill="#FFFFFF" className="day-anim-twinkle" />
          <circle cx="148" cy="22" r="2.2" fill="#FDE68A" className="day-anim-twinkle" style={{ animationDelay: '0.8s' }} />
          {/* Orang 1 membawa lentera pawai */}
          <g className="day-char-walk">
            <path d="M54 78l-3 20M66 78l4 20" stroke="#0F172A" strokeWidth="5" strokeLinecap="round" />
            <rect x="47" y="52" width="25" height="28" rx="8" fill="#FFFFFF" />
            <g className="day-char-wave">
              <path d="M71 58l12-12" stroke="#FFFFFF" strokeWidth="4.4" strokeLinecap="round" />
              <circle cx="84" cy="40" r="6" fill="#F59E0B" fillOpacity="0.75" stroke="#FEF3C7" strokeWidth="1.4" />
            </g>
            <circle cx="59.5" cy="39" r="9" fill="#FED7AA" />
            <path d="M51 34h17v-3a5 5 0 0 0-5-5h-7a5 5 0 0 0-5 5v3Z" fill="#0F766E" />
          </g>
          {/* Orang 2 membawa lentera pawai */}
          <g className="day-char-walk" style={{ animationDelay: '0.45s' }}>
            <path d="M114 78l-3 20M126 78l4 20" stroke="#0F172A" strokeWidth="5" strokeLinecap="round" />
            <rect x="107" y="52" width="25" height="28" rx="8" fill="#CCFBF1" />
            <g className="day-char-wave" style={{ animationDelay: '0.4s' }}>
              <path d="M131 58l12-12" stroke="#CCFBF1" strokeWidth="4.4" strokeLinecap="round" />
              <circle cx="144" cy="40" r="6" fill="#F59E0B" fillOpacity="0.75" stroke="#FEF3C7" strokeWidth="1.4" />
            </g>
            <circle cx="119.5" cy="39" r="9" fill="#FDBA74" />
            <path d="M111 34h17v-3a5 5 0 0 0-5-5h-7a5 5 0 0 0-5 5v3Z" fill="#1E3A8A" />
          </g>
        </svg>
      )}

      {/* 5. NATAL: Dua orang menghias pohon Natal & bertukar kado di bawah bintang Natal */}
      {seasonalId === 'natal' && (
        <svg viewBox="0 0 180 112" className="w-full h-full" fill="none">
          <ellipse cx="90" cy="100" rx="68" ry="5.5" fill="#FFFFFF" fillOpacity="0.18" />
          {/* Pohon Natal di tengah */}
          <path d="M90 22L112 56H68L90 22Z" fill="#047857" stroke="#A7F3D0" strokeWidth="1.3" />
          <path d="M90 42L118 82H62L90 42Z" fill="#065F46" stroke="#A7F3D0" strokeWidth="1.3" />
          <rect x="85" y="82" width="10" height="15" rx="2" fill="#92400E" />
          {/* Bintang Puncak & Bola Hiasan */}
          <path d="M90 12l2 4.2 4.6.6-3.3 3.2.8 4.6-4.1-2.2-4.1 2.2.8-4.6-3.3-3.2 4.6-.6 2-4.2Z" fill="#FDE68A" className="day-anim-twinkle" />
          <circle cx="82" cy="54" r="2.8" fill="#EF4444" className="day-anim-twinkle" />
          <circle cx="98" cy="64" r="2.8" fill="#FDE68A" className="day-anim-twinkle" style={{ animationDelay: '0.6s' }} />
          {/* Orang 1 (Kiri) mengangkat hiasan bintang */}
          <g className="day-char-breathe">
            <path d="M36 78v20M47 78v20" stroke="#0F172A" strokeWidth="5" strokeLinecap="round" />
            <rect x="29" y="52" width="25" height="28" rx="8" fill="#EF4444" />
            <g className="day-char-wave">
              <path d="M53 58l14-12" stroke="#EF4444" strokeWidth="4.4" strokeLinecap="round" />
              <circle cx="68" cy="45" r="3" fill="#FDE68A" />
            </g>
            <g className="day-char-nod">
              <circle cx="41.5" cy="39" r="9" fill="#FED7AA" />
              <path d="M32 36c1-5.5 4.5-8 9.5-8s8.5 2.5 9.5 8H32Z" fill="#DC2626" />
              <circle cx="49" cy="29" r="2.6" fill="#FFFFFF" />
            </g>
          </g>
          {/* Orang 2 (Kanan) membawa kado Natal */}
          <g className="day-char-breathe" style={{ animationDelay: '0.4s' }}>
            <path d="M132 78v20M143 78v20" stroke="#0F172A" strokeWidth="5" strokeLinecap="round" />
            <rect x="125" y="52" width="25" height="28" rx="8" fill="#E0F2FE" />
            <path d="M126 60l-12 4" stroke="#BAE6FD" strokeWidth="4.4" strokeLinecap="round" />
            <rect x="106" y="60" width="16" height="14" rx="2.5" fill="#F59E0B" stroke="#FEF3C7" strokeWidth="1.3" />
            <path d="M114 60v14M106 67h16" stroke="#FFFFFF" strokeWidth="1.4" />
            <g className="day-char-nod">
              <circle cx="137.5" cy="39" r="9" fill="#FDBA74" />
              <path d="M128 37c1-5.5 4.5-8 9.5-8s8.5 2.5 9.5 8c-2.5-1.8-5.5-2.2-9.5-2.2s-6.5.4-9.5 2.2Z" fill="#1E293B" />
            </g>
          </g>
        </svg>
      )}

      {/* 6. PASKAH / JUMAT AGUNG / KENAIKAN: Orang mengangkat lentera fajar & harapan */}
      {seasonalId === 'paskah' && (
        <svg viewBox="0 0 180 112" className="w-full h-full" fill="none">
          <ellipse cx="90" cy="100" rx="64" ry="5.5" fill="#FFFFFF" fillOpacity="0.18" />
          {/* Cahaya Fajar */}
          <g className="login-season-ray-pulse">
            <circle cx="136" cy="30" r="18" fill="#FDE68A" fillOpacity="0.3" />
            <circle cx="136" cy="30" r="9" fill="#FEF3C7" />
          </g>
          <g className="day-char-breathe">
            <path d="M74 78v20M86 78v20" stroke="#0F172A" strokeWidth="5.2" strokeLinecap="round" />
            <rect x="66" y="52" width="28" height="28" rx="9" fill="#FFFFFF" />
            <g className="day-char-cheer">
              <path d="M93 58l16-12" stroke="#FFFFFF" strokeWidth="4.6" strokeLinecap="round" />
              <circle cx="112" cy="43" r="5" fill="#FDE68A" className="day-anim-twinkle" />
            </g>
            <g className="day-char-nod">
              <circle cx="80" cy="39" r="9.4" fill="#FED7AA" />
              <path d="M70.5 37c1-5.8 4.8-8.2 9.5-8.2s8.5 2.4 9.5 8.2c-2.8-1.9-5.8-2.4-9.5-2.4s-6.7.5-9.5 2.4Z" fill="#1E293B" />
            </g>
          </g>
        </svg>
      )}

      {/* 7. NYEPI: Orang bermeditasi tenang di bawah langit berbintang & cincin harmoni */}
      {seasonalId === 'nyepi' && (
        <svg viewBox="0 0 180 112" className="w-full h-full" fill="none">
          <ellipse cx="90" cy="98" rx="56" ry="5" fill="#FFFFFF" fillOpacity="0.14" />
          <circle cx="90" cy="56" r="34" stroke="#FDE68A" strokeWidth="1.2" strokeDasharray="4 5" opacity="0.45" className="login-season-slow-spin" />
          <circle cx="32" cy="22" r="2" fill="#FFFFFF" className="day-anim-twinkle" />
          <circle cx="148" cy="24" r="2.2" fill="#FDE68A" className="day-anim-twinkle" style={{ animationDelay: '0.8s' }} />
          <circle cx="136" cy="56" r="1.6" fill="#BAE6FD" className="day-anim-twinkle" style={{ animationDelay: '1.3s' }} />
          {/* Figur duduk bersila bermeditasi */}
          <g className="day-char-breathe">
            <ellipse cx="90" cy="88" rx="28" ry="8" fill="#0F766E" stroke="#A7F3D0" strokeWidth="1.5" />
            <rect x="76" y="54" width="28" height="28" rx="10" fill="#FEF3C7" />
            <path d="M77 64l-12 12 14 4M103 64l12 12-14 4" stroke="#FDE68A" strokeWidth="4.4" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="90" cy="40" r="9.4" fill="#FED7AA" />
            <path d="M80.5 38c1-5.8 4.8-8.2 9.5-8.2s8.5 2.4 9.5 8.2c-2.8-1.9-5.8-2.4-9.5-2.4s-6.7.5-9.5 2.4Z" fill="#1E293B" />
            <path d="M85.5 40c1 .8 2 .8 3 0M91.5 40c1 .8 2 .8 3 0" stroke="#0F172A" strokeWidth="1.3" strokeLinecap="round" />
          </g>
        </svg>
      )}

      {/* 8. WAISAK: Dua orang bersama-sama melepaskan lampion terbang bercahaya */}
      {seasonalId === 'waisak' && (
        <svg viewBox="0 0 180 112" className="w-full h-full" fill="none">
          <ellipse cx="90" cy="100" rx="68" ry="5.5" fill="#FFFFFF" fillOpacity="0.16" />
          {/* Lampion terbang naik di tengah atas */}
          <g className="login-season-rise">
            <rect x="81" y="14" width="18" height="24" rx="6" fill="#F59E0B" stroke="#FEF3C7" strokeWidth="1.5" />
            <circle cx="90" cy="31" r="3" fill="#FEF3C7" className="day-anim-twinkle" />
          </g>
          <g className="login-season-rise" style={{ animationDelay: '1.1s' }}>
            <rect x="138" y="12" width="12" height="16" rx="4" fill="#F59E0B" fillOpacity="0.7" stroke="#FDE68A" strokeWidth="1.2" />
          </g>
          {/* Orang 1 (Kiri) mengangkat tangan melepas lampion */}
          <g className="day-char-breathe">
            <path d="M52 78v20M64 78v20" stroke="#0F172A" strokeWidth="5" strokeLinecap="round" />
            <rect x="45" y="52" width="26" height="28" rx="8" fill="#FEF3C7" />
            <g className="day-char-cheer">
              <path d="M70 57l14-16" stroke="#FEF3C7" strokeWidth="4.4" strokeLinecap="round" />
            </g>
            <circle cx="58" cy="39" r="9" fill="#FED7AA" />
            <path d="M49 37c1-5.5 4.5-8 9-8s8 2.5 9 8c-2.5-1.8-5.5-2.2-9-2.2s-6.5.4-9 2.2Z" fill="#1E293B" />
          </g>
          {/* Orang 2 (Kanan) mengangkat tangan melepas lampion */}
          <g className="day-char-breathe" style={{ animationDelay: '0.4s' }}>
            <path d="M116 78v20M128 78v20" stroke="#0F172A" strokeWidth="5" strokeLinecap="round" />
            <rect x="109" y="52" width="26" height="28" rx="8" fill="#FDE68A" />
            <g className="day-char-cheer" style={{ animationDelay: '0.3s' }}>
              <path d="M110 57l-14-16" stroke="#FDE68A" strokeWidth="4.4" strokeLinecap="round" />
            </g>
            <circle cx="122" cy="39" r="9" fill="#FDBA74" />
            <path d="M113 37c1-5.5 4.5-8 9-8s8 2.5 9 8c-2.5-1.8-5.5-2.2-9-2.2s-6.5.4-9 2.2Z" fill="#1E293B" />
          </g>
        </svg>
      )}

      {/* 9. IMLEK & CAP GO MEH: Dua orang memberi salam Gong Xi & memegang lampion merah */}
      {seasonalId === 'imlek' && (
        <svg viewBox="0 0 180 112" className="w-full h-full" fill="none">
          <ellipse cx="90" cy="100" rx="68" ry="5.5" fill="#FFFFFF" fillOpacity="0.18" />
          {/* Lampion Gantung Atas */}
          <g className="login-season-sway">
            <line x1="90" y1="0" x2="90" y2="12" stroke="#FDE68A" strokeWidth="1.5" />
            <ellipse cx="90" cy="22" rx="12" ry="10" fill="#DC2626" stroke="#FDE68A" strokeWidth="1.5" />
            <line x1="90" y1="32" x2="90" y2="42" stroke="#FDE68A" strokeWidth="1.5" />
          </g>
          {/* Orang 1 (Kiri - Baju Cheongsam/Merah) */}
          <g className="day-char-breathe">
            <path d="M52 78v20M64 78v20" stroke="#0F172A" strokeWidth="5" strokeLinecap="round" />
            <rect x="45" y="52" width="26" height="28" rx="8" fill="#DC2626" stroke="#FDE68A" strokeWidth="1.2" />
            <g className="day-char-gesture">
              <path d="M70 60l14-2" stroke="#DC2626" strokeWidth="4.4" strokeLinecap="round" />
              <rect x="82" y="54" width="10" height="13" rx="2" fill="#EF4444" stroke="#FDE68A" strokeWidth="1.3" />
            </g>
            <circle cx="58" cy="39" r="9" fill="#FED7AA" />
            <path d="M49 37c1-5.5 4.5-8 9-8s8 2.5 9 8c-2.5-1.8-5.5-2.2-9-2.2s-6.5.4-9 2.2Z" fill="#0F172A" />
          </g>
          {/* Orang 2 (Kanan - Memberi salam Gong Xi) */}
          <g className="day-char-breathe" style={{ animationDelay: '0.4s' }}>
            <path d="M116 78v20M128 78v20" stroke="#0F172A" strokeWidth="5" strokeLinecap="round" />
            <rect x="109" y="52" width="26" height="28" rx="8" fill="#F59E0B" stroke="#FEF3C7" strokeWidth="1.2" />
            <g className="day-char-wave">
              <path d="M110 60l-14-4" stroke="#F59E0B" strokeWidth="4.4" strokeLinecap="round" />
            </g>
            <circle cx="122" cy="39" r="9" fill="#FED7AA" />
            <path d="M113 37c1-5.5 4.5-8 9-8s8 2.5 9 8c-2.5-1.8-5.5-2.2-9-2.2s-6.5.4-9 2.2Z" fill="#0F172A" />
          </g>
        </svg>
      )}

      {/* 10. KEMERDEKAAN (HUT RI): Dua orang mengibarkan bendera Merah Putih tinggi bersama */}
      {seasonalId === 'kemerdekaan' && (
        <svg viewBox="0 0 180 112" className="w-full h-full" fill="none">
          <ellipse cx="90" cy="100" rx="68" ry="5.5" fill="#FFFFFF" fillOpacity="0.18" />
          {/* Tiang & Bendera Merah Putih berkibar */}
          <line x1="90" y1="96" x2="90" y2="14" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" />
          <g className="day-anim-flag">
            <path d="M92 16h38v12H92V16Z" fill="#EF4444" />
            <path d="M92 28h38v12H92V28Z" fill="#FFFFFF" />
          </g>
          {/* Orang 1 (Kiri) Hormat */}
          <g className="day-char-breathe">
            <path d="M46 78v20M58 78v20" stroke="#0F172A" strokeWidth="5" strokeLinecap="round" />
            <rect x="39" y="52" width="26" height="28" rx="8" fill="#FFFFFF" />
            <path d="M64 56l6-16" stroke="#FFFFFF" strokeWidth="4.4" strokeLinecap="round" />
            <circle cx="52" cy="39" r="9" fill="#FED7AA" />
            <path d="M43 34h18v-3a5 5 0 0 0-5-5h-8a5 5 0 0 0-5 5v3Z" fill="#DC2626" />
          </g>
          {/* Orang 2 (Kanan) Bersorak mengibarkan semangat */}
          <g className="day-char-breathe" style={{ animationDelay: '0.35s' }}>
            <path d="M122 78v20M134 78v20" stroke="#0F172A" strokeWidth="5" strokeLinecap="round" />
            <rect x="115" y="52" width="26" height="28" rx="8" fill="#EF4444" />
            <g className="day-char-cheer">
              <path d="M140 56l14-14" stroke="#EF4444" strokeWidth="4.4" strokeLinecap="round" />
              <circle cx="155" cy="41" r="3" fill="#FED7AA" />
            </g>
            <circle cx="128" cy="39" r="9" fill="#FDBA74" />
            <path d="M119 37c1-5.5 4.5-8 9-8s8 2.5 9 8c-2.5-1.8-5.5-2.2-9-2.2s-6.5.4-9 2.2Z" fill="#1E293B" />
          </g>
        </svg>
      )}

      {/* 11. TAHUN BARU MASEHI: Dua orang bersorak merayakan Tahun Baru di bawah kembang api */}
      {seasonalId === 'tahun_baru' && (
        <svg viewBox="0 0 180 112" className="w-full h-full" fill="none">
          <ellipse cx="90" cy="100" rx="68" ry="5.5" fill="#FFFFFF" fillOpacity="0.18" />
          {/* Kembang Api */}
          <g className="login-season-firework">
            <path d="M90 10v10M90 34v10M74 27h10M96 27h10M79 16l6 6M95 32l6 6M101 16l-6 6M85 32l-6 6" stroke="#FDE68A" strokeWidth="2" strokeLinecap="round" />
          </g>
          {/* Orang 1 Bersorak */}
          <g className="day-char-breathe">
            <path d="M52 78v20M64 78v20" stroke="#0F172A" strokeWidth="5" strokeLinecap="round" />
            <rect x="45" y="52" width="26" height="28" rx="8" fill="#38BDF8" />
            <g className="day-char-cheer">
              <path d="M46 56l-12-14M70 56l12-14" stroke="#38BDF8" strokeWidth="4.4" strokeLinecap="round" />
            </g>
            <circle cx="58" cy="39" r="9" fill="#FED7AA" />
          </g>
          {/* Orang 2 Bersorak */}
          <g className="day-char-breathe" style={{ animationDelay: '0.35s' }}>
            <path d="M116 78v20M128 78v20" stroke="#0F172A" strokeWidth="5" strokeLinecap="round" />
            <rect x="109" y="52" width="26" height="28" rx="8" fill="#F59E0B" />
            <g className="day-char-cheer" style={{ animationDelay: '0.25s' }}>
              <path d="M110 56l-12-14M134 56l12-14" stroke="#F59E0B" strokeWidth="4.4" strokeLinecap="round" />
            </g>
            <circle cx="122" cy="39" r="9" fill="#FDBA74" />
          </g>
        </svg>
      )}

      {/* 12. PENDIDIKAN NASIONAL (Hardiknas, Hari Guru, Pramuka, Santri, Hari Anak): Guru membimbing siswa */}
      {seasonalId === 'pendidikan_nasional' && (
        <svg viewBox="0 0 180 112" className="w-full h-full" fill="none">
          <ellipse cx="90" cy="100" rx="68" ry="5.5" fill="#FFFFFF" fillOpacity="0.18" />
          <path d="M90 14l2.4 5 5.4.8-3.9 3.8.9 5.4-4.8-2.5-4.8 2.5.9-5.4-3.9-3.8 5.4-.8L90 14Z" fill="#FDE68A" className="day-anim-twinkle" />
          {/* Guru (Kiri) membawa buku terbuka */}
          <g className="day-char-breathe">
            <path d="M52 78v20M64 78v20" stroke="#0F172A" strokeWidth="5.2" strokeLinecap="round" />
            <rect x="45" y="50" width="26" height="30" rx="8" fill="#FFFFFF" />
            <g className="day-char-point">
              <path d="M70 58l16-4" stroke="#FFFFFF" strokeWidth="4.4" strokeLinecap="round" />
              <rect x="82" y="48" width="16" height="12" rx="2" fill="#0F766E" stroke="#CCFBF1" strokeWidth="1.4" />
            </g>
            <circle cx="58" cy="37" r="9.4" fill="#FED7AA" />
            <path d="M48.5 35c1-5.8 4.8-8.2 9.5-8.2s8.5 2.4 9.5 8.2c-2.8-1.9-5.8-2.4-9.5-2.4s-6.7.5-9.5 2.4Z" fill="#1E293B" />
          </g>
          {/* Siswa (Kanan) mengangkat tangan semangat belajar */}
          <g className="day-char-breathe" style={{ animationDelay: '0.4s' }}>
            <path d="M118 82v16M128 82v16" stroke="#0F172A" strokeWidth="4.6" strokeLinecap="round" />
            <rect x="112" y="58" width="22" height="25" rx="7" fill="#CCFBF1" />
            <g className="day-char-cheer">
              <path d="M133 62l12-12" stroke="#CCFBF1" strokeWidth="4" strokeLinecap="round" />
            </g>
            <circle cx="123" cy="46" r="8.2" fill="#FDBA74" />
            <path d="M115 44c1-4.8 4-7 8-7s7 2.2 8 7c-2.2-1.5-4.8-2-8-2s-5.8.5-8 2Z" fill="#0F172A" />
          </g>
        </svg>
      )}

      {/* 13. NASIONAL LAINNYA (Kartini, Batik, Pancasila, Sumpah Pemuda, Pahlawan, Hari Ibu) */}
      {seasonalId === 'nasional_lainnya' && (
        <svg viewBox="0 0 180 112" className="w-full h-full" fill="none">
          <ellipse cx="90" cy="100" rx="68" ry="5.5" fill="#FFFFFF" fillOpacity="0.18" />
          <path d="M90 16l2.2 4.6 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5-3.6-3.5 5-.7L90 16Z" fill="#FDE68A" className="day-anim-twinkle" />
          {/* Dua figur Nusantara bergandengan & memberi salam */}
          <g className="day-char-breathe">
            <path d="M54 78v20M66 78v20" stroke="#0F172A" strokeWidth="5" strokeLinecap="round" />
            <rect x="47" y="52" width="26" height="28" rx="8" fill="#FEF3C7" stroke="#D97706" strokeWidth="1.2" />
            <path d="M72 62h18" stroke="#FDE68A" strokeWidth="4.4" strokeLinecap="round" />
            <circle cx="60" cy="39" r="9" fill="#FED7AA" />
            <path d="M51 37c1-5.5 4.5-8 9-8s8 2.5 9 8c-2.5-1.8-5.5-2.2-9-2.2s-6.5.4-9 2.2Z" fill="#1E293B" />
          </g>
          <g className="day-char-breathe" style={{ animationDelay: '0.4s' }}>
            <path d="M114 78v20M126 78v20" stroke="#0F172A" strokeWidth="5" strokeLinecap="round" />
            <rect x="107" y="52" width="26" height="28" rx="8" fill="#E0F2FE" stroke="#0284C7" strokeWidth="1.2" />
            <path d="M108 62H90" stroke="#BAE6FD" strokeWidth="4.4" strokeLinecap="round" />
            <g className="day-char-wave">
              <path d="M132 58l12-10" stroke="#E0F2FE" strokeWidth="4.4" strokeLinecap="round" />
            </g>
            <circle cx="120" cy="39" r="9" fill="#FDBA74" />
            <path d="M111 37c1-5.5 4.5-8 9-8s8 2.5 9 8c-2.5-1.8-5.5-2.2-9-2.2s-6.5.4-9 2.2Z" fill="#0F172A" />
          </g>
        </svg>
      )}

      {/* ==================== 4 ADEGAN WAKTU KERJA WITA (PAGI / SIANG / SORE / MALAM) ==================== */}

      {/* PAGI: Guru/staf berangkat semangat melambai di depan gerbang sekolah di bawah matahari terbit */}
      {!seasonalId && timeMood === 'pagi' && (
        <svg viewBox="0 0 180 112" className="w-full h-full" fill="none">
          <ellipse cx="90" cy="100" rx="68" ry="5.5" fill="#FFFFFF" fillOpacity="0.18" />
          {/* Matahari terbit cerah */}
          <g className="day-anim-sun">
            <circle cx="144" cy="26" r="11" fill="#FDE68A" />
            <path d="M144 9v4M144 39v4M127 26h4M157 26h4" stroke="#FDE68A" strokeWidth="1.8" strokeLinecap="round" />
          </g>
          {/* Siluet Gerbang Sekolah */}
          <rect x="104" y="58" width="54" height="40" rx="4" fill="#FFFFFF" fillOpacity="0.16" stroke="#E2E8F0" strokeWidth="1.5" />
          <path d="M100 58L131 40L162 58H100Z" fill="#0F766E" stroke="#CCFBF1" strokeWidth="1.5" />
          <path d="M122 98V78a9 9 0 0 1 18 0v20h-18Z" fill="#0F172A" fillOpacity="0.35" stroke="#FFFFFF" strokeWidth="1.3" />
          {/* Orang berangkat kerja pagi */}
          <g className="day-char-walk">
            <path d="M52 78l-4 20M66 78l5 20" stroke="#0F172A" strokeWidth="5.2" strokeLinecap="round" />
            <rect x="45" y="50" width="28" height="30" rx="8.5" fill="#FFFFFF" />
            <path d="M59 50v15" stroke="#0284C7" strokeWidth="2.4" strokeLinecap="round" />
            <g className="day-char-sway">
              <path d="M46 58l-9 13" stroke="#E2E8F0" strokeWidth="4.5" strokeLinecap="round" />
              <rect x="24" y="69" width="17" height="13" rx="3" fill="#0F766E" stroke="#CCFBF1" strokeWidth="1.4" />
            </g>
            <g className="day-char-wave">
              <path d="M72 56l14-14" stroke="#FFFFFF" strokeWidth="4.6" strokeLinecap="round" />
              <circle cx="87" cy="41" r="3.3" fill="#FED7AA" />
            </g>
            <g className="day-char-nod">
              <circle cx="59" cy="37" r="9.6" fill="#FED7AA" />
              <path d="M49.5 35c1-6 5-8.5 9.5-8.5s8.5 2.5 9.5 8.5c-3-2-6-2.5-9.5-2.5s-6.5.5-9.5 2.5Z" fill="#1E293B" />
              <path d="M56.5 41.5c1.5 1.3 3.5 1.3 5 0" stroke="#9A3412" strokeWidth="1.3" strokeLinecap="round" />
            </g>
          </g>
        </svg>
      )}

      {/* SIANG: Guru aktif mengajar menunjuk papan materi di bawah matahari siang */}
      {!seasonalId && timeMood === 'siang' && (
        <svg viewBox="0 0 180 112" className="w-full h-full" fill="none">
          <ellipse cx="90" cy="100" rx="68" ry="5.5" fill="#FFFFFF" fillOpacity="0.18" />
          <circle cx="28" cy="22" r="9" fill="#FDE68A" className="day-anim-float" />
          {/* Papan tulis kelas */}
          <rect x="86" y="18" width="70" height="48" rx="6" fill="#0F766E" stroke="#E2E8F0" strokeWidth="2.4" />
          <path d="M98 32h32M98 42h44M98 52h26" stroke="#CCFBF1" strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="144" cy="30" r="3.4" fill="#FDE68A" className="day-anim-spark" />
          <line x1="100" y1="66" x2="94" y2="96" stroke="#CBD5E1" strokeWidth="2.8" strokeLinecap="round" />
          <line x1="142" y1="66" x2="148" y2="96" stroke="#CBD5E1" strokeWidth="2.8" strokeLinecap="round" />
          {/* Karakter Guru mengajar */}
          <g className="day-char-breathe">
            <path d="M46 78v20M58 78v20" stroke="#0F172A" strokeWidth="5.2" strokeLinecap="round" />
            <rect x="39" y="50" width="26" height="30" rx="8.5" fill="#E0F2FE" />
            <path d="M40 58l-8 12" stroke="#BAE6FD" strokeWidth="4.4" strokeLinecap="round" />
            <rect x="24" y="66" width="13" height="11" rx="2" fill="#F59E0B" stroke="#FEF3C7" strokeWidth="1.2" />
            <g className="day-char-point">
              <path d="M64 56l20-12" stroke="#E0F2FE" strokeWidth="4.6" strokeLinecap="round" />
              <line x1="83" y1="44" x2="104" y2="34" stroke="#FDE68A" strokeWidth="2.2" strokeLinecap="round" />
            </g>
            <g className="day-char-nod">
              <circle cx="52" cy="37" r="9.4" fill="#FED7AA" />
              <path d="M42.5 35c1-6 5-8.5 9.5-8.5s8.5 2.5 9.5 8.5c-3-2-6-2.5-9.5-2.5s-6.5.5-9.5 2.5Z" fill="#1E293B" />
            </g>
          </g>
        </svg>
      )}

      {/* SORE: Orang merapikan tumpukan dokumen & jurnal di meja kerja di bawah matahari senja */}
      {!seasonalId && timeMood === 'sore' && (
        <svg viewBox="0 0 180 112" className="w-full h-full" fill="none">
          <ellipse cx="90" cy="100" rx="68" ry="5.5" fill="#FFFFFF" fillOpacity="0.18" />
          {/* Matahari senja jingga */}
          <circle cx="144" cy="44" r="13" fill="#FDBA74" opacity="0.92" className="day-anim-float" />
          <path d="M122 58h44" stroke="#FDE68A" strokeWidth="1.8" strokeLinecap="round" opacity="0.65" />
          {/* Jam dinding sore */}
          <circle cx="32" cy="26" r="11" fill="#FFFFFF" fillOpacity="0.16" stroke="#FDE68A" strokeWidth="2" />
          <path d="M32 20v6l4.5 2.5" stroke="#FDE68A" strokeWidth="1.8" strokeLinecap="round" className="day-anim-compass" />
          {/* Karakter merapikan berkas sore */}
          <g className="day-char-breathe">
            <rect x="60" y="50" width="28" height="26" rx="8.5" fill="#FEF3C7" />
            <g className="day-char-nod">
              <circle cx="74" cy="37" r="9.4" fill="#FED7AA" />
              <path d="M64.5 35c1-6 5-8.5 9.5-8.5s8.5 2.5 9.5 8.5c-3-2-6-2.5-9.5-2.5s-6.5.5-9.5 2.5Z" fill="#1E293B" />
            </g>
            <g className="day-char-pack">
              <path d="M63 60l14 8M86 60l14 6" stroke="#FDE68A" strokeWidth="4.5" strokeLinecap="round" />
              <rect x="92" y="59" width="20" height="12" rx="2.5" fill="#FFFFFF" stroke="#D97706" strokeWidth="1.4" />
            </g>
          </g>
          {/* Meja kerja */}
          <rect x="42" y="73" width="96" height="8" rx="3.5" fill="#FFFFFF" />
          <line x1="54" y1="81" x2="54" y2="98" stroke="#CBD5E1" strokeWidth="3.2" strokeLinecap="round" />
          <line x1="126" y1="81" x2="126" y2="98" stroke="#CBD5E1" strokeWidth="3.2" strokeLinecap="round" />
        </svg>
      )}

      {/* MALAM: Orang duduk santai membaca/menyiapkan materi di dekat lampu meja di bawah bulan sabit */}
      {!seasonalId && timeMood === 'malam' && (
        <svg viewBox="0 0 180 112" className="w-full h-full" fill="none">
          <ellipse cx="90" cy="100" rx="64" ry="5" fill="#FFFFFF" fillOpacity="0.14" />
          {/* Bulan sabit & bintang malam */}
          <path d="M144 38a12 12 0 0 1-13-16.5 12 12 0 1 0 17 15.2c-1.2.7-2.6 1.1-4 1.3Z" fill="#FDE68A" className="day-anim-moon" />
          <circle cx="152" cy="18" r="2.2" fill="#FFFFFF" className="day-anim-twinkle" />
          <circle cx="118" cy="24" r="1.8" fill="#BAE6FD" className="day-anim-twinkle" style={{ animationDelay: '0.7s' }} />
          {/* Lampu meja hangat */}
          <path d="M36 94V56" stroke="#CBD5E1" strokeWidth="2.8" strokeLinecap="round" />
          <path d="M24 56h24l-5-12H29l-5 12Z" fill="#FDE68A" opacity="0.92" />
          <path d="M26 56l-5 20h30l-5-20H26Z" fill="#FDE68A" fillOpacity="0.18" />
          {/* Karakter membaca santai malam */}
          <g className="day-char-breathe">
            <rect x="64" y="52" width="30" height="26" rx="9.5" fill="#E0F2FE" />
            <g className="day-char-nod">
              <circle cx="79" cy="38" r="9.4" fill="#FED7AA" />
              <path d="M69.5 36c1-6 5-8.5 9.5-8.5s8.5 2.5 9.5 8.5c-3-2-6-2.5-9.5-2.5s-6.5.5-9.5 2.5Z" fill="#1E293B" />
              <path d="M75.5 38c1 .7 2 .7 3 0M81.5 38c1 .7 2 .7 3 0" stroke="#0F172A" strokeWidth="1.3" strokeLinecap="round" />
            </g>
            {/* Buku terbuka */}
            <path d="M62 66c7-2 12 0 17 3 5-3 10-5 17-3v15c-7-2-12 0-17 3-5-3-10-5-17-3V66Z" fill="#FFFFFF" />
            <line x1="79" y1="69" x2="79" y2="84" stroke="#94A3B8" strokeWidth="1.5" />
          </g>
          <rect x="54" y="83" width="52" height="7" rx="3.5" fill="#FFFFFF" fillOpacity="0.28" />
        </svg>
      )}
    </div>
  );
}
