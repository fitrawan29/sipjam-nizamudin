import { supabase } from '@/lib/supabaseClient';
import {
  getCachedDataGuru,
  getCachedJadwalPelajaran,
  getCachedPengaturan,
} from '@/lib/schoolDataCache';
import {
  extractWitaDateStr,
  getWitaDateStr,
  getWitaDayName,
  getWitaEndOfDay,
  getWitaStartOfDay,
} from '@/lib/wita';
import {
  isGuruDiPiket,
  isLateArrival,
  isTeacherRecordMatch,
  resolveSchoolAturanKehadiran,
  resolveSchoolLegacyGhmList,
  resolveTeacherAttendancePolicy,
} from '@/lib/workflow';
import { getWitaYesterdayStr } from '@/lib/attendanceAlpa';
import { isInvalidMapel } from '@/lib/dataIntegrityGuard';
import { isCalendarLiburTipe, isCalendarMasukTipe, normalizeCalendarDateStr, extractEffectiveSemesterBounds, resolveEffectiveSemesterStatusFromBounds } from '@/lib/kalenderHoliday';
import { AppUser } from '@/types/user';

export interface PersonalAttendanceCounts {
  hadir: number;
  dinasLuar: number;
  izin: number;
  sakit: number;
  alpa: number;
}

export interface PersonalTelatConfig {
  aktif: boolean;
  batasJam: number;
  penaltiHari: number;
}

export interface PersonalAttendanceStatsResult {
  stats: PersonalAttendanceCounts;
  totalWajib: number;
  akumulasiTelat: {
    detik: number;
    alpa: number;
  };
  telatConfig: PersonalTelatConfig;
  datangWorkDates?: string[];
}

export interface ComputePersonalAttendanceStatsInput {
  selectedMonth: string; // YYYY-MM
  startDateStr?: string; // YYYY-MM-DD (optional override for custom range)
  endDateStr?: string; // YYYY-MM-DD (optional override for custom range)
  todayWita?: string; // YYYY-MM-DD
  hariSekolah?: number; // 5 or 6
  kalenderRows?: any[];
  presensiRecords?: any[];
  isTeacherExempt?: boolean;
  allowedDayNames?: Set<string>;
  telatConfig?: PersonalTelatConfig;
  waktuEfektifMulai?: string | null;
  waktuEfektifAkhir?: string | null;
}

type DayCategory = 'hadir' | 'dinasLuar' | 'sakit' | 'izin' | 'alpa';

const CATEGORY_PRIORITY: Record<DayCategory, number> = {
  hadir: 5,
  dinasLuar: 4,
  sakit: 3,
  izin: 2,
  alpa: 1,
};

function addDays(dateStr: string, days: number): string {
  const dt = new Date(`${dateStr}T12:00:00+08:00`);
  dt.setDate(dt.getDate() + days);
  return getWitaDateStr(dt);
}

function getMonthBounds(selectedMonth: string): { monthStart: string; monthEnd: string } {
  const [yStr, mStr] = selectedMonth.split('-');
  const year = parseInt(yStr, 10);
  const month = parseInt(mStr, 10);
  const lastDay = new Date(year, month, 0).getDate();
  return {
    monthStart: `${selectedMonth}-01`,
    monthEnd: `${selectedMonth}-${String(lastDay).padStart(2, '0')}`,
  };
}

