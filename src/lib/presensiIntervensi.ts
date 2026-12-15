import { SupabaseClient } from '@supabase/supabase-js';
import { getWitaTimeStr, getWitaDayName, getWitaDateStr, formatPresensiTime } from '@/lib/wita';
import { isStudentEligibleForSubject } from '@/lib/agamaFilter';
import { parseLegacyOrModernAttendance, parseBlokItem } from '@/lib/workflow';
import { getCachedPengaturan, getCachedSistemBlokToday } from '@/lib/schoolDataCache';

export type IntervensiPhase = 'pagi' | 'kbm' | 'pulang' | 'malam_tutup';

export interface WaliIntervensiCheck {
  allowed: boolean;
  phase: IntervensiPhase;
  label: string;
  pesan: string;
}

export interface JadwalIntervensiWali {
  batasPagi: string;
  batasPagiPiket?: string;
  jamPulangMulai: string;
  jamPulangPiketAkhir?: string;
  jamBatasMalam: string;
}

/**
 * Normalizes time string to HH:mm, leveraging formatPresensiTime for rich format support.
 */
function normalizeTime(t: string): string {
  const formatted = formatPresensiTime(t);
  if (formatted) return formatted;
  const parts = (t || '').replace(/\./g, ':').split(':');
  const hh = (parts[0] || '0').padStart(2, '0');
  const mm = (parts[1] || '0').padStart(2, '0');
  return `${hh}:${mm}`;
}

/**
 * Adds minutes to a 'HH:mm' time string and returns formatted 'HH:mm'.
 */
export function addMinutesToTime(timeStr: string, minutesToAdd: number): string {
  try {
    if (typeof minutesToAdd !== 'number' || isNaN(minutesToAdd)) return timeStr;
    const formatted = formatPresensiTime(timeStr);
    const parts = (formatted || timeStr || '00:00').replace(/\./g, ':').split(':');
    const hh = parseInt(parts[0] || '0', 10);
    const mm = parseInt(parts[1] || '0', 10);
    const totalMinutes = hh * 60 + mm + minutesToAdd;
    const positiveMinutes = ((totalMinutes % 1440) + 1440) % 1440;
    const newHh = Math.floor(positiveMinutes / 60);
    const newMm = positiveMinutes % 60;
    return `${String(newHh).padStart(2, '0')}:${String(newMm).padStart(2, '0')}`;
  } catch {
    return timeStr;
  }
}

/**
 * Normalizes and compares whether currentTime is within or at the cutoff time (used by Guru Piket pagi).
 * Returns true if intervention is permitted (currentTime <= cutoffTime).
 */
export function isIntervensiAllowed(
  cutoffTime: string = '08:00',
  currentTimeStr?: string
): boolean {
  try {
    const rawCurrent = (currentTimeStr || getWitaTimeStr() || '00:00').trim();
    const rawCutoff = (cutoffTime || '08:00').trim();

    const currentNorm = normalizeTime(rawCurrent);
    const cutoffNorm = normalizeTime(rawCutoff);

    return currentNorm <= cutoffNorm;
  } catch {
    return false;
  }
}

/**
 * Checks whether Guru Piket is permitted to record student pulang attendance.
 * Rule: Guru Piket has access from jamPulangMulai up to 60 minutes after (jamPulangPiketAkhir).
 */
export function isPiketPulangAllowed(
  jamPulangMulai: string = '11:00',
  currentTimeStr?: string
): { allowed: boolean; pesan: string; batasAkhir: string } {
  try {
    const rawCurrent = (currentTimeStr || getWitaTimeStr() || '00:00').trim();
    const current = normalizeTime(rawCurrent);
    const pulangStart = normalizeTime(jamPulangMulai || '11:00');
    const pulangEnd = normalizeTime(addMinutesToTime(pulangStart, 60));

    if (current < pulangStart) {
      return {
        allowed: false,
        batasAkhir: pulangEnd,
        pesan: `Presensi pulang siswa baru dapat diinput mulai jam pulang guru (pk. ${pulangStart} WITA).`
      };
    }

    if (current <= pulangEnd) {
      return {
        allowed: true,
        batasAkhir: pulangEnd,
        pesan: `Hak akses Guru Piket aktif untuk presensi pulang siswa (s.d. pk. ${pulangEnd} WITA, alokasi 1 jam).`
      };
    }

    return {
      allowed: false,
      batasAkhir: pulangEnd,
      pesan: `Akses presensi pulang Guru Piket telah berakhir (hanya aktif hingga 1 jam setelah jam pulang guru pk. ${pulangEnd} WITA).`
    };
  } catch {
    return {
      allowed: false,
      batasAkhir: '12:00',
      pesan: 'Status presensi pulang tidak dapat diproses.'
    };
  }
}

function isTimeStringVal(val: any): boolean {
  return typeof val === 'string' && /\d{1,2}[:.]\d{1,2}/.test(val);
}

/**
 * Normalizes class strings by removing 'Kelas ' prefix, stripping punctuation (spaces, dashes, dots, underscores),
 * and lowercasing for robust comparison.
 */
export function normalizeClassKey(val: any): string {
  if (!val) return '';
  const raw = typeof val === 'string' ? val : (val.kelas || val.nama_kelas || val.kelas_binaan || '');
  return String(raw)
    .trim()
    .toLowerCase()
    .replace(/^kelas\s+/i, '')
    .replace(/[\s_\-.]+/g, '');
}

/**
 * Standardizes Indonesian grade notations (e.g., 'viia' -> '7a', 'xmerdekaa' -> '10merdekaa', 'via' -> '6a').
 */
