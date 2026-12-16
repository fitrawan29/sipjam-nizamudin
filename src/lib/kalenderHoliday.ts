import { extractWitaDateStr } from './wita';

export const UNIVERSAL_SCHOOL_ID = '00000000-0000-0000-0000-000000000000';

export interface CalendarDayStatus {
  isHoliday: boolean;
  keterangan: string | null;
  isExplicitMasuk: boolean;
  kegiatan: { tipe: string; keterangan: string } | null;
}

/**
 * Normalizes calendar date fields (YYYY-MM-DD, ISO timestamp, etc.) to WITA YYYY-MM-DD.
 */
export function normalizeCalendarDateStr(raw: string | Date | null | undefined): string {
  if (!raw) return '';
  const extracted = extractWitaDateStr(raw);
  if (extracted) return extracted;
  const s = String(raw).trim();
  const match = s.match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : '';
}

/**
 * Checks whether a kalender_pendidikan row applies to the given school (or is universal).
 */
export function isCalendarRowForSchool(row: any, sekolahId?: string | null): boolean {
  if (!row) return false;
  const rowSchool = row.sekolah_id ? String(row.sekolah_id).trim() : '';
  if (!rowSchool || rowSchool === UNIVERSAL_SCHOOL_ID) return true;
  if (!sekolahId) return true;
  return rowSchool === String(sekolahId).trim();
}

/**
 * Checks whether a kalender_pendidikan row covers targetDate (YYYY-MM-DD) for the full day (00:00–23:59 WITA).
 * Supports single `tanggal`, date range `[tanggal_mulai, tanggal_selesai]`, and single-day `tanggal_mulai`.
 */
export function isCalendarRowCoveringDate(row: any, targetDate: string): boolean {
  if (!row || !targetDate) return false;
  const dateStr = normalizeCalendarDateStr(targetDate) || targetDate.slice(0, 10);
  if (!dateStr) return false;

  const start = normalizeCalendarDateStr(row.tanggal_mulai);
  const end = normalizeCalendarDateStr(row.tanggal_selesai);
  const single = normalizeCalendarDateStr(row.tanggal);

  if (start && end) {
    const low = start <= end ? start : end;
    const high = start <= end ? end : start;
    if (dateStr >= low && dateStr <= high) return true;
  } else if (start && !end) {
    if (dateStr === start) return true;
  }

  return Boolean(single && dateStr === single);
}

/**
 * Matches academic calendar holiday types (e.g. "Libur", "Libur Nasional", "Libur Semester", "Cuti Bersama").
 */
export function isCalendarLiburTipe(tipe?: string | null): boolean {
  const norm = String(tipe || '').trim().toLowerCase();
  if (!norm) return false;
  return norm === 'libur' || norm.includes('libur') || norm.includes('cuti bersama');
}

/**
 * Matches explicit school workday overrides ("Masuk" / "Efektif").
 */
export function isCalendarMasukTipe(tipe?: string | null): boolean {
  const norm = String(tipe || '').trim().toLowerCase();
  return norm === 'masuk' || norm === 'efektif';
}

/**
 * Single source of truth for resolving whether a given WITA date is an academic calendar holiday.
 * Academic calendar holidays always apply for the entire day (00:00–23:59 WITA) unless overridden by Masuk/Efektif.
 */
export function resolveCalendarDayStatus(
  rows: any[] | null | undefined,
  targetDate: string,
  sekolahId?: string | null
): CalendarDayStatus {
  const dateStr = normalizeCalendarDateStr(targetDate) || String(targetDate || '').slice(0, 10);
  if (!Array.isArray(rows) || rows.length === 0 || !dateStr) {
    return { isHoliday: false, keterangan: null, isExplicitMasuk: false, kegiatan: null };
  }

  const relevant = rows.filter(
    (c: any) => isCalendarRowForSchool(c, sekolahId) && isCalendarRowCoveringDate(c, dateStr)
  );

  if (relevant.length === 0) {
    return { isHoliday: false, keterangan: null, isExplicitMasuk: false, kegiatan: null };
  }

  const isExplicitMasuk = relevant.some((c: any) => isCalendarMasukTipe(c?.tipe));
  if (!isExplicitMasuk) {
    const liburEntry = relevant.find((c: any) => isCalendarLiburTipe(c?.tipe));
    if (liburEntry) {
      return {
        isHoliday: true,
        keterangan: String(liburEntry.keterangan || liburEntry.tipe || 'Hari Libur Kalender Pendidikan').trim(),
        isExplicitMasuk: false,
        kegiatan: null,
      };
    }
  }

  const kegEntry = relevant.find((c: any) => {
    const t = String(c?.tipe || '').trim();
    return Boolean(t) && !isCalendarLiburTipe(t) && !isCalendarMasukTipe(t);
  });

  return {
    isHoliday: false,
    keterangan: null,
    isExplicitMasuk,
    kegiatan: kegEntry
      ? {
          tipe: String(kegEntry.tipe || 'Kegiatan').trim(),
          keterangan: String(kegEntry.keterangan || kegEntry.tipe || 'Kegiatan Sekolah').trim(),
        }
      : null,
  };
}

