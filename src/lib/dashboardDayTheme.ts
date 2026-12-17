/**
 * Pure Client-Side Dashboard Day Atmosphere Resolver (0 DB Queries, Free-Tier Safe)
 *
 * Menentukan tema & animasi harian dashboard (Senin–Minggu) berdasarkan:
 * 1. Liburan panjang / di luar waktu efektif semester
 * 2. Hari libur (tanggal merah kalender, Minggu, atau Sabtu pada pola 5 hari kerja)
 * 3. Hari kegiatan khusus (Sistem Blok aktif / Kalender bertipe Kegiatan atau Ujian)
 * 4. Hari kerja normal (Senin–Jumat + Sabtu jika pola 6 hari kerja)
 */

import { resolveSkbDayInfo, type LoginSeasonalTheme } from './loginSeasonalTheme';

export type DashboardDayCategory = 'liburan' | 'libur' | 'kegiatan' | 'kerja';

export type DashboardShiftId = 'pagi' | 'siang' | 'sore' | 'pulang' | 'malam';

export type DashboardDayThemeId =
  | 'liburan'
  | 'cuti_bersama'
  | 'libur_nasional'
  | 'libur_sabtu'
  | 'libur_minggu'
  | 'kegiatan_ujian'
  | 'kegiatan_rapat'
  | 'kegiatan_rapor'
  | 'kegiatan_lomba'
  | 'kegiatan'
  | 'kerja_senin'
  | 'kerja_selasa'
  | 'kerja_rabu'
  | 'kerja_kamis'
  | 'kerja_jumat_5'
  | 'kerja_jumat_6'
  | 'kerja_sabtu_6';

export interface DashboardDayInput {
  dayName: string;
  hariSekolah?: 5 | 6;
  isLibur?: boolean;
  keteranganLibur?: string | null;
  isOutsideEffectiveSemester?: boolean;
  activeKegiatanName?: string | null;
  kalenderKegiatan?: { tipe?: string | null; keterangan?: string | null } | null;
  timeStr?: string;
  hasCheckedOut?: boolean;
  isPulangWindow?: boolean;
  witaDateStr?: string;
}

export interface DashboardDayTheme {
  id: DashboardDayThemeId;
  category: DashboardDayCategory;
  bannerClass: string;
  badgeLabel: string;
  accentTitle: string;
  workPatternLabel: string;
  shiftId?: DashboardShiftId;
  shiftLabel?: string;
  seasonalTheme?: LoginSeasonalTheme | null;
}

const SHIFT_LABELS: Record<DashboardShiftId, string> = {
  pagi: 'Shift Pagi',
  siang: 'Shift Siang',
  sore: 'Shift Sore',
  pulang: 'Absen Pulang',
  malam: 'Mode Malam',
};

export function parseWitaHour(timeStr?: string): number {
  if (!timeStr) return 8;
  const match = String(timeStr).trim().match(/^(\d{1,2})[:.]/);
  if (!match) return 8;
  const parsed = parseInt(match[1], 10);
  if (Number.isNaN(parsed) || parsed < 0 || parsed > 23) return 8;
  return parsed;
}

export function resolveDashboardShift(input: {
  timeStr?: string;
  hasCheckedOut?: boolean;
  isPulangWindow?: boolean;
}): DashboardShiftId {
  const hour = parseWitaHour(input.timeStr);

  if (input.hasCheckedOut && hour >= 4 && hour < 20) {
    return 'pulang';
  }
  if (hour >= 4 && hour < 11) {
    return 'pagi';
  }
  if (hour >= 11 && hour < 15) {
    return 'siang';
  }
  if (hour >= 15 && hour < 18) {
    return input.isPulangWindow ? 'pulang' : 'sore';
  }
  return 'malam';
}

const LIBURAN_KEYWORDS_RE =
  /liburan|libur\s+semester|cuti\s+bersama|lebaran|idul\s*fitri|idul\s*adha|natal|tahun\s+baru|kenaikan\s+kelas|akhir\s+tahun|libur\s+panjang/i;