export function canonicalizeGradeNotation(s: string): string {
  return s
    .replace(/^xii(?=[a-z0-9]|$)/i, '12')
    .replace(/^xi(?=[a-z0-9]|$)/i, '11')
    .replace(/^x(?=[a-z0-9]|$)/i, '10')
    .replace(/^ix(?=[a-z0-9]|$)/i, '9')
    .replace(/^viii(?=[a-z0-9]|$)/i, '8')
    .replace(/^vii(?=[a-z0-9]|$)/i, '7')
    .replace(/^vi(?=[a-z0-9]|$)/i, '6')
    .replace(/^v(?=[a-z0-9]|$)/i, '5')
    .replace(/^iv(?=[a-z0-9]|$)/i, '4')
    .replace(/^iii(?=[a-z0-9]|$)/i, '3')
    .replace(/^ii(?=[a-z0-9]|$)/i, '2')
    .replace(/^i(?=[a-z0-9]|$)/i, '1');
}

export function toCanonicalClass(val: any): string {
  return canonicalizeGradeNotation(normalizeClassKey(val));
}

export function extractAssignedClasses(user: any): string[] {
  const result: string[] = [];
  if (!user) return result;

  const add = (val: any) => {
    if (!val) return;
    if (typeof val === 'string') {
      val.split(/[,;/]+/).forEach(v => {
        const t = v.trim();
        if (t) result.push(t);
      });
    } else if (Array.isArray(val)) {
      val.forEach(item => add(item));
    } else if (typeof val === 'object') {
      if (val.kelas) add(val.kelas);
      if (val.nama_kelas) add(val.nama_kelas);
      if (val.kelas_binaan) add(val.kelas_binaan);
    }
  };

  add(user.assignedKelas);
  add(user.assigned_kelas);
  add(user.kelas_binaan);
  add(user.penugasan?.kelas_binaan);
  add(user.penugasan?.kelas);
  add(user.penugasan?.nama_kelas);
  add(user.penugasan?.assignedKelas);
  add(user.penugasan?.assigned_kelas);
  add(user.penugasan?.wali_kelas);
  add(user.wali_kelas);
  add(user.waliKelas);
  add(user.kelas);
  add(user.nama_kelas);
  add(user.kelas_wali);

  return result;
}

/**
 * Checks student attendance intervention permission specifically for Wali Kelas.
 * Window 1 (Pagi): currentTime <= batasPagi (default 12:00 WITA)
 * Window 2 (Pulang): jamPulangMulai s.d. 60 menit setelah jam pulang (selaras Guru Piket)
 * Evening access (22:00 WITA) is eliminated; locked after 60-minute window ends.
 *
 * R1 & R2: Homeroom teachers (Wali Kelas) retain full permission to intervene in student
 * attendance for their assigned class even if their own teacher attendance status on that day
 * is Dinas Luar, Izin, Sakit, Cuti, or any other non-present status.
 */
export function isWaliKelasIntervensiAllowed(
  batasPagi: string = '12:00',
  jamPulangMulai: string = '11:00',
  jamBatasMalam?: string | { status?: string; jenis_presensi?: string; detail_izin?: string; tipe_absen?: string } | null,
  currentTimeStr?: string | { status?: string; jenis_presensi?: string; detail_izin?: string; tipe_absen?: string } | null,
  teacherStatusOrPresensi?: string | { status?: string; jenis_presensi?: string; detail_izin?: string; tipe_absen?: string } | null
): WaliIntervensiCheck {
  try {
    let effectiveCurrentTime: string | undefined = undefined;

    if (typeof currentTimeStr === 'string' && isTimeStringVal(currentTimeStr)) {
      effectiveCurrentTime = currentTimeStr;
    }

    const rawCurrent = (effectiveCurrentTime || getWitaTimeStr() || '00:00').trim();
    const current = normalizeTime(rawCurrent);
    const pagi = normalizeTime(batasPagi || '12:00');
    const pulangStart = normalizeTime(jamPulangMulai || '11:00');
    const pulangEnd = normalizeTime(addMinutesToTime(pulangStart, 60));

    // 1. Jendela Pulang (jamPulangMulai s.d. jamPulangMulai + 60m)
    // Selaras dengan Guru Piket: aktif tepat 1 jam (60 menit)
    if (current >= pulangStart && current <= pulangEnd) {
      return {
        allowed: true,
        phase: 'pulang',
        label: `Presensi Pulang Siswa (s.d. pk. ${pulangEnd})`,
        pesan: `Alokasi presensi pulang aktif selaras Guru Piket & Wali Kelas hingga pukul ${pulangEnd} WITA (60 menit pasca jam pulang).`
      };
    }

    // 2. Jika sudah melewati batas 1 jam kepulangan (current > pulangEnd)
    // Akses malam 22:00 dihapus sehingga intervensi terkunci penuh
    if (current > pulangEnd) {
      return {
        allowed: false,
        phase: 'malam_tutup',
        label: `Terkunci (Lewat pk. ${pulangEnd})`,
        pesan: `Batas waktu penyesuaian presensi siswa untuk hari ini telah berakhir (hanya aktif hingga 1 jam setelah jam pulang pk. ${pulangEnd} WITA).`
      };
    }

    // 3. Jendela Pagi (s.d. 12:00 WITA dan sebelum jam pulang mulai)
    if (current <= pagi && current < pulangStart) {
      return {
        allowed: true,
        phase: 'pagi',
        label: `Buka Pagi (s.d. pk. ${pagi})`,
        pesan: `Presensi siswa dibuka sebelum & selama KBM pagi (s.d. pk. ${pagi} WITA).`
      };
    }

    // 4. Jendela KBM (antara batas pagi 12:00 dan jam pulang mulai, jika jam pulang > 12:00)
    return {
      allowed: false,
      phase: 'kbm',
      label: `Terkunci KBM (Buka pk. ${pulangStart})`,
      pesan: `KBM sedang berlangsung dan presensi dikelola oleh Guru Mapel. Wali Kelas dapat menginput presensi pulang mulai pk. ${pulangStart} s.d. ${pulangEnd} WITA.`
    };
  } catch {
    return {
      allowed: false,
      phase: 'malam_tutup',
      label: 'Terkunci',
      pesan: 'Status intervensi tidak dapat diproses.'
    };
  }
}