export function buildHolidaySet(kalenderRows: any[] = []): Set<string> {
  const liburDates = new Set<string>();
  const explicitMasukDates = new Set<string>();

  for (const row of kalenderRows || []) {
    const isLibur = isCalendarLiburTipe(row?.tipe);
    const isMasuk = isCalendarMasukTipe(row?.tipe);
    if (!isLibur && !isMasuk) continue;

    const targetSet = isMasuk ? explicitMasukDates : liburDates;

    const startStr = normalizeCalendarDateStr(row.tanggal_mulai);
    const endStr = normalizeCalendarDateStr(row.tanggal_selesai);
    const singleStr = normalizeCalendarDateStr(row.tanggal);

    if (startStr && endStr) {
      const low = startStr <= endStr ? startStr : endStr;
      const high = startStr <= endStr ? endStr : startStr;
      const cur = new Date(`${low}T12:00:00+08:00`);
      const end = new Date(`${high}T12:00:00+08:00`);
      if (!isNaN(cur.getTime()) && !isNaN(end.getTime())) {
        while (cur <= end) {
          targetSet.add(getWitaDateStr(cur));
          cur.setDate(cur.getDate() + 1);
        }
      }
    } else if (startStr) {
      targetSet.add(startStr);
    }

    if (singleStr) {
      targetSet.add(singleStr);
    }
  }

  for (const masukDate of explicitMasukDates) {
    liburDates.delete(masukDate);
  }

  return liburDates;
}

/**
 * Builds a Set of WITA YYYY-MM-DD dates that have explicit non-holiday calendar entries
 * (Masuk / Efektif / Kegiatan / Ujian) which override outside-effective-semester locks.
 */
export function buildExplicitActivityDateSet(kalenderRows: any[]): Set<string> {
  const activityDates = new Set<string>();
  for (const row of kalenderRows || []) {
    const tipe = String(row?.tipe || '').trim();
    if (!tipe || isCalendarLiburTipe(tipe)) continue;

    const startStr = normalizeCalendarDateStr(row?.tanggal_mulai);
    const endStr = normalizeCalendarDateStr(row?.tanggal_selesai);
    const singleStr = normalizeCalendarDateStr(row?.tanggal);

    if (startStr && endStr) {
      const low = startStr <= endStr ? startStr : endStr;
      const high = startStr <= endStr ? endStr : startStr;
      const cur = new Date(`${low}T12:00:00+08:00`);
      const end = new Date(`${high}T12:00:00+08:00`);
      let guard = 0;
      while (cur <= end && guard < 366) {
        activityDates.add(getWitaDateStr(cur));
        cur.setDate(cur.getDate() + 1);
        guard++;
      }
      continue;
    }

    if (startStr) activityDates.add(startStr);
    if (singleStr) activityDates.add(singleStr);
  }
  return activityDates;
}

function isNonWorkday(
  dateStr: string,
  hariSekolah: number,
  liburDates: Set<string>,
  waktuEfektifMulai?: string | null,
  waktuEfektifAkhir?: string | null,
  explicitActivityDates?: Set<string>
): boolean {
  const dayName = getWitaDayName(new Date(`${dateStr}T12:00:00+08:00`));
  if (dayName === 'Minggu') return true;
  if (hariSekolah === 5 && dayName === 'Sabtu') return true;
  if (liburDates.has(dateStr)) return true;
  if (waktuEfektifMulai || waktuEfektifAkhir) {
    const hasExplicitActivity = Boolean(explicitActivityDates && explicitActivityDates.has(dateStr));
    const effSem = resolveEffectiveSemesterStatusFromBounds(
      waktuEfektifMulai,
      waktuEfektifAkhir,
      dateStr,
      hasExplicitActivity
    );
    if (effSem.isOutsideEffectiveSemester) return true;
  }
  return false;
}

function setDateCategory(map: Map<string, DayCategory>, dateStr: string, nextCat: DayCategory) {
  const existing = map.get(dateStr);
  if (!existing || CATEGORY_PRIORITY[nextCat] > CATEGORY_PRIORITY[existing]) {
    map.set(dateStr, nextCat);
  }
}

/**
 * Pure calculation of Personal Attendance Statistics (Hadir, Dinas Luar, Izin, Sakit, Alpa)
 * for Guru, Guru BK, Wali Kelas, and Tata Usaha.
 *
 * Rules:
 * - Today (`todayWita`) is NOT marked Alpa automatically — waits for midnight auto-alpa (00:00 WITA).
 * - Yesterday and all prior elapsed required workdays (`< todayWita`) in `selectedMonth`
 *   without valid attendance (`hadir` | `dinasLuar` | `sakit` | `izin`) are counted as `alpa`
 *   (deduplicated per date so explicit DB `Alpa` records are never double-counted).
 */
