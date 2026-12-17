/**
 * Pure Client-Side Indonesian Holiday & Seasonal Month Resolver for Login Screen
 * (0 DB Queries, 0 Network Calls, 0 Console Logs, 0 External Dependencies — Free-Tier Safe)
 *
 * Menentukan efek animasi & suasana halaman login berdasarkan tanggal WITA (YYYY-MM-DD):
 * - Hari besar Islam & bulan terkait (Ramadan, Idul Fitri/Syawal, Idul Adha/Dzulhijjah,
 *   Tahun Baru Islam/Muharram, Maulid Nabi/Rabiul Awal, Isra Mi'raj/Rajab)
 * - Hari besar Kristen/Katolik & masa terkait (Masa Adven/Desember, Natal, Jumat Agung,
 *   Paskah, Kenaikan Yesus Kristus)
 * - Hari besar Hindu (Hari Suci Nyepi / Tahun Baru Saka)
 * - Hari besar Buddha (Hari Raya Waisak)
 * - Hari besar Konghucu & budaya Tionghoa-Indonesia (Tahun Baru Imlek & Cap Go Meh)
 * - Hari besar Nasional & Pendidikan Indonesia (Tahun Baru Masehi, Hari Kartini, Hari Buruh,
 *   Hardiknas, Harkitnas, Hari Lahir Pancasila, Bulan Kemerdekaan & HUT RI, Hari Kesaktian
 *   Pancasila, Hari Batik, Sumpah Pemuda, Hari Pahlawan, Hari Guru Nasional, Hari Ibu)
 */

import { getWitaDateStr } from './wita';

export type LoginSeasonalCategory =
  | 'islam'
  | 'kristen'
  | 'hindu'
  | 'buddha'
  | 'konghucu'
  | 'nasional'
  | 'pendidikan';

export type LoginSeasonalEffectId =
  | 'ramadan'
  | 'idul_fitri'
  | 'idul_adha'
  | 'tahun_baru_islam'
  | 'maulid_isra'
  | 'natal'
  | 'paskah'
  | 'nyepi'
  | 'waisak'
  | 'imlek'
  | 'kemerdekaan'
  | 'tahun_baru'
  | 'pendidikan_nasional'
  | 'nasional_lainnya';

export interface LoginSeasonalTheme {
  id: LoginSeasonalEffectId;
  category: LoginSeasonalCategory;
  title: string;
  badgeLabel: string;
  subtitle: string;
  bannerClass: string;
  isPeakDay: boolean;
  isCutiBersama?: boolean;
  isSkbOfficial?: boolean;
}

export interface SkbCutiBersamaEntry {
  date: string;
  label: string;
  effectId: LoginSeasonalEffectId;
  category: LoginSeasonalCategory;
  bannerClass: string;
}

interface SkbYearHolidays {
  israMiraj: string[];
  imlek: string;
  nyepi: string;
  idulFitri: [string, string];
  waisak: string;
  idulAdha: string;
  tahunBaruIslam: string;
  maulidNabi: string;
  cutiBersama: SkbCutiBersamaEntry[];
}