export interface EffectiveSemesterStatus {
  isOutsideEffectiveSemester: boolean;
  phase: 'before_start' | 'within' | 'after_end';
  mulai: string | null;
  akhir: string | null;
  keterangan: string | null;
  lockedReason: string | null;
}

/**
 * Extracts normalized YYYY-MM-DD `waktu_efektif_mulai` and `waktu_efektif_akhir`
 * from `pengaturan` rows.
 */
export function extractEffectiveSemesterBounds(
  pengaturanRows: any[] | null | undefined
): { mulai: string | null; akhir: string | null } {
  if (!Array.isArray(pengaturanRows) || pengaturanRows.length === 0) {
    return { mulai: null, akhir: null };
  }
  const findVal = (targetKey: string): string | null => {
    const row = pengaturanRows.find(
      (p: any) => String(p?.key || '').trim().toLowerCase() === targetKey
    );
    const norm = normalizeCalendarDateStr(row?.value);
    return norm || null;
  };
  return {
    mulai: findVal('waktu_efektif_mulai'),
    akhir: findVal('waktu_efektif_akhir'),
  };
}

/**
 * Resolves whether `targetDate` (WITA YYYY-MM-DD) falls outside the configured
 * effective semester window `[waktu_efektif_mulai, waktu_efektif_akhir]`.
 * Explicit activities (kalender Masuk/Efektif/Kegiatan or active sistem_blok) override this lock.
 */
export function resolveEffectiveSemesterStatus(
  pengaturanRows: any[] | null | undefined,
  targetDate: string,
  hasExplicitActivity: boolean = false
): EffectiveSemesterStatus {
  const { mulai, akhir } = extractEffectiveSemesterBounds(pengaturanRows);
  return resolveEffectiveSemesterStatusFromBounds(mulai, akhir, targetDate, hasExplicitActivity);
}

/**
 * Pure bounds-based effective semester evaluator (useful when bounds are already extracted).
 */
export function resolveEffectiveSemesterStatusFromBounds(
  mulaiRaw: string | null | undefined,
  akhirRaw: string | null | undefined,
  targetDate: string,
  hasExplicitActivity: boolean = false
): EffectiveSemesterStatus {
  const mulai = normalizeCalendarDateStr(mulaiRaw) || null;
  const akhir = normalizeCalendarDateStr(akhirRaw) || null;
  const dateStr = normalizeCalendarDateStr(targetDate) || String(targetDate || '').slice(0, 10);

  if (!dateStr || hasExplicitActivity) {
    return {
      isOutsideEffectiveSemester: false,
      phase: 'within',
      mulai,
      akhir,
      keterangan: null,
      lockedReason: null,
    };
  }

  if (akhir && dateStr > akhir) {
    return {
      isOutsideEffectiveSemester: true,
      phase: 'after_end',
      mulai,
      akhir,
      keterangan: 'Waktu Efektif Semester Telah Berakhir',
      lockedReason: `Waktu efektif semester telah berakhir (berakhir pada ${akhir}). Presensi, Jurnal, dan Piket tidak dibuka.`,
    };
  }

  if (mulai && dateStr < mulai) {
    return {
      isOutsideEffectiveSemester: true,
      phase: 'before_start',
      mulai,
      akhir,
      keterangan: 'Waktu Efektif Semester Belum Dimulai',
      lockedReason: `Waktu efektif semester belum dimulai (dimulai pada ${mulai}). Presensi, Jurnal, dan Piket tidak dibuka.`,
    };
  }

  return {
    isOutsideEffectiveSemester: false,
    phase: 'within',
    mulai,
    akhir,
    keterangan: null,
    lockedReason: null,
  };
}