export interface WaliKelasIntervensiAuthCheck {
  allowed: boolean;
  isWaliKelas: boolean;
  reason: string;
  teacherStatus?: string;
}

function normalizeNipIdentity(val: unknown): string {
  const digits = String(val ?? '')
    .trim()
    .replace(/[\s.\-_\/]+/g, '');
  if (!digits || digits.length < 5 || /^0+$/.test(digits)) return '';
  return digits.toLowerCase();
}

function cleanTeacherNameIdentity(str: string): string {
  const base = (str || '')
    .split(',')[0]
    .replace(/\s+/g, ' ')
    .trim();
  if (!base) return '';

  // Strip Indonesian front academic/honorific prefixes (with or without space after dot)
  let cleaned = base.replace(
    /^(?:(?:prof|dr|dra|drs|ir|hj|h|kh|k\.h|ustadzah|ustadz|ust|bpk|bp|ibu|ny|tn)(?:\.\s*|\s+))+/i,
    ''
  );

  // Strip repeated Indonesian trailing academic degrees written without comma
  const suffixRe =
    /(?:^|\s+)(?:s\.?pd\.?(?:i|sd|gr)?|m\.?pd\.?(?:i)?|s\.?kom|m\.?kom|s\.?ag|m\.?ag|s\.?si|m\.?si|s\.?e\.?(?:i)?|m\.?m|s\.?t\.?(?:p)?|m\.?t|s\.?h|m\.?h|s\.?sos|m\.?sos|s\.?psi|m\.?psi|s\.?or|m\.?or|s\.?sn|m\.?sn|s\.?hum|m\.?hum|s\.?fil|s\.?p|s\.?pt|s\.?kep|s\.?farm|a\.?md(?:\.\w+)?|a\.?ma(?:\.pd)?|ph\.?d|b\.?sc|m\.?sc|gr)\.?$/i;
  let prev = '';
  while (cleaned && cleaned !== prev) {
    prev = cleaned;
    cleaned = cleaned.replace(suffixRe, '').trim();
  }

  return cleaned
    .replace(/\./g, ' ')
    .replace(/\s+/g, ' ')
    .toLowerCase()
    .trim();
}

/**
 * Enriches an authenticated user object with its linked `data_guru` identity
 * (`data_guru_id`, `nip`, `data_guru_nama`) so `wali_kelas.guru_id` (FK to `data_guru.id`)
 * matches deterministically even when `users.nama` differs from `data_guru.nama_guru`.
 */
export function enrichUserWithGuruRecord<T extends Record<string, any>>(
  user: T | null | undefined,
  guruRows: Array<{ id?: string; user_id?: string | null; nip?: string | null; nama_guru?: string | null; wali_kelas?: any }> | null | undefined
): T | null | undefined {
  if (!user || !Array.isArray(guruRows) || guruRows.length === 0) return user;

  const uid = user.id ? String(user.id) : '';
  const userNips = [user.nip, user.username].map(normalizeNipIdentity).filter(Boolean);
  const cleanUserNama = cleanTeacherNameIdentity(user.nama || user.name || '');

  const matched =
    (uid && guruRows.find(g => g && (String(g.user_id || '') === uid || String(g.id || '') === uid))) ||
    (userNips.length > 0 && guruRows.find(g => {
      const gNip = normalizeNipIdentity(g?.nip);
      return Boolean(gNip && userNips.includes(gNip));
    })) ||
    (cleanUserNama && guruRows.find(g => {
      const gNama = cleanTeacherNameIdentity(g?.nama_guru || '');
      return Boolean(gNama && (gNama === cleanUserNama || (gNama.length >= 4 && cleanUserNama.length >= 4 && (gNama.includes(cleanUserNama) || cleanUserNama.includes(gNama)))));
    })) ||
    null;

  if (!matched) return user;

  return {
    ...user,
    data_guru_id: user.data_guru_id || matched.id || undefined,
    data_guru_nip: matched.nip || undefined,
    data_guru_nama: matched.nama_guru || undefined,
    nip: user.nip || matched.nip || undefined,
  };
}

/**
 * Checks whether an authenticated user matches a wali_kelas database record.
 * Resilient against:
 * - Varied ID fields (user.id, user.data_guru_id, user.guru_id, user.user_id vs w.guru_id, w.user_id, w.data_guru_id)
 * - Single and compound academic titles / honorifics (Prof. Dr. Ir., Drs. H., Hj.Siti, KH., etc.)
 * - Trailing academic degrees with or without comma (S.Pd, S.Pd.I, S.Pd.Gr, M.Pd, S.Kom, etc.)
 * - NIP or username equality (tolerating spaces/hyphens and ignoring '-' placeholders)
 */
export function isMatchingWaliGuru(
  user: any,
  w: { guru_id?: string; user_id?: string; data_guru_id?: string; nama_guru?: string; nama?: string; nip?: string } | null | undefined
): boolean {
  if (!user || !w) return false;

  const userIds = [user.id, user.data_guru_id, user.guru_id, user.user_id]
    .filter(Boolean)
    .map(v => String(v).trim());
  const wIds = [(w as any).guru_id, (w as any).user_id, (w as any).data_guru_id]
    .filter(Boolean)
    .map(v => String(v).trim());
  const matchId = userIds.length > 0 && wIds.length > 0 && userIds.some(uid => wIds.includes(uid));

  const userNamesRaw = [user.nama, user.data_guru_nama, user.nama_guru]
    .map(v => String(v || '').replace(/\s+/g, ' ').toLowerCase().trim())
    .filter(Boolean);
  const wNamesRaw = [(w as any).nama_guru, (w as any).nama]
    .map(v => String(v || '').replace(/\s+/g, ' ').toLowerCase().trim())
    .filter(Boolean);

  const userNamesClean = [user.nama, user.data_guru_nama, user.nama_guru]
    .map(v => cleanTeacherNameIdentity(String(v || '')))
    .filter(Boolean);
  const wNamesClean = [(w as any).nama_guru, (w as any).nama]
    .map(v => cleanTeacherNameIdentity(String(v || '')))
    .filter(Boolean);

  const matchName = Boolean(
    userNamesRaw.some(un => wNamesRaw.includes(un)) ||
    userNamesClean.some(un => wNamesClean.some(wn => wn === un || un.includes(wn) || wn.includes(un)))
  );

  const userNips = [user.nip, user.data_guru_nip, user.username]
    .map(normalizeNipIdentity)
    .filter(Boolean);
  const wNip = normalizeNipIdentity((w as any).nip);
  const matchNip = Boolean(wNip && userNips.includes(wNip));

  return matchId || matchName || matchNip;
}