export function computePersonalAttendanceStatsSync(
  input: ComputePersonalAttendanceStatsInput
): PersonalAttendanceStatsResult {
  const selectedMonth = input.selectedMonth;
  const todayWita = input.todayWita || getWitaDateStr();
  const hariSekolah = input.hariSekolah === 5 ? 5 : 6;
  const liburDates = buildHolidaySet(input.kalenderRows || []);
  const explicitActivityDates = buildExplicitActivityDateSet(input.kalenderRows || []);
  const waktuEfektifMulai = input.waktuEfektifMulai || null;
  const waktuEfektifAkhir = input.waktuEfektifAkhir || null;
  const telatConfig: PersonalTelatConfig = input.telatConfig || {
    aktif: true,
    batasJam: 4,
    penaltiHari: 1,
  };

  const bounds = getMonthBounds(selectedMonth);
  const monthStart = input.startDateStr || bounds.monthStart;
  const monthEnd = input.endDateStr || bounds.monthEnd;
  const dateStatusMap = new Map<string, DayCategory>();
  const lateSecondsByDate = new Map<string, number>();
  const datangWorkDates = new Set<string>();
  const isExempt = Boolean(input.isTeacherExempt);
  const allowedDays = input.allowedDayNames;
  const isRequiredDate = (dateStr: string): boolean => {
    if (!isExempt) return true;
    const dayNameLower = getWitaDayName(new Date(`${dateStr}T12:00:00+08:00`)).toLowerCase();
    return Boolean(allowedDays && allowedDays.has(dayNameLower));
  };

  for (const p of input.presensiRecords || []) {
    if (!p) continue;
    const statusVerifRaw = String(p.status_verifikasi || '').trim();
    const statusVerif = statusVerifRaw.toLowerCase();
    if (statusVerif === 'ditolak') continue;

    const tipe = String(p.tipe_absen || 'Datang').trim().toLowerCase();
    const jenis = String(p.jenis_presensi || '').trim().toLowerCase();
    const detail = String(p.detail_izin || '').trim().toLowerCase();
    const isLate = isLateArrival(p);

    const isExplicitAlpa = jenis === 'alpa' || statusVerif === 'alpa';
    const isApproved =
      statusVerif === 'disetujui' ||
      statusVerif === 'diverifikasi' ||
      statusVerif === 'sakit' ||
      statusVerif === 'izin' ||
      statusVerif === 'cuti';

    if (!isApproved && !isExplicitAlpa) continue;

    const isSakit = !isLate && (
      jenis === 'sakit' ||
      detail.includes('sakit') ||
      statusVerif === 'sakit'
    );
    const isIzinOrCuti = !isLate && !isSakit && (
      jenis === 'izin' ||
      jenis === 'cuti' ||
      detail.includes('izin') ||
      detail.includes('cuti') ||
      statusVerif === 'izin' ||
      statusVerif === 'cuti'
    );
    const isDinasLuar = jenis === 'dinas luar';

    // Skip checkout records unless explicitly carrying a leave/DL category
    if (tipe === 'pulang' && !isSakit && !isIzinOrCuti && !isDinasLuar) {
      continue;
    }

    if (isSakit || isIzinOrCuti || isDinasLuar) {
      const category: DayCategory = isDinasLuar ? 'dinasLuar' : isSakit ? 'sakit' : 'izin';
      const detailRangeMatch = !p.tanggal_mulai
        ? (p.detail_izin || '').match(/(\d{4}-\d{2}-\d{2})\s*s\/d\s*(\d{4}-\d{2}-\d{2})/)
        : null;
      const startStr = p.tanggal_mulai
        ? (extractWitaDateStr(p.tanggal_mulai) || String(p.tanggal_mulai).trim().substring(0, 10))
        : (detailRangeMatch ? detailRangeMatch[1] : '');
      const endStrRaw = p.tanggal_selesai
        ? (extractWitaDateStr(p.tanggal_selesai) || String(p.tanggal_selesai).trim().substring(0, 10))
        : (detailRangeMatch ? detailRangeMatch[2] : '');
      const durasi = Number(p.durasi_hari || p.durasiHari) || 0;

      if (startStr && (endStrRaw || durasi > 0)) {
        const endStr = endStrRaw || addDays(startStr, Math.max(1, durasi) - 1);
        const cur = new Date(`${startStr}T12:00:00+08:00`);
        const end = new Date(`${endStr}T12:00:00+08:00`);
        if (!isNaN(cur.getTime()) && !isNaN(end.getTime())) {
          while (cur <= end) {
            const dStr = getWitaDateStr(cur);
            if (dStr >= monthStart && dStr <= monthEnd && !isNonWorkday(dStr, hariSekolah, liburDates) && isRequiredDate(dStr)) {
              setDateCategory(dateStatusMap, dStr, category);
              if (category === 'dinasLuar' && detail !== 'cuti') {
                datangWorkDates.add(dStr);
              }
            }
            cur.setDate(cur.getDate() + 1);
          }
        }
      } else {
        const pDate = extractWitaDateStr(p.timestamp) || (p.timestamp ? String(p.timestamp).trim().substring(0, 10) : '');
        if (pDate && pDate >= monthStart && pDate <= monthEnd && !isNonWorkday(pDate, hariSekolah, liburDates) && isRequiredDate(pDate)) {
          setDateCategory(dateStatusMap, pDate, category);
          if (category === 'dinasLuar' && detail !== 'cuti') {
            datangWorkDates.add(pDate);
          }
        }
      }
      continue;
    }

    const pDate = extractWitaDateStr(p.timestamp) || (p.timestamp ? String(p.timestamp).trim().substring(0, 10) : '');
    if (!pDate || pDate < monthStart || pDate > monthEnd) continue;

    if (isExplicitAlpa) {
      if (!isNonWorkday(pDate, hariSekolah, liburDates) && isRequiredDate(pDate)) {
        setDateCategory(dateStatusMap, pDate, 'alpa');
      }
      continue;
    }

    // Valid presence (Sekolah / Terlambat / Izin Terlambat / Datang reguler)
    setDateCategory(dateStatusMap, pDate, 'hadir');
    if (!isNonWorkday(pDate, hariSekolah, liburDates, waktuEfektifMulai, waktuEfektifAkhir, explicitActivityDates) && isRequiredDate(pDate)) {
      datangWorkDates.add(pDate);
    }
    const detik = Number(p.keterlambatan_detik) || 0;
    const prevDetik = lateSecondsByDate.get(pDate) || 0;
    if (detik > prevDetik) {
      lateSecondsByDate.set(pDate, detik);
    }
  }

  // Evaluate elapsed required workdays strictly before today (waiting for midnight 00:00 WITA auto-alpa)
  let alpaEndDate: string | null = null;
  if (monthEnd < todayWita) {
    alpaEndDate = monthEnd;
  } else if (monthStart <= todayWita) {
    const yesterdayWita = getWitaYesterdayStr(todayWita);
    if (yesterdayWita >= monthStart) {
      alpaEndDate = yesterdayWita;
    }
  }

  if (alpaEndDate) {
    const cur = new Date(`${monthStart}T12:00:00+08:00`);
    const end = new Date(`${alpaEndDate}T12:00:00+08:00`);

    while (cur <= end) {
      const dStr = getWitaDateStr(cur);
      if (!isNonWorkday(dStr, hariSekolah, liburDates, waktuEfektifMulai, waktuEfektifAkhir, explicitActivityDates) && isRequiredDate(dStr) && !dateStatusMap.has(dStr)) {
        dateStatusMap.set(dStr, 'alpa');
      }
      cur.setDate(cur.getDate() + 1);
    }
  }

  const stats: PersonalAttendanceCounts = {
    hadir: 0,
    dinasLuar: 0,
    izin: 0,
    sakit: 0,
    alpa: 0,
  };

  for (const cat of dateStatusMap.values()) {
    stats[cat]++;
  }

  let totalDetik = 0;
  for (const detik of lateSecondsByDate.values()) {
    totalDetik += detik;
  }

  const batasDetik = Math.round(telatConfig.batasJam * 3600);
  const alpaPenalti = telatConfig.aktif && batasDetik > 0
    ? (batasDetik === 14400 ? Math.floor(totalDetik / 14400) : Math.floor(totalDetik / batasDetik)) * telatConfig.penaltiHari
    : 0;

  if (alpaPenalti > 0) {
    stats.hadir = Math.max(0, stats.hadir - alpaPenalti);
    stats.alpa += alpaPenalti;
  }

  let totalWajib = 0;
  {
    const curWajib = new Date(`${monthStart}T12:00:00+08:00`);
    const endWajib = new Date(`${monthEnd}T12:00:00+08:00`);
    while (curWajib <= endWajib) {
      const dStr = getWitaDateStr(curWajib);
      if (!isNonWorkday(dStr, hariSekolah, liburDates, waktuEfektifMulai, waktuEfektifAkhir, explicitActivityDates) && isRequiredDate(dStr)) {
        totalWajib++;
      }
      curWajib.setDate(curWajib.getDate() + 1);
    }
  }

  return {
    stats,
    totalWajib,
    akumulasiTelat: {
      detik: totalDetik,
      alpa: alpaPenalti,
    },
    telatConfig,
    datangWorkDates: Array.from(datangWorkDates),
  };
}