const WEEKEND_KETERANGAN_RE =
  /hari\s+minggu|libur\s+akhir\s+pekan|libur\s+mingguan|hari\s+sabtu|5\s+hari\s+kerja|sekolah\s+5\s+hari/i;

const UJIAN_KEYWORDS_RE =
  /ujian|\bpas\b|\bpts\b|\bpat\b|\basat\b|\basas\b|sumatif|asesmen|try\s*out/i;

const RAPAT_KEYWORDS_RE =
  /rapat|workshop|\biht\b|bintek|bimtek|mgmp|sosialisasi|seminar|pelatihan|musyawarah|koordinasi|briefing/i;

const RAPOR_KEYWORDS_RE =
  /rapor|pembagian\s+rapor|pengolahan\s+nilai|penerimaan\s+rapor/i;

const LOMBA_KEYWORDS_RE =
  /class\s*meeting|\bp5\b|lomba|pramuka|pentas|ekskul|ekstrakurikuler|olimpiade|festival|porseni|upacara|peringatan|karya\s+wisata|study\s+tour/i;

const CUTI_BERSAMA_RE = /cuti\s+bersama/i;

function truncateLabel(text: string, maxLen = 28): string {
  const clean = text.trim().replace(/\s+/g, ' ');
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen - 1).trimEnd()}…`;
}

function normalizeDayName(raw: string): string {
  const s = (raw || '').trim().toLowerCase();
  if (s.startsWith('sen')) return 'Senin';
  if (s.startsWith('sel')) return 'Selasa';
  if (s.startsWith('rab')) return 'Rabu';
  if (s.startsWith('kam')) return 'Kamis';
  if (s.startsWith('jum')) return 'Jumat';
  if (s.startsWith('sab')) return 'Sabtu';
  if (s.startsWith('min') || s.startsWith('aha')) return 'Minggu';
  return 'Senin';
}

export function resolveDashboardDayTheme(input: DashboardDayInput): DashboardDayTheme {
  const skbInfo = input.witaDateStr ? resolveSkbDayInfo(input.witaDateStr) : null;
  const base = resolveBaseDashboardDayTheme(input, skbInfo);
  const hasShiftInput =
    input.timeStr !== undefined ||
    input.hasCheckedOut !== undefined ||
    input.isPulangWindow !== undefined;

  const withSeasonal: DashboardDayTheme = skbInfo
    ? { ...base, seasonalTheme: skbInfo }
    : base;

  if (!hasShiftInput) {
    return withSeasonal;
  }

  const shiftId = resolveDashboardShift({
    timeStr: input.timeStr,
    hasCheckedOut: input.hasCheckedOut,
    isPulangWindow: input.isPulangWindow,
  });

  return {
    ...withSeasonal,
    shiftId,
    shiftLabel: SHIFT_LABELS[shiftId],
  };
}

function resolveBaseDashboardDayTheme(
  input: DashboardDayInput,
  skbInfo: LoginSeasonalTheme | null
): DashboardDayTheme {
  const day = normalizeDayName(input.dayName);
  const hariSekolah: 5 | 6 = input.hariSekolah === 5 ? 5 : 6;
  const workPatternLabel = `${hariSekolah} Hari Kerja`;
  const ketLibur = (input.keteranganLibur || '').trim();
  const blokName = (input.activeKegiatanName || '').trim();
  const calTipe = (input.kalenderKegiatan?.tipe || '').trim();
  const calKet = (input.kalenderKegiatan?.keterangan || '').trim();
  const calTipeLower = calTipe.toLowerCase();
  const hasKalenderKegiatan = Boolean(
    (calTipe || calKet) &&
      !calTipeLower.includes('libur') &&
      calTipeLower !== 'masuk' &&
      calTipeLower !== 'efektif'
  );
  const hasExplicitActivity = Boolean(blokName || hasKalenderKegiatan);

  // 1a. PRIORITAS 1a: Cuti Bersama SKB 3 Menteri (explicit SKB atau teks kalender "Cuti Bersama")
  if (!hasExplicitActivity && (skbInfo?.isCutiBersama || (input.isLibur && CUTI_BERSAMA_RE.test(ketLibur)))) {
    const label = ketLibur && CUTI_BERSAMA_RE.test(ketLibur)
      ? truncateLabel(ketLibur, 26)
      : skbInfo?.title
      ? truncateLabel(skbInfo.title, 26)
      : 'Cuti Bersama · SKB';
    return {
      id: 'cuti_bersama',
      category: 'libur',
      bannerClass: 'day-theme-cuti-bersama',
      badgeLabel: label,
      accentTitle: 'Cuti Bersama SKB',
      workPatternLabel,
    };
  }

  // 1b. PRIORITAS 1b: Liburan Panjang / Liburan Semester (jangan menimpa hari Kegiatan / Sistem Blok aktif)
  if ((input.isOutsideEffectiveSemester && !hasExplicitActivity) || (input.isLibur && LIBURAN_KEYWORDS_RE.test(ketLibur))) {
    const label = input.isOutsideEffectiveSemester && (!input.isLibur || !LIBURAN_KEYWORDS_RE.test(ketLibur))
      ? 'Liburan Semester'
      : `Liburan · ${truncateLabel(ketLibur, 22)}`;
    return {
      id: 'liburan',
      category: 'liburan',
      bannerClass: 'day-theme-liburan',
      badgeLabel: label,
      accentTitle: 'Suasana Liburan',
      workPatternLabel,
    };
  }

  // 2. PRIORITAS 2: Hari Libur (Tanggal Merah Kalender vs Akhir Pekan Sabtu 5-Hari vs Minggu)
  const hasNamedCalendarHoliday = Boolean(input.isLibur && ketLibur && !WEEKEND_KETERANGAN_RE.test(ketLibur));

  if (hasNamedCalendarHoliday) {
    return {
      id: 'libur_nasional',
      category: 'libur',
      bannerClass: 'day-theme-libur-nasional',
      badgeLabel: `Hari Libur · ${truncateLabel(ketLibur, 22)}`,
      accentTitle: 'Hari Libur',
      workPatternLabel,
    };
  }

  if (day === 'Minggu') {
    return {
      id: 'libur_minggu',
      category: 'libur',
      bannerClass: 'day-theme-libur-minggu',
      badgeLabel: 'Hari Minggu · Libur Akhir Pekan',
      accentTitle: 'Minggu Istirahat',
      workPatternLabel,
    };
  }

  if (day === 'Sabtu' && hariSekolah === 5) {
    return {
      id: 'libur_sabtu',
      category: 'libur',
      bannerClass: 'day-theme-libur-sabtu',
      badgeLabel: '5 Hari Kerja · Sabtu Libur',
      accentTitle: 'Sabtu Santai',
      workPatternLabel,
    };
  }

  if (input.isLibur) {
    return {
      id: 'libur_nasional',
      category: 'libur',
      bannerClass: 'day-theme-libur-nasional',
      badgeLabel: ketLibur ? `Hari Libur · ${truncateLabel(ketLibur, 22)}` : 'Hari Libur',
      accentTitle: 'Hari Libur',
      workPatternLabel,
    };
  }

  // 3. PRIORITAS 3: Hari Kegiatan Khusus (Sistem Blok / Agenda Kalender Kegiatan, Ujian, Rapat, Rapor, Lomba)
  if (hasExplicitActivity) {
    const kegiatanLabel = blokName || calKet || calTipe || 'Kegiatan Sekolah';
    const combinedText = `${kegiatanLabel} ${calTipe}`;
    if (UJIAN_KEYWORDS_RE.test(combinedText)) {
      return {
        id: 'kegiatan_ujian',
        category: 'kegiatan',
        bannerClass: 'day-theme-kegiatan-ujian',
        badgeLabel: `Agenda Ujian · ${truncateLabel(kegiatanLabel, 22)}`,
        accentTitle: 'Hari Ujian & Asesmen',
        workPatternLabel,
      };
    }
    if (RAPOR_KEYWORDS_RE.test(combinedText)) {
      return {
        id: 'kegiatan_rapor',
        category: 'kegiatan',
        bannerClass: 'day-theme-kegiatan-rapor',
        badgeLabel: `Agenda Rapor · ${truncateLabel(kegiatanLabel, 22)}`,
        accentTitle: 'Hari Pengolahan & Pembagian Rapor',
        workPatternLabel,
      };
    }
    if (RAPAT_KEYWORDS_RE.test(combinedText)) {
      return {
        id: 'kegiatan_rapat',
        category: 'kegiatan',
        bannerClass: 'day-theme-kegiatan-rapat',
        badgeLabel: `Agenda Rapat · ${truncateLabel(kegiatanLabel, 22)}`,
        accentTitle: 'Hari Rapat & Pengembangan',
        workPatternLabel,
      };
    }
    if (LOMBA_KEYWORDS_RE.test(combinedText)) {
      return {
        id: 'kegiatan_lomba',
        category: 'kegiatan',
        bannerClass: 'day-theme-kegiatan-lomba',
        badgeLabel: `Kegiatan · ${truncateLabel(kegiatanLabel, 22)}`,
        accentTitle: 'Hari Kegiatan & Apresiasi Sekolah',
        workPatternLabel,
      };
    }
    return {
      id: 'kegiatan',
      category: 'kegiatan',
      bannerClass: 'day-theme-kegiatan',
      badgeLabel: `Hari Kegiatan · ${truncateLabel(kegiatanLabel, 22)}`,
      accentTitle: 'Hari Kegiatan Sekolah',
      workPatternLabel,
    };
  }

  // 4. PRIORITAS 4: Hari Kerja Normal (Senin–Jumat + Sabtu untuk 6 Hari Kerja)
  switch (day) {
    case 'Senin':
      return {
        id: 'kerja_senin',
        category: 'kerja',
        bannerClass: 'day-theme-kerja-senin',
        badgeLabel: `${workPatternLabel} · Senin Semangat`,
        accentTitle: 'Senin Semangat Baru',
        workPatternLabel,
      };
    case 'Selasa':
      return {
        id: 'kerja_selasa',
        category: 'kerja',
        bannerClass: 'day-theme-kerja-selasa',
        badgeLabel: `${workPatternLabel} · Selasa Fokus`,
        accentTitle: 'Selasa Fokus KBM',
        workPatternLabel,
      };
    case 'Rabu':
      return {
        id: 'kerja_rabu',
        category: 'kerja',
        bannerClass: 'day-theme-kerja-rabu',
        badgeLabel: `${workPatternLabel} · Rabu Ritme`,
        accentTitle: 'Rabu Ritme Tengah Pekan',
        workPatternLabel,
      };
    case 'Kamis':
      return {
        id: 'kerja_kamis',
        category: 'kerja',
        bannerClass: 'day-theme-kerja-kamis',
        badgeLabel: `${workPatternLabel} · Kamis Progres`,
        accentTitle: 'Kamis Kolaborasi & Progres',
        workPatternLabel,
      };
    case 'Jumat':
      if (hariSekolah === 5) {
        return {
          id: 'kerja_jumat_5',
          category: 'kerja',
          bannerClass: 'day-theme-kerja-jumat-5',
          badgeLabel: '5 Hari Kerja · Jumat Penutup Pekan',
          accentTitle: 'Jumat Penutup Pekan',
          workPatternLabel,
        };
      }
      return {
        id: 'kerja_jumat_6',
        category: 'kerja',
        bannerClass: 'day-theme-kerja-jumat-6',
        badgeLabel: '6 Hari Kerja · Jumat Berkah',
        accentTitle: 'Jumat Berkah Produktif',
        workPatternLabel,
      };
    case 'Sabtu':
      return {
        id: 'kerja_sabtu_6',
        category: 'kerja',
        bannerClass: 'day-theme-kerja-sabtu-6',
        badgeLabel: '6 Hari Kerja · Sabtu Produktif',
        accentTitle: 'Sabtu Penutup Pekan',
        workPatternLabel,
      };
    default:
      return {
        id: 'kerja_senin',
        category: 'kerja',
        bannerClass: 'day-theme-kerja-senin',
        badgeLabel: `${workPatternLabel} · Hari Kerja`,
        accentTitle: 'Hari Kerja Efektif',
        workPatternLabel,
      };
  }
}