/**
 * Validates authorization for homeroom teacher (Wali Kelas) student attendance intervention.
 * 
 * Rules:
 * 1. Admin & Superadmin are globally authorized for all classes.
 * 2. User must be authenticated and verified as the homeroom teacher of the target class.
 *    Non-homeroom users are strictly denied from intervening in student attendance.
 * 3. Verified homeroom teachers are explicitly permitted to intervene in their assigned class
 *    even when their own attendance status is Dinas Luar, Izin, Sakit, Cuti, or any non-present status.
 */
export function canWaliKelasIntervene(
  user: {
    id?: string;
    nama?: string;
    username?: string;
    nip?: string;
    role?: string;
    wali_kelas?: any;
    penugasan?: any;
    kelas_binaan?: string;
    assignedKelas?: string;
    assigned_kelas?: string;
    [key: string]: any;
  } | null | undefined,
  targetClass: string | { kelas?: string; nama_kelas?: string } | null | undefined,
  teacherStatusOrPresensi?: string | { status?: string; jenis_presensi?: string; detail_izin?: string; tipe_absen?: string } | null,
  waliKelasList?: Array<{ kelas: string; guru_id?: string; nama_guru?: string; nip?: string }> | null
): WaliKelasIntervensiAuthCheck {
  if (!user) {
    return {
      allowed: false,
      isWaliKelas: false,
      reason: 'Pengguna belum terotentikasi.'
    };
  }

  const role = (user.role || '').toLowerCase().replace(/[\s_-]+/g, '');
  const isAdmin = role === 'admin' || role === 'superadmin';

  if (isAdmin) {
    return {
      allowed: true,
      isWaliKelas: true,
      reason: 'Administrator memiliki wewenang intervensi presensi seluruh kelas.'
    };
  }

  const targetCanon = toCanonicalClass(targetClass);
  if (!targetCanon) {
    return {
      allowed: false,
      isWaliKelas: false,
      reason: 'Akses ditolak: Kelas sasaran tidak valid.'
    };
  }

  const assignedClasses = extractAssignedClasses(user);
  const isDirectlyAssigned = assignedClasses.some(c => toCanonicalClass(c) === targetCanon);

  const isAssignedInList = Boolean(
    waliKelasList &&
    waliKelasList.some(w => {
      if (toCanonicalClass(w.kelas) !== targetCanon) return false;
      return isMatchingWaliGuru(user, w);
    })
  );

  const isMatched = isDirectlyAssigned || isAssignedInList;

  if (!isMatched) {
    return {
      allowed: false,
      isWaliKelas: false,
      reason: 'Akses ditolak: Pengguna bukan wali kelas dari kelas binaan terkait.'
    };
  }

  // Teacher is verified as homeroom teacher of target class.
  const rawStatus = typeof teacherStatusOrPresensi === 'string'
    ? teacherStatusOrPresensi
    : (teacherStatusOrPresensi?.jenis_presensi || teacherStatusOrPresensi?.status || teacherStatusOrPresensi?.detail_izin ||
       user?.jenis_presensi || user?.status_presensi || user?.daily_status || user?.detail_izin || 'Hadir');

  return {
    allowed: true,
    isWaliKelas: true,
    teacherStatus: rawStatus || 'Hadir',
    reason: `Wali kelas terverifikasi berwenang melakukan intervensi presensi siswa kelas binaan (status presensi guru: ${rawStatus || 'Aktif'}).`
  };
}

export const isWaliKelasIntervensiAuthorized = canWaliKelasIntervene;
export const validateWaliKelasIntervensi = canWaliKelasIntervene;

/**
 * Fetches the school-specific student attendance intervention cutoff time (default: '08:00').
 */
export async function fetchBatasIntervensiSiswa(
  supabaseClient: SupabaseClient | any,
  sekolahId?: string | null
): Promise<string> {
  try {
    if (typeof window !== 'undefined') {
      const rows = await getCachedPengaturan(sekolahId);
      const found = (rows || []).find(
        (r: any) => String(r?.key || '').toLowerCase() === 'jam_batas_intervensi_siswa' && r?.value
      );
      return found?.value || '08:00';
    }

    let q = supabaseClient
      .from('pengaturan')
      .select('value')
      .eq('key', 'jam_batas_intervensi_siswa');

    if (sekolahId) {
      q = q.eq('sekolah_id', sekolahId);
    }

    const { data } = await q.maybeSingle();
    return data?.value || '08:00';
  } catch {
    return '08:00';
  }
}

/**
 * Fetches the complete schedule configuration for Wali Kelas and Piket intervention windows.
 * Uses schoolDataCache in browser runtime to avoid redundant Supabase queries and respects
 * school-wide Sistem Blok `override_jam_pulang_mulai` for today.
 */