// Tabel tanggal resmi SKB 3 Menteri (2025–2030) untuk Libur Nasional bergerak & Cuti Bersama Indonesia.
// Untuk tahun di luar rentang ini, resolver otomatis fallback ke Intl Hijri/Chinese & algoritma Easter.
const SKB_HOLIDAYS: Record<number, SkbYearHolidays> = {
  2025: {
    israMiraj: ['2025-01-27'],
    imlek: '2025-01-29',
    nyepi: '2025-03-29',
    idulFitri: ['2025-03-31', '2025-04-01'],
    waisak: '2025-05-12',
    idulAdha: '2025-06-06',
    tahunBaruIslam: '2025-06-27',
    maulidNabi: '2025-09-05',
    cutiBersama: [
      { date: '2025-01-28', label: 'Cuti Bersama Imlek', effectId: 'imlek', category: 'konghucu', bannerClass: 'login-season-imlek' },
      { date: '2025-03-28', label: 'Cuti Bersama Nyepi', effectId: 'nyepi', category: 'hindu', bannerClass: 'login-season-nyepi' },
      { date: '2025-04-02', label: 'Cuti Bersama Idul Fitri', effectId: 'idul_fitri', category: 'islam', bannerClass: 'login-season-idul-fitri' },
      { date: '2025-04-03', label: 'Cuti Bersama Idul Fitri', effectId: 'idul_fitri', category: 'islam', bannerClass: 'login-season-idul-fitri' },
      { date: '2025-04-04', label: 'Cuti Bersama Idul Fitri', effectId: 'idul_fitri', category: 'islam', bannerClass: 'login-season-idul-fitri' },
      { date: '2025-04-07', label: 'Cuti Bersama Idul Fitri', effectId: 'idul_fitri', category: 'islam', bannerClass: 'login-season-idul-fitri' },
      { date: '2025-05-13', label: 'Cuti Bersama Waisak', effectId: 'waisak', category: 'buddha', bannerClass: 'login-season-waisak' },
      { date: '2025-05-30', label: 'Cuti Bersama Kenaikan Yesus Kristus', effectId: 'paskah', category: 'kristen', bannerClass: 'login-season-paskah' },
      { date: '2025-06-09', label: 'Cuti Bersama Idul Adha', effectId: 'idul_adha', category: 'islam', bannerClass: 'login-season-idul-adha' },
      { date: '2025-12-26', label: 'Cuti Bersama Natal', effectId: 'natal', category: 'kristen', bannerClass: 'login-season-natal' },
    ],
  },
  2026: {
    israMiraj: ['2026-01-16'],
    imlek: '2026-02-17',
    nyepi: '2026-03-19',
    idulFitri: ['2026-03-21', '2026-03-22'],
    waisak: '2026-05-31',
    idulAdha: '2026-05-27',
    tahunBaruIslam: '2026-06-16',
    maulidNabi: '2026-08-25',
    cutiBersama: [
      { date: '2026-02-16', label: 'Cuti Bersama Imlek', effectId: 'imlek', category: 'konghucu', bannerClass: 'login-season-imlek' },
      { date: '2026-03-18', label: 'Cuti Bersama Nyepi', effectId: 'nyepi', category: 'hindu', bannerClass: 'login-season-nyepi' },
      { date: '2026-03-20', label: 'Cuti Bersama Idul Fitri', effectId: 'idul_fitri', category: 'islam', bannerClass: 'login-season-idul-fitri' },
      { date: '2026-03-23', label: 'Cuti Bersama Idul Fitri', effectId: 'idul_fitri', category: 'islam', bannerClass: 'login-season-idul-fitri' },
      { date: '2026-03-24', label: 'Cuti Bersama Idul Fitri', effectId: 'idul_fitri', category: 'islam', bannerClass: 'login-season-idul-fitri' },
      { date: '2026-05-15', label: 'Cuti Bersama Kenaikan Yesus Kristus', effectId: 'paskah', category: 'kristen', bannerClass: 'login-season-paskah' },
      { date: '2026-05-28', label: 'Cuti Bersama Idul Adha', effectId: 'idul_adha', category: 'islam', bannerClass: 'login-season-idul-adha' },
      { date: '2026-12-24', label: 'Cuti Bersama Natal', effectId: 'natal', category: 'kristen', bannerClass: 'login-season-natal' },
    ],
  },
  2027: {
    israMiraj: ['2027-01-05', '2027-12-26'],
    imlek: '2027-02-06',
    nyepi: '2027-03-08',
    idulFitri: ['2027-03-10', '2027-03-11'],
    waisak: '2027-05-20',
    idulAdha: '2027-05-17',
    tahunBaruIslam: '2027-06-06',
    maulidNabi: '2027-08-15',
    cutiBersama: [
      { date: '2027-02-05', label: 'Cuti Bersama Imlek', effectId: 'imlek', category: 'konghucu', bannerClass: 'login-season-imlek' },
      { date: '2027-03-09', label: 'Cuti Bersama Nyepi', effectId: 'nyepi', category: 'hindu', bannerClass: 'login-season-nyepi' },
      { date: '2027-03-12', label: 'Cuti Bersama Idul Fitri', effectId: 'idul_fitri', category: 'islam', bannerClass: 'login-season-idul-fitri' },
      { date: '2027-05-18', label: 'Cuti Bersama Idul Adha', effectId: 'idul_adha', category: 'islam', bannerClass: 'login-season-idul-adha' },
      { date: '2027-12-24', label: 'Cuti Bersama Natal', effectId: 'natal', category: 'kristen', bannerClass: 'login-season-natal' },
    ],
  },
  2028: {
    israMiraj: ['2028-12-14'],
    imlek: '2028-01-26',
    nyepi: '2028-03-26',
    idulFitri: ['2028-02-27', '2028-02-28'],
    waisak: '2028-05-09',
    idulAdha: '2028-05-05',
    tahunBaruIslam: '2028-05-25',
    maulidNabi: '2028-08-03',
    cutiBersama: [
      { date: '2028-01-25', label: 'Cuti Bersama Imlek', effectId: 'imlek', category: 'konghucu', bannerClass: 'login-season-imlek' },
      { date: '2028-02-29', label: 'Cuti Bersama Idul Fitri', effectId: 'idul_fitri', category: 'islam', bannerClass: 'login-season-idul-fitri' },
      { date: '2028-03-01', label: 'Cuti Bersama Idul Fitri', effectId: 'idul_fitri', category: 'islam', bannerClass: 'login-season-idul-fitri' },
      { date: '2028-12-26', label: 'Cuti Bersama Natal', effectId: 'natal', category: 'kristen', bannerClass: 'login-season-natal' },
    ],
  },
  2029: {
    israMiraj: ['2029-12-03'],
    imlek: '2029-02-13',
    nyepi: '2029-03-15',
    idulFitri: ['2029-02-15', '2029-02-16'],
    waisak: '2029-05-27',
    idulAdha: '2029-04-24',
    tahunBaruIslam: '2029-05-15',
    maulidNabi: '2029-07-24',
    cutiBersama: [
      { date: '2029-02-12', label: 'Cuti Bersama Imlek', effectId: 'imlek', category: 'konghucu', bannerClass: 'login-season-imlek' },
      { date: '2029-02-14', label: 'Cuti Bersama Idul Fitri', effectId: 'idul_fitri', category: 'islam', bannerClass: 'login-season-idul-fitri' },
      { date: '2029-12-24', label: 'Cuti Bersama Natal', effectId: 'natal', category: 'kristen', bannerClass: 'login-season-natal' },
    ],
  },
  2030: {
    israMiraj: ['2030-11-23'],
    imlek: '2030-02-03',
    nyepi: '2030-03-05',
    idulFitri: ['2030-02-05', '2030-02-06'],
    waisak: '2030-05-17',
    idulAdha: '2030-04-13',
    tahunBaruIslam: '2030-05-04',
    maulidNabi: '2030-07-13',
    cutiBersama: [
      { date: '2030-02-04', label: 'Cuti Bersama Imlek & Idul Fitri', effectId: 'idul_fitri', category: 'islam', bannerClass: 'login-season-idul-fitri' },
      { date: '2030-02-07', label: 'Cuti Bersama Idul Fitri', effectId: 'idul_fitri', category: 'islam', bannerClass: 'login-season-idul-fitri' },
      { date: '2030-12-26', label: 'Cuti Bersama Natal', effectId: 'natal', category: 'kristen', bannerClass: 'login-season-natal' },
    ],
  },
};