/**
 * Triggers idempotent midnight auto-alpa backfill once per day/school (admin/TU fallback only;
 * regular cron runs at 16:00 UTC via vercel.json) so regular teacher browsers do not trigger full-month backfills.
 */
async function triggerMidnightAutoAlpaSyncOnce(sekolahId?: string, selectedMonth?: string, userRole?: string): Promise<void> {
  if (typeof window === 'undefined') return;
  const normRole = String(userRole || '').toLowerCase().replace(/[\s_-]+/g, '');
  if (normRole !== 'admin' && normRole !== 'superadmin' && normRole !== 'tatausaha') return;

  const todayWita = getWitaDateStr();
  const currentMonth = todayWita.substring(0, 7);
  if (selectedMonth && selectedMonth > currentMonth) return;

  const key = `sipjam_auto_alpa_sync_${sekolahId || 'all'}_${todayWita}`;
  try {
    if (window.localStorage?.getItem(key) === '1' || window.sessionStorage?.getItem(key) === '1') return;
    window.localStorage?.setItem(key, '1');
    window.sessionStorage?.setItem(key, '1');
    const params = new URLSearchParams();
    if (sekolahId) params.set('sekolah_id', sekolahId);
    params.set('date', getWitaYesterdayStr());
    await fetch(`/api/attendance/auto-alpa?${params.toString()}`, { method: 'GET' }).catch(() => {});
  } catch {
    // Non-blocking fallback
  }
}