export async function fetchJadwalIntervensiWali(
  supabaseClient: SupabaseClient | any,
  sekolahId?: string | null
): Promise<JadwalIntervensiWali> {
  try {
    let rows: any[] | null = null;
    if (typeof window !== 'undefined') {
      rows = await getCachedPengaturan(sekolahId);
    } else {
      let q = supabaseClient
        .from('pengaturan')
        .select('key, value, jam_pulang_jumat')
        .in('key', ['jam_batas_intervensi_siswa', 'jam_pulang_mulai', 'jam_pulang_jumat', 'jam_pulang_akhir']);

      if (sekolahId) {
        q = q.eq('sekolah_id', sekolahId);
      }

      const { data } = await q;
      rows = data || [];
    }

    const configMap: Record<string, string> = {};
    let fallbackJumatCol = '';
    if (rows) {
      rows.forEach((item: any) => {
        const lowerKey = String(item?.key || '').toLowerCase();
        if (lowerKey && item.value) configMap[lowerKey] = String(item.value);
        if (!fallbackJumatCol && item?.jam_pulang_jumat) {
          fallbackJumatCol = String(item.jam_pulang_jumat);
        }
      });
    }

    const isJumat = getWitaDayName() === 'Jumat';
    let effectivePulang = isJumat
      ? (configMap.jam_pulang_jumat || fallbackJumatCol || configMap.jam_pulang_mulai || '11:00')
      : (configMap.jam_pulang_mulai || '11:00');

    // Respect school-wide active Sistem Blok override_jam_pulang_mulai (cached in browser)
    try {
      const todayStr = getWitaDateStr();
      let blokRows: any[] = [];
      if (typeof window !== 'undefined') {
        blokRows = await getCachedSistemBlokToday(todayStr, sekolahId);
      } else if (supabaseClient?.from) {
        let bq = supabaseClient
          .from('sistem_blok')
          .select('*')
          .lte('tanggal_mulai', todayStr)
          .gte('tanggal_selesai', todayStr);
        if (sekolahId) bq = bq.eq('sekolah_id', sekolahId);
        const { data: bData } = await bq;
        blokRows = bData || [];
      }
      const parsedSchoolBlok = (blokRows || [])
        .map((r: any) => parseBlokItem(r))
        .find((b: any) => {
          const tipe = String(b?.tipe_target || 'sekolah').toLowerCase().trim();
          return tipe === 'sekolah' && Boolean(b?.override_jam_pulang_mulai);
        });
      if (parsedSchoolBlok?.override_jam_pulang_mulai) {
        effectivePulang = parsedSchoolBlok.override_jam_pulang_mulai;
      }
    } catch {}

    const pulangAkhir60m = addMinutesToTime(effectivePulang, 60);
    const configuredBatasIntervensi = normalizeTime(configMap.jam_batas_intervensi_siswa || '08:00');
    const batasPagiWali = configuredBatasIntervensi > '12:00'
      ? configuredBatasIntervensi
      : '12:00';

    return {
      batasPagi: batasPagiWali,
      batasPagiPiket: configuredBatasIntervensi,
      jamPulangMulai: effectivePulang,
      jamPulangPiketAkhir: pulangAkhir60m,
      jamBatasMalam: pulangAkhir60m // Ditutup 1 jam pasca jam pulang (akses malam 22:00 dinonaktifkan)
    };
  } catch {
    return {
      batasPagi: '12:00',
      batasPagiPiket: '08:00',
      jamPulangMulai: '11:00',
      jamPulangPiketAkhir: '12:00',
      jamBatasMalam: '12:00'
    };
  }
}

/**
 * Extracts the maximum numeric teaching hour (jam_ke) from string or number.
 * e.g. "Jam 5" -> 5, "3-4" -> 4, 3 -> 3.
 */
export function extractMaxJamKe(jamKeValue: any): number {
  if (typeof jamKeValue === 'number') return isNaN(jamKeValue) ? 0 : jamKeValue;
  if (!jamKeValue) return 0;
  if (typeof jamKeValue === 'object' && jamKeValue !== null) {
    if ('jam_ke' in jamKeValue) return extractMaxJamKe(jamKeValue.jam_ke);
    if ('jam' in jamKeValue) return extractMaxJamKe(jamKeValue.jam);
    if ('value' in jamKeValue) return extractMaxJamKe(jamKeValue.value);
  }
  const str = String(jamKeValue);
  const matches = str.match(/\d+/g);
  if (matches && matches.length > 0) {
    const numbers = matches.map(n => parseInt(n, 10)).filter(n => !isNaN(n));
    if (numbers.length > 0) return Math.max(...numbers);
  }

  // Roman numeral support (e.g. "Jam ke-IV", "Jam ke-VII", "Jam IX", "X", "Jam III - IV")
  const romanMap: Record<string, number> = {
    'xii': 12, 'xi': 11, 'x': 10, 'ix': 9,
    'viii': 8, 'vii': 7, 'vi': 6, 'v': 5, 'iv': 4,
    'iii': 3, 'ii': 2, 'i': 1
  };
  const words = str.toLowerCase().replace(/[^a-z0-9]/g, ' ').split(/\s+/).filter(Boolean);
  const romanNumbers = words
    .map(w => romanMap[w])
    .filter((n): n is number => n !== undefined);
  if (romanNumbers.length > 0) {
    return Math.max(...romanNumbers);
  }
  return 0;
}

function hasAttendanceData(journal: any): boolean {
  if (!journal) return false;
  if (journal.absensi_siswa) {
    if (typeof journal.absensi_siswa === 'object' && journal.absensi_siswa !== null) {
      if (Object.keys(journal.absensi_siswa).length > 0) return true;
    } else if (typeof journal.absensi_siswa === 'string') {
      const trimmed = journal.absensi_siswa.trim();
      const stripped = trimmed.replace(/\s+/g, '');
      if (stripped !== '' && stripped !== '{}' && stripped !== 'null' && stripped !== 'undefined') {
        try {
          const parsed = JSON.parse(trimmed);
          if (typeof parsed === 'object' && parsed !== null) {
            if (Object.keys(parsed).length > 0) return true;
          } else {
            return true;
          }
        } catch {
          return true;
        }
      }
    }
  }
  if (journal.kehadiran_murid && String(journal.kehadiran_murid).trim() !== '') return true;
  if (journal.detail_absen && String(journal.detail_absen).trim() !== '') return true;
  return false;
}