function parseYmd(dateStr: string): { year: number; month: number; day: number } | null {
  const match = String(dateStr || '').trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return null;
  const year = parseInt(match[1], 10);
  const month = parseInt(match[2], 10);
  const day = parseInt(match[3], 10);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return { year, month, day };
}

function toUtcDayNumber(dateStr: string): number {
  const p = parseYmd(dateStr);
  if (!p) return 0;
  return Math.floor(Date.UTC(p.year, p.month - 1, p.day) / 86_400_000);
}

function diffDays(dateA: string, dateB: string): number {
  return toUtcDayNumber(dateA) - toUtcDayNumber(dateB);
}

function formatYmd(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function addDays(dateStr: string, offset: number): string {
  const p = parseYmd(dateStr);
  if (!p) return dateStr;
  const d = new Date(Date.UTC(p.year, p.month - 1, p.day + offset));
  return formatYmd(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
}

/**
 * Algoritma Meeus/Jones/Butcher untuk menentukan tanggal Minggu Paskah (Gregorian) semua tahun.
 */
function getEasterSundayYmd(year: number): string {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return formatYmd(year, month, day);
}

interface CalendarParts {
  year: number;
  month: number;
  day: number;
}

function getHijriParts(dateStr: string): CalendarParts | null {
  try {
    const d = new Date(`${dateStr}T12:00:00+08:00`);
    if (isNaN(d.getTime())) return null;
    const parts = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', {
      timeZone: 'Asia/Makassar',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
    }).formatToParts(d);
    const year = parseInt(parts.find((p) => p.type === 'year')?.value || '', 10);
    const month = parseInt(parts.find((p) => p.type === 'month')?.value || '', 10);
    const day = parseInt(parts.find((p) => p.type === 'day')?.value || '', 10);
    if (Number.isNaN(year) || Number.isNaN(month) || Number.isNaN(day)) return null;
    return { year, month, day };
  } catch {
    return null;
  }
}

function getChineseLunarParts(dateStr: string): { month: number; day: number } | null {
  try {
    const d = new Date(`${dateStr}T12:00:00+08:00`);
    if (isNaN(d.getTime())) return null;
    const parts = new Intl.DateTimeFormat('en-u-ca-chinese', {
      timeZone: 'Asia/Makassar',
      month: 'numeric',
      day: 'numeric',
    }).formatToParts(d);
    const monthStr = parts.find((p) => p.type === 'month')?.value || '';
    const dayStr = parts.find((p) => p.type === 'day')?.value || '';
    const month = parseInt(monthStr.replace(/\D/g, ''), 10);
    const day = parseInt(dayStr.replace(/\D/g, ''), 10);
    if (Number.isNaN(month) || Number.isNaN(day)) return null;
    return { month, day };
  } catch {
    return null;
  }
}