export interface FetchPersonalAttendanceStatsParams {
  user: AppUser;
  selectedMonth: string;
  isTu?: boolean;
}

/**
 * Fetches all required school/user records for the selected month and computes
 * accurate Personal Attendance Statistics for Guru, Guru BK, Wali Kelas, and Tata Usaha.
 */
export async function fetchPersonalAttendanceStats(
  params: FetchPersonalAttendanceStatsParams
): Promise<PersonalAttendanceStatsResult> {
  const { user, selectedMonth, isTu = false } = params;
  const todayWita = getWitaDateStr();
  const { monthStart, monthEnd } = getMonthBounds(selectedMonth);
  const startTs = getWitaStartOfDay(monthStart);
  const endTs = getWitaEndOfDay(monthEnd);
  const sekolahId = user?.sekolah_id;

  // Idempotent background sync of auto-alpa for yesterday (admin/TU fallback only)
  await triggerMidnightAutoAlpaSyncOnce(sekolahId, selectedMonth, user?.role);

  const cleanName = (user?.nama || '').split(',')[0].trim();
  const isBrowserRuntime =
    typeof window !== 'undefined' &&
    !(typeof process !== 'undefined' && Boolean((process as any).versions?.node));

  let calQuery = supabase.from('kalender_pendidikan').select('tanggal, tanggal_mulai, tanggal_selesai, tipe, sekolah_id');
  let jadwalPiketQuery = supabase.from('jadwal_piket').select('id, hari, daftar_guru, sekolah_id');

  if (sekolahId) {
    calQuery = calQuery.or(`sekolah_id.eq.${sekolahId},sekolah_id.is.null,sekolah_id.eq.00000000-0000-0000-0000-000000000000`);
    jadwalPiketQuery = jadwalPiketQuery.eq('sekolah_id', sekolahId);
  }

  let guruRows: any[] | null = null;
  let cfgRows: any[] | null = null;
  let calRows: any[] | null = null;
  let jadwalRows: any[] | null = null;
  let penugasanRows: any[] | null = null;
  let jadwalPiketRows: any[] | null = null;

  if (isBrowserRuntime) {
    const [gRes, cRes, calRes, jRes, pRes, jpRes] = await Promise.all([
      getCachedDataGuru(sekolahId),
      getCachedPengaturan(sekolahId),
      calQuery,
      getCachedJadwalPelajaran(sekolahId),
      (async () => {
        let q = supabase.from('penugasan_piket').select('id, hari, guru_nama, guru_nip, guru_id, tipe_petugas, sekolah_id');
        if (sekolahId) q = q.eq('sekolah_id', sekolahId);
        const { data } = await q;
        return data || [];
      })(),
      jadwalPiketQuery,
    ]);
    guruRows = gRes;
    cfgRows = cRes;
    calRows = calRes.data;
    jadwalRows = jRes;
    penugasanRows = pRes;
    jadwalPiketRows = jpRes.data;
  } else {
    let guruQuery = supabase.from('data_guru').select('*');
    let cfgQuery = supabase.from('pengaturan').select('key, value, sekolah_id');
    let jadwalQuery = supabase.from('jadwal_pelajaran').select('id, hari, mata_pelajaran, mapel, nama_guru, user_id, sekolah_id');
    let penugasanQuery = supabase.from('penugasan_piket').select('id, hari, guru_nama, guru_nip, guru_id, tipe_petugas, sekolah_id');

    if (sekolahId) {
      guruQuery = guruQuery.eq('sekolah_id', sekolahId);
      cfgQuery = cfgQuery.eq('sekolah_id', sekolahId);
      jadwalQuery = jadwalQuery.eq('sekolah_id', sekolahId);
      penugasanQuery = penugasanQuery.eq('sekolah_id', sekolahId);
    }

    const [gRes, cRes, calRes, jRes, pRes, jpRes] = await Promise.all([
      guruQuery,
      cfgQuery,
      calQuery,
      jadwalQuery,
      penugasanQuery,
      jadwalPiketQuery,
    ]);
    guruRows = gRes.data;
    cfgRows = cRes.data;
    calRows = calRes.data;
    jadwalRows = jRes.data;
    penugasanRows = pRes.data;
    jadwalPiketRows = jpRes.data;
  }

  const matchedGuru = (guruRows || []).find((g: any) =>
    isTeacherRecordMatch({ nama_guru: user.nama, user_id: user.id, username: user.username }, g, user)
  ) || null;

  const teacherProfile = matchedGuru || {
    id: user.id,
    user_id: user.id,
    nama_guru: user.nama,
    username: user.username,
    mata_pelajaran: isTu ? 'Tata Usaha' : (user.mata_pelajaran || ''),
    sekolah_id: sekolahId,
  };

  // Build identity filters for presensi_guru (covers user_id, data_guru.id, and name variations)
  const identFilters: string[] = [];
  if (user?.id) identFilters.push(`user_id.eq.${user.id}`);
  if (matchedGuru?.user_id && matchedGuru.user_id !== user?.id) {
    identFilters.push(`user_id.eq.${matchedGuru.user_id}`);
  }
  if (matchedGuru?.id && matchedGuru.id !== user?.id) {
    identFilters.push(`user_id.eq.${matchedGuru.id}`);
  }
  const guruCleanName = (matchedGuru?.nama_guru || '').split(',')[0].trim();
  if (cleanName) identFilters.push(`nama_guru.ilike."%${cleanName}%"`);
  if (guruCleanName && guruCleanName.toLowerCase() !== cleanName.toLowerCase()) {
    identFilters.push(`nama_guru.ilike."%${guruCleanName}%"`);
  }

  let singleQuery = supabase
    .from('presensi_guru')
    .select('*')
    .gte('timestamp', startTs)
    .lte('timestamp', endTs);

  let multiDayQuery = supabase
    .from('presensi_guru')
    .select('*')
    .lte('tanggal_mulai', monthEnd)
    .gte('tanggal_selesai', monthStart)
    .neq('status_verifikasi', 'Ditolak');

  if (sekolahId) {
    singleQuery = singleQuery.eq('sekolah_id', sekolahId);
    multiDayQuery = multiDayQuery.eq('sekolah_id', sekolahId);
  }
  if (identFilters.length > 0) {
    const orExpr = identFilters.join(',');
    singleQuery = singleQuery.or(orExpr);
    multiDayQuery = multiDayQuery.or(orExpr);
  }

  let [singleRes, multiRes] = await Promise.all([
    Promise.resolve(singleQuery).catch((err: any) => ({ data: null, error: err })),
    Promise.resolve(multiDayQuery).catch((err: any) => ({ data: [], error: err })),
  ]);

  // Fallback to school-wide fetch + JS identity matching (matching AdminRekapView) if or() fails or yields empty
  if (singleRes?.error || !Array.isArray(singleRes?.data) || singleRes.data.length === 0) {
    let fbSingleQ = supabase
      .from('presensi_guru')
      .select('*')
      .gte('timestamp', startTs)
      .lte('timestamp', endTs);
    if (sekolahId) {
      fbSingleQ = fbSingleQ.eq('sekolah_id', sekolahId);
    }
    const fbSingleRes = await Promise.resolve(fbSingleQ).catch(() => ({ data: null, error: null }));
    if (Array.isArray(fbSingleRes?.data)) {
      singleRes = fbSingleRes;
    }
  }

  if (multiRes?.error) {
    let fbMultiQ = supabase
      .from('presensi_guru')
      .select('*')
      .lte('tanggal_mulai', monthEnd)
      .gte('tanggal_selesai', monthStart)
      .neq('status_verifikasi', 'Ditolak');
    if (sekolahId) {
      fbMultiQ = fbMultiQ.eq('sekolah_id', sekolahId);
    }
    const fbMultiRes = await Promise.resolve(fbMultiQ).catch(() => ({ data: [], error: null }));
    multiRes = fbMultiRes?.error ? { data: [], error: null } : fbMultiRes;
  }

  const mergedMap = new Map<string, any>();
  [...(singleRes.data || []), ...(multiRes?.data || [])].forEach((row: any, idx: number) => {
    const key = row?.id || `row-${idx}-${row?.timestamp || ''}`;
    mergedMap.set(key, row);
  });

  const matchedPresensi = Array.from(mergedMap.values()).filter((p: any) =>
    isTeacherRecordMatch(p, teacherProfile, user)
  );

  // Resolve school config
  let hariSekolah = 6;
  let aktif = true;
  let batasJam = 4;
  let penaltiHari = 1;
  let waktuEfektifMulai: string | null = null;
  let waktuEfektifAkhir: string | null = null;

  if (typeof window !== 'undefined') {
    try {
      const syncRaw = localStorage.getItem('sipjam_config_sync');
      if (syncRaw) {
        const cfg = JSON.parse(syncRaw)?.config;
        if (cfg) {
          if (cfg.hari_sekolah) hariSekolah = parseInt(String(cfg.hari_sekolah), 10) || 6;
          if (cfg.akumulasi_telat_aktif !== undefined) aktif = String(cfg.akumulasi_telat_aktif) !== 'false';
          if (Number(cfg.batas_jam_penalti_telat) > 0) batasJam = Number(cfg.batas_jam_penalti_telat);
          if (Number(cfg.jumlah_hari_penalti_telat) > 0) penaltiHari = Math.floor(Number(cfg.jumlah_hari_penalti_telat));
          if (cfg.waktu_efektif_mulai) waktuEfektifMulai = normalizeCalendarDateStr(cfg.waktu_efektif_mulai) || null;
          if (cfg.waktu_efektif_akhir) waktuEfektifAkhir = normalizeCalendarDateStr(cfg.waktu_efektif_akhir) || null;
        }
      }
    } catch {
      // ignore localStorage parse error
    }
  }

  if (cfgRows && cfgRows.length > 0) {
    const hsRow = cfgRows.find((r: any) => r.key === 'hari_sekolah');
    const aktifRow = cfgRows.find((r: any) => r.key === 'akumulasi_telat_aktif');
    const jamRow = cfgRows.find((r: any) => r.key === 'batas_jam_penalti_telat');
    const hariRow = cfgRows.find((r: any) => r.key === 'jumlah_hari_penalti_telat');
    const effBounds = extractEffectiveSemesterBounds(cfgRows);
    if (effBounds.mulai) waktuEfektifMulai = effBounds.mulai;
    if (effBounds.akhir) waktuEfektifAkhir = effBounds.akhir;

    if (hsRow?.value) hariSekolah = parseInt(String(hsRow.value), 10) || 6;
    if (aktifRow?.value !== undefined && aktifRow?.value !== null && aktifRow?.value !== '') {
      aktif = String(aktifRow.value) !== 'false';
    }
    if (Number(jamRow?.value) > 0) batasJam = Number(jamRow?.value);
    if (Number(hariRow?.value) > 0) penaltiHari = Math.floor(Number(hariRow?.value));
  }

  // Resolve teacher attendance policy (TU & BK are always non-exempt; Guru/Wali Kelas follow policy)
  const validJadwal = (jadwalRows || []).filter((j: any) => !isInvalidMapel(j.mata_pelajaran || j.mapel));
  const aturanGlobal = resolveSchoolAturanKehadiran(cfgRows || []);
  const ghmList = resolveSchoolLegacyGhmList(cfgRows || []);
  const policy = isTu
    ? { isTeacherExempt: false }
    : resolveTeacherAttendancePolicy({
        teacher: teacherProfile,
        linkedUser: user,
        weeklySchedules: validJadwal,
        aturanGlobal,
        guruHanyaMengajarList: ghmList,
        preferLegacyListWhenGlobalKbm: true,
      });

  const allowedDayNames = new Set<string>();
  if (policy.isTeacherExempt) {
    for (const j of validJadwal) {
      if (j?.hari && isTeacherRecordMatch(j, teacherProfile, user, { allowSingleWordFirstToken: true })) {
        allowedDayNames.add(String(j.hari).trim().toLowerCase());
      }
    }
  }

  return computePersonalAttendanceStatsSync({
    selectedMonth,
    todayWita,
    hariSekolah,
    kalenderRows: calRows || [],
    presensiRecords: matchedPresensi,
    isTeacherExempt: policy.isTeacherExempt,
    allowedDayNames,
    telatConfig: { aktif, batasJam, penaltiHari },
    waktuEfektifMulai,
    waktuEfektifAkhir,
  });
}