/**
 * Finds the KBM teaching journal with the latest teaching hour (jam_ke) for that day,
 * prioritizing journals with recorded student attendance data.
 * If an optional student is provided, candidate journals are filtered to those the student is eligible for.
 */
export function findLastKbmJournal(journals: any[], student?: any): any {
  if (!journals || journals.length === 0) return null;
  let candidateJournals = journals;
  if (student && typeof student === 'object') {
    candidateJournals = journals.filter(j => !j?.mapel || isStudentEligibleForSubject(student, j.mapel));
  }
  const validJournals = candidateJournals.filter(j => j && typeof j === 'object');
  if (validJournals.length === 0) return null;
  const withAttendance = validJournals.filter(hasAttendanceData);
  const candidates = withAttendance.length > 0 ? withAttendance : validJournals;
  const sorted = candidates.slice().sort((a, b) => {
    const jamA = extractMaxJamKe(a?.jam_ke);
    const jamB = extractMaxJamKe(b?.jam_ke);
    if (jamB !== jamA) return jamB - jamA;
    const timeA = String(a?.timestamp || a?.created_at || '');
    const timeB = String(b?.timestamp || b?.created_at || '');
    return timeB.localeCompare(timeA);
  });
  return sorted[0] || null;
}

export interface DailyAttendanceResolved {
  status: 'Hadir' | 'Sakit' | 'Izin' | 'Alpa' | 'Bolos' | '';
  isFallback: boolean;
  source: string;
  keterangan?: string;
}

/**
 * Resolves daily attendance for a student:
 * - If Wali Kelas already recorded attendance, that record is canonical.
 * - Canonical excused statuses (Sakit / Izin) from Wali Kelas are preserved and never overridden as Bolos.
 * - If Wali Kelas has not recorded attendance, dynamically falls back to the last KBM session's attendance.
 * - Aturan Bolos: Hadir di awal (datang pagi / gerbang / kelas pagi) namun Alfa di sesi KBM jam terakhir -> Otomatis Bolos (B).
 */
const normDailyStatus = (st: string | null | undefined): 'Hadir' | 'Sakit' | 'Izin' | 'Alpa' | 'Bolos' | '' => {
  if (!st) return '';
  const s = st.trim().toLowerCase();
  if (s === 'hadir' || s === 'h') return 'Hadir';
  if (s === 'sakit' || s === 's') return 'Sakit';
  if (s === 'izin' || s === 'i') return 'Izin';
  if (s === 'alpa' || s === 'alfa' || s === 'alpha' || s === 'a') return 'Alpa';
  if (s === 'bolos' || s === 'b') return 'Bolos';
  return '';
};

const mapJournalCode = (rawCode: any): 'Hadir' | 'Sakit' | 'Izin' | 'Alpa' | 'Bolos' | '' => {
  if (!rawCode) return '';
  const extracted = (typeof rawCode === 'object' && rawCode !== null)
    ? (rawCode.status || rawCode.s || rawCode.code || '')
    : rawCode;
  const code = String(extracted).trim().toUpperCase();
  if (code === 'A' || code === 'ALFA' || code === 'ALPA' || code === 'ALPHA') return 'Alpa';
  if (code === 'B' || code === 'BOLOS') return 'Bolos';
  if (code === 'S' || code === 'SAKIT') return 'Sakit';
  if (code === 'I' || code === 'IZIN') return 'Izin';
  if (code === 'H' || code === 'HADIR') return 'Hadir';
  return '';
};