function resolvePeakReligiousOrNational(dateStr: string, year: number, month: number, day: number): LoginSeasonalTheme | null {
  const skb = SKB_HOLIDAYS[year];
  const hijri = getHijriParts(dateStr);
  const hijriYearSuffix = hijri ? ` ${hijri.year} H` : '';

  // 1. Hari Raya Idul Fitri (Puncak 1–2 Syawal)
  if (skb && (dateStr === skb.idulFitri[0] || dateStr === skb.idulFitri[1])) {
    return {
      id: 'idul_fitri',
      category: 'islam',
      title: `Selamat Hari Raya Idul Fitri${hijriYearSuffix}`,
      badgeLabel: `Idul Fitri${hijriYearSuffix}`,
      subtitle: 'Mohon maaf lahir dan batin · Kembali ke fitrah',
      bannerClass: 'login-season-idul-fitri',
      isPeakDay: true,
    };
  }
  if (!skb && hijri && hijri.month === 10 && (hijri.day === 1 || hijri.day === 2)) {
    return {
      id: 'idul_fitri',
      category: 'islam',
      title: `Selamat Hari Raya Idul Fitri${hijriYearSuffix}`,
      badgeLabel: `Idul Fitri${hijriYearSuffix}`,
      subtitle: 'Mohon maaf lahir dan batin · Kembali ke fitrah',
      bannerClass: 'login-season-idul-fitri',
      isPeakDay: true,
    };
  }

  // 2. Hari Raya Idul Adha (Puncak 10 Dzulhijjah)
  if ((skb && dateStr === skb.idulAdha) || (!skb && hijri && hijri.month === 12 && hijri.day === 10)) {
    return {
      id: 'idul_adha',
      category: 'islam',
      title: `Selamat Hari Raya Idul Adha${hijriYearSuffix}`,
      badgeLabel: `Idul Adha${hijriYearSuffix}`,
      subtitle: 'Semangat keikhlasan, kepedulian, dan kebersamaan',
      bannerClass: 'login-season-idul-adha',
      isPeakDay: true,
    };
  }

  // 3. Tahun Baru Islam (1 Muharram)
  if ((skb && dateStr === skb.tahunBaruIslam) || (!skb && hijri && hijri.month === 1 && hijri.day === 1)) {
    return {
      id: 'tahun_baru_islam',
      category: 'islam',
      title: `Selamat Tahun Baru Islam${hijriYearSuffix}`,
      badgeLabel: `1 Muharram${hijriYearSuffix}`,
      subtitle: 'Langkah baru penuh keberkahan dan semangat hijrah',
      bannerClass: 'login-season-muharram',
      isPeakDay: true,
    };
  }

  // 4. Maulid Nabi Muhammad SAW (12 Rabiul Awal)
  if ((skb && dateStr === skb.maulidNabi) || (!skb && hijri && hijri.month === 3 && hijri.day === 12)) {
    return {
      id: 'maulid_isra',
      category: 'islam',
      title: 'Memperingati Maulid Nabi Muhammad SAW',
      badgeLabel: 'Maulid Nabi SAW',
      subtitle: 'Meneladani akhlak mulia dalam dunia pendidikan',
      bannerClass: 'login-season-ramadan',
      isPeakDay: true,
    };
  }

  // 5. Isra Mi'raj Nabi Muhammad SAW (27 Rajab)
  if ((skb && skb.israMiraj.includes(dateStr)) || (!skb && hijri && hijri.month === 7 && hijri.day === 27)) {
    return {
      id: 'maulid_isra',
      category: 'islam',
      title: "Memperingati Isra Mi'raj Nabi Muhammad SAW",
      badgeLabel: "Isra Mi'raj",
      subtitle: 'Hikmah perjalanan spiritual dan keteguhan ibadah',
      bannerClass: 'login-season-muharram',
      isPeakDay: true,
    };
  }

  // 6. Hari Raya Natal (Puncak 25 Desember; 24/26 dicek Cuti Bersama SKB terlebih dahulu)
  if (month === 12 && day === 25) {
    return {
      id: 'natal',
      category: 'kristen',
      title: 'Selamat Hari Raya Natal',
      badgeLabel: 'Hari Raya Natal',
      subtitle: 'Damai sejahtera, kasih, dan sukacita bagi semua',
      bannerClass: 'login-season-natal',
      isPeakDay: true,
      isSkbOfficial: true,
    };
  }

  // 6b. Cuti Bersama Resmi SKB 3 Menteri
  if (skb) {
    const cuti = skb.cutiBersama.find((c) => c.date === dateStr);
    if (cuti) {
      return {
        id: cuti.effectId,
        category: cuti.category,
        title: cuti.label,
        badgeLabel: `${cuti.label} · SKB`,
        subtitle: 'Cuti bersama nasional sesuai SKB 3 Menteri',
        bannerClass: cuti.bannerClass,
        isPeakDay: false,
        isCutiBersama: true,
        isSkbOfficial: true,
      };
    }
  }

  // 6c. Malam Natal / Pasca Natal non-Cuti Bersama (24 & 26 Desember)
  if (month === 12 && (day === 24 || day === 26)) {
    return {
      id: 'natal',
      category: 'kristen',
      title: 'Selamat Hari Raya Natal',
      badgeLabel: 'Suasana Natal',
      subtitle: 'Damai sejahtera, kasih, dan sukacita bagi semua',
      bannerClass: 'login-season-natal',
      isPeakDay: true,
    };
  }

  // 7. Wafat Yesus Kristus (Jumat Agung), Paskah, & Kenaikan Yesus Kristus
  const easterYmd = getEasterSundayYmd(year);
  const goodFridayYmd = addDays(easterYmd, -2);
  const holySaturdayYmd = addDays(easterYmd, -1);
  const ascensionYmd = addDays(easterYmd, 39);

  if (dateStr === goodFridayYmd) {
    return {
      id: 'paskah',
      category: 'kristen',
      title: 'Memperingati Wafat Yesus Kristus',
      badgeLabel: 'Jumat Agung',
      subtitle: 'Refleksi kasih, pengorbanan, dan kedamaian',
      bannerClass: 'login-season-paskah',
      isPeakDay: true,
    };
  }
  if (dateStr === holySaturdayYmd || dateStr === easterYmd) {
    return {
      id: 'paskah',
      category: 'kristen',
      title: 'Selamat Hari Paskah',
      badgeLabel: 'Hari Paskah',
      subtitle: 'Kebangkitan membawa harapan dan terang baru',
      bannerClass: 'login-season-paskah',
      isPeakDay: true,
    };
  }
  if (dateStr === ascensionYmd) {
    return {
      id: 'paskah',
      category: 'kristen',
      title: 'Memperingati Kenaikan Yesus Kristus',
      badgeLabel: 'Kenaikan Yesus Kristus',
      subtitle: 'Damai dan pengharapan yang meneguhkan',
      bannerClass: 'login-season-paskah',
      isPeakDay: true,
    };
  }

  // 8. Hari Suci Nyepi (Tahun Baru Saka)
  if (skb && dateStr === skb.nyepi) {
    const sakaYear = year - 78;
    return {
      id: 'nyepi',
      category: 'hindu',
      title: `Selamat Hari Suci Nyepi · Saka ${sakaYear}`,
      badgeLabel: `Hari Suci Nyepi ${sakaYear}`,
      subtitle: 'Keheningan Catur Brata Penyepian menuju harmoni',
      bannerClass: 'login-season-nyepi',
      isPeakDay: true,
    };
  }

  // 9. Hari Raya Waisak
  if (skb && dateStr === skb.waisak) {
    const buddhistEra = year + 544;
    return {
      id: 'waisak',
      category: 'buddha',
      title: `Selamat Hari Raya Waisak ${buddhistEra} BE`,
      badgeLabel: `Hari Raya Waisak`,
      subtitle: 'Cahaya welas asih, kebijaksanaan, dan kedamaian',
      bannerClass: 'login-season-waisak',
      isPeakDay: true,
    };
  }

  // 10. Tahun Baru Imlek (Puncak)
  const lunar = getChineseLunarParts(dateStr);
  if ((skb && dateStr === skb.imlek) || (!skb && lunar && lunar.month === 1 && lunar.day === 1)) {
    const kongziliYear = year + 551;
    return {
      id: 'imlek',
      category: 'konghucu',
      title: `Selamat Tahun Baru Imlek ${kongziliYear}`,
      badgeLabel: `Tahun Baru Imlek`,
      subtitle: 'Gong Xi Fa Cai · Semoga penuh keberkahan dan harmoni',
      bannerClass: 'login-season-imlek',
      isPeakDay: true,
    };
  }

  // 11. Hari Besar Nasional & Pendidikan (Tanggal Tetap Kalender Indonesia)
  if (month === 1 && day >= 1 && day <= 3) {
    return {
      id: 'tahun_baru',
      category: 'nasional',
      title: `Selamat Tahun Baru ${year}`,
      badgeLabel: `Tahun Baru ${year}`,
      subtitle: 'Awali tahun dengan semangat baru dan kolaborasi terbaik',
      bannerClass: 'login-season-tahun-baru',
      isPeakDay: day === 1,
    };
  }
  if (month === 4 && day === 21) {
    return {
      id: 'nasional_lainnya',
      category: 'nasional',
      title: 'Selamat Hari Kartini',
      badgeLabel: 'Hari Kartini · 21 Apr',
      subtitle: 'Habis gelap terbitlah terang · Semangat emansipasi dan pendidikan',
      bannerClass: 'login-season-nasional',
      isPeakDay: true,
    };
  }
  if (month === 5 && day === 1) {
    return {
      id: 'nasional_lainnya',
      category: 'nasional',
      title: 'Selamat Hari Buruh Internasional',
      badgeLabel: 'Hari Buruh · 1 Mei',
      subtitle: 'Apresiasi dedikasi dan karya insan pekerja Indonesia',
      bannerClass: 'login-season-nasional',
      isPeakDay: true,
    };
  }
  if (month === 5 && day === 2) {
    return {
      id: 'pendidikan_nasional',
      category: 'pendidikan',
      title: 'Selamat Hari Pendidikan Nasional',
      badgeLabel: 'Hardiknas · 2 Mei',
      subtitle: 'Ing ngarsa sung tulada · Memajukan pendidikan Indonesia',
      bannerClass: 'login-season-pendidikan',
      isPeakDay: true,
    };
  }
  if (month === 5 && day === 20) {
    return {
      id: 'nasional_lainnya',
      category: 'nasional',
      title: 'Hari Kebangkitan Nasional',
      badgeLabel: 'Harkitnas · 20 Mei',
      subtitle: 'Bangkit bersama membangun peradaban bangsa',
      bannerClass: 'login-season-kemerdekaan',
      isPeakDay: true,
    };
  }
  if (month === 6 && day === 1) {
    return {
      id: 'nasional_lainnya',
      category: 'nasional',
      title: 'Selamat Hari Lahir Pancasila',
      badgeLabel: 'Hari Lahir Pancasila',
      subtitle: 'Meneguhkan nilai persatuan dan gotong royong',
      bannerClass: 'login-season-kemerdekaan',
      isPeakDay: true,
    };
  }
  if (month === 7 && day === 23) {
    return {
      id: 'pendidikan_nasional',
      category: 'pendidikan',
      title: 'Selamat Hari Anak Nasional',
      badgeLabel: 'Hari Anak Nasional · 23 Jul',
      subtitle: 'Anak terlindungi, Indonesia maju · Sekolah ramah anak',
      bannerClass: 'login-season-pendidikan',
      isPeakDay: true,
    };
  }
  if (month === 8 && day === 14) {
    return {
      id: 'pendidikan_nasional',
      category: 'pendidikan',
      title: 'Selamat Hari Pramuka',
      badgeLabel: 'Hari Pramuka · 14 Agt',
      subtitle: 'Satyaku kudarmakan, darmaku kubaktikan untuk negeri',
      bannerClass: 'login-season-pendidikan',
      isPeakDay: true,
    };
  }
  if (month === 8 && day >= 15 && day <= 18) {
    const hutKe = year - 1945;
    return {
      id: 'kemerdekaan',
      category: 'nasional',
      title: `Dirgahayu HUT ke-${hutKe} Kemerdekaan RI`,
      badgeLabel: `HUT ke-${hutKe} RI · 17 Agt`,
      subtitle: 'Merah Putih berkibar · Terus melaju untuk Indonesia maju',
      bannerClass: 'login-season-kemerdekaan',
      isPeakDay: true,
      isSkbOfficial: day === 17,
    };
  }
  if (month === 10 && day === 22) {
    return {
      id: 'pendidikan_nasional',
      category: 'pendidikan',
      title: 'Selamat Hari Santri Nasional',
      badgeLabel: 'Hari Santri · 22 Okt',
      subtitle: 'Meneladani semangat keilmuan, akhlak, dan kebangsaan',
      bannerClass: 'login-season-pendidikan',
      isPeakDay: true,
    };
  }
  if (month === 10 && day === 1) {
    return {
      id: 'nasional_lainnya',
      category: 'nasional',
      title: 'Hari Kesaktian Pancasila',
      badgeLabel: 'Kesaktian Pancasila',
      subtitle: 'Menjaga teguh ideologi dan keutuhan bangsa',
      bannerClass: 'login-season-kemerdekaan',
      isPeakDay: true,
    };
  }
  if (month === 10 && day === 2) {
    return {
      id: 'nasional_lainnya',
      category: 'nasional',
      title: 'Selamat Hari Batik Nasional',
      badgeLabel: 'Hari Batik Nasional',
      subtitle: 'Bangga merawat warisan budaya luhur Nusantara',
      bannerClass: 'login-season-nasional',
      isPeakDay: true,
    };
  }
  if (month === 10 && day === 28) {
    return {
      id: 'nasional_lainnya',
      category: 'nasional',
      title: 'Selamat Hari Sumpah Pemuda',
      badgeLabel: 'Sumpah Pemuda · 28 Okt',
      subtitle: 'Satu nusa, satu bangsa, satu bahasa Indonesia',
      bannerClass: 'login-season-kemerdekaan',
      isPeakDay: true,
    };
  }
  if (month === 11 && day === 10) {
    return {
      id: 'nasional_lainnya',
      category: 'nasional',
      title: 'Selamat Hari Pahlawan',
      badgeLabel: 'Hari Pahlawan · 10 Nov',
      subtitle: 'Mengenang jasa pahlawan dengan karya nyata hari ini',
      bannerClass: 'login-season-kemerdekaan',
      isPeakDay: true,
    };
  }
  if (month === 11 && day === 25) {
    return {
      id: 'pendidikan_nasional',
      category: 'pendidikan',
      title: 'Selamat Hari Guru Nasional',
      badgeLabel: 'Hari Guru · 25 Nov',
      subtitle: 'Terima kasih atas dedikasi dan ketulusan para pendidik',
      bannerClass: 'login-season-pendidikan',
      isPeakDay: true,
    };
  }
  if (month === 12 && day === 22) {
    return {
      id: 'nasional_lainnya',
      category: 'nasional',
      title: 'Selamat Hari Ibu',
      badgeLabel: 'Hari Ibu · 22 Des',
      subtitle: 'Penghargaan setinggi-tingginya bagi peran perempuan Indonesia',
      bannerClass: 'login-season-nasional',
      isPeakDay: true,
    };
  }

  return null;
}

function resolveSeasonalMonthOrWindow(dateStr: string, year: number, month: number): LoginSeasonalTheme | null {
  const skb = SKB_HOLIDAYS[year];
  const hijri = getHijriParts(dateStr);
  const hijriYearSuffix = hijri ? ` ${hijri.year} H` : '';

  // 1. Masa Nyepi (H-1 Tawur Agung s.d. H+1 Ngembak Geni)
  if (skb) {
    const nyepiDelta = diffDays(dateStr, skb.nyepi);
    if (nyepiDelta >= -1 && nyepiDelta <= 1) {
      return {
        id: 'nyepi',
        category: 'hindu',
        title: 'Menyambut Hari Suci Nyepi',
        badgeLabel: 'Masa Hari Suci Nyepi',
        subtitle: 'Suasana hening dan damai Tahun Baru Saka',
        bannerClass: 'login-season-nyepi',
        isPeakDay: false,
      };
    }

    // 2. Masa Waisak (H-3 s.d. H+1)
    const waisakDelta = diffDays(dateStr, skb.waisak);
    if (waisakDelta >= -3 && waisakDelta <= 1) {
      return {
        id: 'waisak',
        category: 'buddha',
        title: 'Menyambut Hari Raya Waisak',
        badgeLabel: 'Bulan Waisak',
        subtitle: 'Lampion damai dan kebijaksanaan penuh welas asih',
        bannerClass: 'login-season-waisak',
        isPeakDay: false,
      };
    }

    // 3. Masa Syawal / Lebaran (H+2 s.d. H+6 setelah Idul Fitri)
    const fitriDelta = diffDays(dateStr, skb.idulFitri[0]);
    if (fitriDelta >= 2 && fitriDelta <= 6) {
      return {
        id: 'idul_fitri',
        category: 'islam',
        title: `Suasana Syawal & Idul Fitri${hijriYearSuffix}`,
        badgeLabel: `Bulan Syawal${hijriYearSuffix}`,
        subtitle: 'Silaturahmi hangat dan semangat kembali berkarya',
        bannerClass: 'login-season-idul-fitri',
        isPeakDay: false,
      };
    }

    // 4. Masa Dzulhijjah / Idul Adha (H-2 s.d. H+3 Idul Adha)
    const adhaDelta = diffDays(dateStr, skb.idulAdha);
    if (adhaDelta >= -2 && adhaDelta <= 3) {
      return {
        id: 'idul_adha',
        category: 'islam',
        title: `Bulan Dzulhijjah & Idul Adha${hijriYearSuffix}`,
        badgeLabel: `Dzulhijjah${hijriYearSuffix}`,
        subtitle: 'Keberkahan bulan Dzulhijjah dan semangat berbagi',
        bannerClass: 'login-season-idul-adha',
        isPeakDay: false,
      };
    }
  }

  // 5. Bulan Ramadan Penuh (1–30 Ramadan)
  if (hijri && hijri.month === 9) {
    const isNuzulul = hijri.day === 17;
    return {
      id: 'ramadan',
      category: 'islam',
      title: isNuzulul ? `Nuzulul Qur'an · Ramadan${hijriYearSuffix}` : `Marhaban ya Ramadan${hijriYearSuffix}`,
      badgeLabel: isNuzulul ? `Nuzulul Qur'an · Ramadan` : `Bulan Ramadan${hijriYearSuffix}`,
      subtitle: 'Bulan suci penuh rahmat, ketenangan, dan keberkahan',
      bannerClass: 'login-season-ramadan',
      isPeakDay: isNuzulul,
    };
  }

  // 6. Masa Syawal (fallback multi-tahun 3–7 Syawal)
  if (!skb && hijri && hijri.month === 10 && hijri.day >= 3 && hijri.day <= 7) {
    return {
      id: 'idul_fitri',
      category: 'islam',
      title: `Suasana Syawal${hijriYearSuffix}`,
      badgeLabel: `Bulan Syawal${hijriYearSuffix}`,
      subtitle: 'Silaturahmi hangat dan semangat kembali berkarya',
      bannerClass: 'login-season-idul-fitri',
      isPeakDay: false,
    };
  }

  // 7. Masa Imlek & Cap Go Meh (H-5 s.d. H+15 Imlek)
  if (skb) {
    const imlekDelta = diffDays(dateStr, skb.imlek);
    if (imlekDelta >= -5 && imlekDelta <= 15) {
      const isCapGoMeh = imlekDelta === 14;
      return {
        id: 'imlek',
        category: 'konghucu',
        title: isCapGoMeh ? 'Perayaan Cap Go Meh' : 'Suasana Tahun Baru Imlek',
        badgeLabel: isCapGoMeh ? 'Cap Go Meh' : 'Masa Imlek & Cap Go Meh',
        subtitle: 'Lampion harmoni, keberuntungan, dan kebersamaan',
        bannerClass: 'login-season-imlek',
        isPeakDay: isCapGoMeh,
      };
    }
  } else {
    const lunar = getChineseLunarParts(dateStr);
    if (lunar && lunar.month === 1 && lunar.day >= 2 && lunar.day <= 15) {
      const isCapGoMeh = lunar.day === 15;
      return {
        id: 'imlek',
        category: 'konghucu',
        title: isCapGoMeh ? 'Perayaan Cap Go Meh' : 'Suasana Tahun Baru Imlek',
        badgeLabel: isCapGoMeh ? 'Cap Go Meh' : 'Masa Imlek & Cap Go Meh',
        subtitle: 'Lampion harmoni, keberuntungan, dan kebersamaan',
        bannerClass: 'login-season-imlek',
        isPeakDay: isCapGoMeh,
      };
    }
  }

  // 8. Bulan Kemerdekaan RI (Sepanjang Agustus)
  if (month === 8) {
    const hutKe = year - 1945;
    return {
      id: 'kemerdekaan',
      category: 'nasional',
      title: `Bulan Kemerdekaan · HUT ke-${hutKe} RI`,
      badgeLabel: 'Bulan Kemerdekaan · Agustus',
      subtitle: 'Semangat persatuan dan pengabdian untuk negeri',
      bannerClass: 'login-season-kemerdekaan',
      isPeakDay: false,
    };
  }

  // 9. Masa Adven & Menyambut Natal (Sepanjang Desember)
  if (month === 12) {
    return {
      id: 'natal',
      category: 'kristen',
      title: 'Masa Adven & Menyambut Natal',
      badgeLabel: 'Menyambut Natal · Desember',
      subtitle: 'Kehangatan akhir tahun penuh damai dan sukacita',
      bannerClass: 'login-season-natal',
      isPeakDay: false,
    };
  }

  // 10. Bulan Hijriah Terkait Lainnya (1–10 Muharram, 1–12 Rabiul Awal, 26–28 Rajab)
  if (hijri && hijri.month === 1 && hijri.day >= 1 && hijri.day <= 10) {
    return {
      id: 'tahun_baru_islam',
      category: 'islam',
      title: `Bulan Muharram${hijriYearSuffix}`,
      badgeLabel: `Bulan Muharram${hijriYearSuffix}`,
      subtitle: 'Refleksi kebaikan di awal tahun Hijriah',
      bannerClass: 'login-season-muharram',
      isPeakDay: false,
    };
  }
  if (hijri && hijri.month === 3 && hijri.day >= 1 && hijri.day <= 12) {
    return {
      id: 'maulid_isra',
      category: 'islam',
      title: 'Bulan Maulid · Rabiul Awal',
      badgeLabel: 'Bulan Rabiul Awal',
      subtitle: 'Meneladani akhlak mulia dan semangat berbagi ilmu',
      bannerClass: 'login-season-ramadan',
      isPeakDay: false,
    };
  }
  if (hijri && hijri.month === 7 && hijri.day >= 26 && hijri.day <= 28) {
    return {
      id: 'maulid_isra',
      category: 'islam',
      title: "Pekan Isra Mi'raj · Rajab",
      badgeLabel: 'Bulan Rajab',
      subtitle: 'Ketenangan hati dan keteguhan dalam berkarya',
      bannerClass: 'login-season-muharram',
      isPeakDay: false,
    };
  }
  if (!skb && hijri && hijri.month === 12 && hijri.day >= 8 && hijri.day <= 13) {
    return {
      id: 'idul_adha',
      category: 'islam',
      title: `Bulan Dzulhijjah${hijriYearSuffix}`,
      badgeLabel: `Dzulhijjah${hijriYearSuffix}`,
      subtitle: 'Keberkahan bulan Dzulhijjah dan semangat berbagi',
      bannerClass: 'login-season-idul-adha',
      isPeakDay: false,
    };
  }

  return null;
}