function extractStudentStatusFromJournal(
  student: {
    id?: string;
    nisn?: string;
    nama_siswa: string;
    agama?: string | null;
    status_agama?: string | null;
    religion?: string | null;
  },
  journal: any | null | undefined
): 'Hadir' | 'Sakit' | 'Izin' | 'Alpa' | 'Bolos' | '' {
  if (!journal) return '';
  if (journal?.mapel && !isStudentEligibleForSubject(student, journal.mapel)) {
    return '';
  }

  let status: 'Hadir' | 'Sakit' | 'Izin' | 'Alpa' | 'Bolos' | '' = '';
  const absensiJson = parseLegacyOrModernAttendance(
    journal.absensi_siswa,
    journal.detail_absen,
    journal.kehadiran_murid
  );

  const combinedText = `${journal.kehadiran_murid || ''} ${typeof journal.absensi_siswa === 'string' ? journal.absensi_siswa : ''} ${journal.detail_absen || ''}`.toLowerCase();
  const isSemuaHadir = /semua\s*hadir|hadir\s*semua|semua\s*siswa\s*hadir/i.test(combinedText);

  if (absensiJson && Object.keys(absensiJson).length > 0) {
    let val = (student.nisn !== undefined && student.nisn !== null && absensiJson[student.nisn] !== undefined)
      ? absensiJson[student.nisn]
      : (student.nama_siswa && (absensiJson[student.nama_siswa] !== undefined || absensiJson[student.nama_siswa.trim().toLowerCase()] !== undefined))
        ? (absensiJson[student.nama_siswa] || absensiJson[student.nama_siswa.trim().toLowerCase()])
        : (student.id && absensiJson[student.id] !== undefined)
          ? absensiJson[student.id]
          : undefined;

    if (val === undefined && student.nisn !== undefined && student.nisn !== null) {
      const cleanNisn = String(student.nisn).trim();
      const foundNisnKey = Object.keys(absensiJson).find(k => k.trim() === cleanNisn);
      if (foundNisnKey) val = absensiJson[foundNisnKey];
    }

    if (val === undefined && student.nama_siswa) {
      const lowerName = String(student.nama_siswa).trim().toLowerCase();
      const foundKey = Object.keys(absensiJson).find(k => k.trim().toLowerCase() === lowerName);
      if (foundKey) val = absensiJson[foundKey];
    }

    if (val !== undefined) {
      status = mapJournalCode(val);
    }
  }

  if (!status && (journal.detail_absen || journal.kehadiran_murid)) {
    const detail = `${journal.detail_absen || ''} ${journal.kehadiran_murid || ''}`;
    const identifiers = [
      student.nama_siswa ? String(student.nama_siswa).trim() : '',
      (student.nisn !== undefined && student.nisn !== null) ? String(student.nisn).trim() : ''
    ].filter(Boolean) as string[];

    for (const idStr of identifiers) {
      if (status) break;
      const escaped = idStr.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

      const postfixRegex = new RegExp(`(?:^|\\b)${escaped}\\b\\s*(?:[-:=—–]|\\(|\\b)\\s*([a-zA-Z]+)\\)?`, 'i');
      const match = detail.match(postfixRegex);
      if (match && match[1]) {
        const parsed = mapJournalCode(match[1]);
        if (parsed) {
          status = parsed;
          break;
        }
      }

      const linesOrClauses = detail.split(/[\r\n;]+/).map(s => s.trim()).filter(Boolean);
      const lowerId = idStr.toLowerCase();
      for (const segment of linesOrClauses) {
        const segLower = segment.toLowerCase();
        if (segLower.includes(lowerId)) {
          const idxId = segLower.indexOf(lowerId);
          const idxSakit = segLower.lastIndexOf('sakit', idxId);
          const idxIzin = segLower.lastIndexOf('izin', idxId);
          const idxAlpa = Math.max(
            segLower.lastIndexOf('alpa', idxId),
            segLower.lastIndexOf('alfa', idxId),
            segLower.lastIndexOf('alpha', idxId)
          );
          const idxBolos = segLower.lastIndexOf('bolos', idxId);
          const idxHadir = segLower.lastIndexOf('hadir', idxId);

          const maxIdx = Math.max(idxSakit, idxIzin, idxAlpa, idxBolos, idxHadir);
          if (maxIdx !== -1) {
            if (maxIdx === idxBolos) status = 'Bolos';
            else if (maxIdx === idxAlpa) status = 'Alpa';
            else if (maxIdx === idxSakit) status = 'Sakit';
            else if (maxIdx === idxIzin) status = 'Izin';
            else if (maxIdx === idxHadir) status = 'Hadir';
            break;
          }
        }
      }

      if (!status) {
        const detailLower = detail.toLowerCase();
        if (detailLower.includes(lowerId)) {
          const idxId = detailLower.indexOf(lowerId);
          const idxSakit = detailLower.lastIndexOf('sakit', idxId);
          const idxIzin = detailLower.lastIndexOf('izin', idxId);
          const idxAlpa = Math.max(
            detailLower.lastIndexOf('alpa', idxId),
            detailLower.lastIndexOf('alfa', idxId),
            detailLower.lastIndexOf('alpha', idxId)
          );
          const idxBolos = detailLower.lastIndexOf('bolos', idxId);
          const idxHadir = detailLower.lastIndexOf('hadir', idxId);

          const maxIdx = Math.max(idxSakit, idxIzin, idxAlpa, idxBolos, idxHadir);
          if (maxIdx !== -1) {
            if (maxIdx === idxBolos) status = 'Bolos';
            else if (maxIdx === idxAlpa) status = 'Alpa';
            else if (maxIdx === idxSakit) status = 'Sakit';
            else if (maxIdx === idxIzin) status = 'Izin';
            else if (maxIdx === idxHadir) status = 'Hadir';
          }
        }
      }
    }
  }

  if (!status) {
    if (isSemuaHadir) {
      status = 'Hadir';
    } else if (absensiJson && Object.keys(absensiJson).length > 0) {
      const jsonValues = Object.values(absensiJson).map(v => {
        if (typeof v === 'object' && v !== null) {
          return String((v as any).status || (v as any).s || (v as any).code || '').trim().toUpperCase();
        }
        return String(v).trim().toUpperCase();
      });
      const hasExplicitHadir = jsonValues.some(v => v === 'H' || v === 'HADIR');
      if (!hasExplicitHadir) {
        status = 'Hadir';
      }
    }
  }

  return status;
}

export function resolveDailyStudentAttendance(
  student: {
    id?: string;
    nisn?: string;
    nama_siswa: string;
    agama?: string | null;
    status_agama?: string | null;
    religion?: string | null;
  },
  classAbsensiRecord: { status?: string; keterangan?: string | null } | null | undefined,
  hasMorningPresence: boolean,
  lastKbmJournal?: any | null
): DailyAttendanceResolved {
  const activeJournal = (lastKbmJournal?.mapel && !isStudentEligibleForSubject(student, lastKbmJournal.mapel))
    ? null
    : lastKbmJournal;

  const lastKbmStatus = extractStudentStatusFromJournal(student, activeJournal);
  const recordedStatus = normDailyStatus(classAbsensiRecord?.status);

  // 3. Excused statuses (Sakit / Izin) recorded by Wali Kelas must NEVER be overwritten as Bolos
  if (recordedStatus === 'Sakit' || recordedStatus === 'Izin') {
    return {
      status: recordedStatus,
      isFallback: false,
      source: 'Wali Kelas',
      keterangan: classAbsensiRecord?.keterangan || undefined
    };
  }

  // 4. Pre-existing canonical Bolos is preserved
  if (recordedStatus === 'Bolos') {
    return {
      status: 'Bolos',
      isFallback: false,
      source: 'Wali Kelas',
      keterangan: classAbsensiRecord?.keterangan || undefined
    };
  }

  // 5. Aturan Bolos: Hadir di awal (datang pagi gerbang / kelas pagi) namun Alfa pada sesi KBM jam terakhir
  const isMorningHadir = recordedStatus === 'Hadir' || (!recordedStatus && hasMorningPresence);

  if (isMorningHadir && (lastKbmStatus === 'Alpa' || lastKbmStatus === 'Bolos')) {
    return {
      status: 'Bolos',
      isFallback: !recordedStatus,
      source: recordedStatus ? 'Wali Kelas & KBM Terakhir (Preservasi Bolos)' : 'Fallback KBM Terakhir (Otomatis Bolos)',
      keterangan: classAbsensiRecord?.keterangan || (activeJournal ? `Terdeteksi Bolos: Hadir pagi, Alfa pada KBM Jam ${activeJournal.jam_ke || '-'}` : 'Terdeteksi Bolos')
    };
  }

  // 6. If class absensi record exists from Wali Kelas (e.g. Hadir or Alpa), preserve it
  if (recordedStatus) {
    return {
      status: recordedStatus,
      isFallback: false,
      source: 'Wali Kelas',
      keterangan: classAbsensiRecord?.keterangan || undefined
    };
  }

  // 7. Fallback dinamis ke Jurnal KBM Jam Terakhir jika Wali Kelas belum mengisi / tidak ada
  if (lastKbmStatus) {
    return {
      status: lastKbmStatus,
      isFallback: true,
      source: `Fallback Jurnal KBM (Jam ${activeJournal?.jam_ke || '-'})`,
      keterangan: `Otomatis diwarisi dari Jurnal KBM Jam ${activeJournal?.jam_ke || '-'}`
    };
  }

  // 8. Fallback gerbang pagi jika hanya ada presensi gerbang
  if (hasMorningPresence) {
    return {
      status: 'Hadir',
      isFallback: true,
      source: 'Presensi Gerbang',
      keterangan: 'Tercatat Hadir Datang di Pos Gerbang'
    };
  }

  return {
    status: '',
    isFallback: false,
    source: 'Belum Ada Data'
  };
}