/**
 * Menyelesaikan tema animasi musiman halaman login berdasarkan tanggal WITA (YYYY-MM-DD).
 * Mengembalikan `null` pada hari biasa agar halaman login tampil 100% standar SIPJAM.
 */
export function resolveLoginSeasonalTheme(witaDateStr?: string): LoginSeasonalTheme | null {
  const target = (witaDateStr || getWitaDateStr()).trim().slice(0, 10);
  const parsed = parseYmd(target);
  if (!parsed) return null;

  const peak = resolvePeakReligiousOrNational(target, parsed.year, parsed.month, parsed.day);
  if (peak) return peak;

  return resolveSeasonalMonthOrWindow(target, parsed.year, parsed.month);
}

/**
 * Mengembalikan informasi Hari Besar SKB / Cuti Bersama / Peringatan Nasional (hanya pada hari puncak & cuti bersama)
 * untuk integrasi langsung ke Dashboard Hero Banner tanpa query database.
 */
export function resolveSkbDayInfo(witaDateStr?: string): LoginSeasonalTheme | null {
  const target = (witaDateStr || getWitaDateStr()).trim().slice(0, 10);
  const parsed = parseYmd(target);
  if (!parsed) return null;
  return resolvePeakReligiousOrNational(target, parsed.year, parsed.month, parsed.day);
}