/**
 * Resolves full-day attendance across ALL learning sessions on a given date:
 * - Sakit anywhere in the day (Wali Kelas or any KBM session) -> Sakit
 * - Izin anywhere in the day (if not Sakit) -> Izin
 * - Bolos anywhere in the day -> Bolos
 * - Alfa at the last KBM session after being Hadir earlier (gate/morning/earlier KBM) -> Bolos
 * - Alfa from start to finish (never Hadir earlier) -> Alpa
 * - Hadir from start to finish -> Hadir
 */
export function resolveFullDayStudentAttendance(
  student: {
    id?: string;
    nisn?: string;
    nama_siswa: string;
    agama?: string | null;
    status_agama?: string | null;
    religion?: string | null;
  },
  classAbsensiRecord: { status?: string; keterangan?: string | null } | null | undefined,
  hasMorningPresence: boolean,
  dayJournals: any[]
): DailyAttendanceResolved {
  const recordedStatus = normDailyStatus(classAbsensiRecord?.status);

  const orderedJournals = (dayJournals || [])
    .filter(j => j && typeof j === 'object' && hasAttendanceData(j))
    .filter(j => !j?.mapel || isStudentEligibleForSubject(student, j.mapel))
    .slice()
    .sort((a, b) => {
      const jamA = extractMaxJamKe(a?.jam_ke);
      const jamB = extractMaxJamKe(b?.jam_ke);
      if (jamA !== jamB) return jamA - jamB;
      const timeA = String(a?.timestamp || a?.created_at || '');
      const timeB = String(b?.timestamp || b?.created_at || '');
      return timeA.localeCompare(timeB);
    });

  const sessionStatuses = orderedJournals
    .map(j => extractStudentStatusFromJournal(student, j))
    .filter(Boolean) as Array<'Hadir' | 'Sakit' | 'Izin' | 'Alpa' | 'Bolos'>;

  if (recordedStatus === 'Sakit' || sessionStatuses.includes('Sakit')) {
    return {
      status: 'Sakit',
      isFallback: recordedStatus !== 'Sakit',
      source: recordedStatus === 'Sakit' ? 'Wali Kelas' : 'Rekap Harian KBM (Sakit)',
      keterangan: classAbsensiRecord?.keterangan || undefined
    };
  }

  if (recordedStatus === 'Izin' || sessionStatuses.includes('Izin')) {
    return {
      status: 'Izin',
      isFallback: recordedStatus !== 'Izin',
      source: recordedStatus === 'Izin' ? 'Wali Kelas' : 'Rekap Harian KBM (Izin)',
      keterangan: classAbsensiRecord?.keterangan || undefined
    };
  }

  if (recordedStatus === 'Bolos' || sessionStatuses.includes('Bolos')) {
    return {
      status: 'Bolos',
      isFallback: recordedStatus !== 'Bolos',
      source: recordedStatus === 'Bolos' ? 'Wali Kelas' : 'Rekap Harian KBM (Bolos)',
      keterangan: classAbsensiRecord?.keterangan || undefined
    };
  }

  if (sessionStatuses.length > 0) {
    const lastStatus = sessionStatuses[sessionStatuses.length - 1];
    const wasPresentEarlier =
      recordedStatus === 'Hadir' ||
      hasMorningPresence ||
      sessionStatuses.slice(0, -1).includes('Hadir');

    if (lastStatus === 'Alpa') {
      if (wasPresentEarlier) {
        return {
          status: 'Bolos',
          isFallback: !recordedStatus,
          source: 'Rekap Harian KBM (Hadir Awal, Alfa Jam Terakhir)',
          keterangan: classAbsensiRecord?.keterangan || undefined
        };
      }
      return {
        status: 'Alpa',
        isFallback: !recordedStatus,
        source: 'Rekap Harian KBM (Alfa Awal s.d. Akhir)',
        keterangan: classAbsensiRecord?.keterangan || undefined
      };
    }

    if (lastStatus === 'Hadir') {
      return {
        status: 'Hadir',
        isFallback: !recordedStatus,
        source: recordedStatus === 'Hadir' ? 'Wali Kelas' : 'Rekap Harian KBM',
        keterangan: classAbsensiRecord?.keterangan || undefined
      };
    }
  }

  return resolveDailyStudentAttendance(student, classAbsensiRecord, hasMorningPresence, null);
}
