import { supabase } from '@/lib/supabaseClient';
import { 
  getWitaDateStr, 
  getWitaTimeStr, 
  getWitaStartOfDay, 
  getWitaEndOfDay,
  getWitaTimestamp,
  getWitaDayName,
  extractWitaDateStr
} from '@/lib/wita';
import {
  getPresensiLeaveCategory,
  isGuruDiPiket,
  isJurnalMatchJadwal,
  isLateArrival,
  isBkAccount,
  isTuAccount,
  isPresensiCoveringDate,
  isTeacherNameEquivalent,
  isTeacherRecordMatch,
  resolveLinkedUserForTeacher,
  resolveSchoolLegacyGhmList,
  resolveSchoolAturanKehadiran,
  resolveTeacherAttendancePolicy,
  parseBlokItem
} from '@/lib/workflow';
import { isInvalidMapel } from '@/lib/dataIntegrityGuard';
import { resolveCalendarDayStatus, resolveEffectiveSemesterStatus, isCalendarRowCoveringDate, UNIVERSAL_SCHOOL_ID } from '@/lib/kalenderHoliday';

export interface AutoAlpaResult {
  affectedCount: number;
  details: {
    id: string;
    nama_guru: string;
    previousStatus: string;
    newStatus: string;
    sekolah_id?: string;
  }[];
  cutoffTime?: string;
  evaluatedDate?: string;
  reason?: string;
}

export interface EvaluateAutoAlpaOptions {
  force?: boolean;
}

/**
 * Safely compares two time strings (HH:MM or HH.MM).
 * Returns true if currentTime is strictly before cutoffTime.
 */
export function isBeforeCutoff(currentTime: string, cutoffTime: string): boolean {
  const normCurrent = (currentTime || '').replace('.', ':').trim();
  const normCutoff = (cutoffTime || '').replace('.', ':').trim();
  return normCurrent < normCutoff;
}

/**
 * Normalizes input date string into YYYY-MM-DD.
 */
export function normalizeDateStr(dateStr?: string): string {
  if (!dateStr) return getWitaDateStr();
  const raw = dateStr.trim();
  if (raw.includes('T')) return raw.split('T')[0];
  if (raw.includes(' ')) return raw.split(' ')[0];
  return raw;
}

/**
 * Mengembalikan tanggal kemarin dalam zona WITA (YYYY-MM-DD).
 */
export function getWitaYesterdayStr(baseDateStr?: string): string {
  const base = normalizeDateStr(baseDateStr);
  const dt = new Date(`${base}T12:00:00+08:00`);
  dt.setDate(dt.getDate() - 1);
  return getWitaDateStr(dt);
}

/**
 * Mendapatkan nama hari Indonesia dari string YYYY-MM-DD (WITA-aware, pakai jam 12:00).
 */
function getDayNameFromDate(dateStr: string): string {
  const cleanDate = normalizeDateStr(dateStr);
  const days = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  return days[new Date(cleanDate + 'T12:00:00+08:00').getDay()];
}

const PRESENSI_EVAL_COLS = 'id, nama_guru, user_id, timestamp, tipe_absen, jenis_presensi, detail_izin, status_verifikasi, tanggal_mulai, tanggal_selesai, durasi_hari, link_bukti, is_auto_checkout, sekolah_id';
const JURNAL_EVAL_COLS = 'id, nama_guru, user_id, sekolah_id, tanggal, kelas, mapel, keterangan, status_verifikasi, materi, kegiatan, jam_ke';
const JADWAL_EVAL_COLS = 'id, hari, nama_guru, user_id, sekolah_id, kelas, mapel, mata_pelajaran, jam_mulai, jam_selesai';
const evaluatedPastDatesCache = new Set<string>();

/**
 * Evaluates attendance submissions for a given date after midnight rollover (00:00 WITA).
 * - Converts rejected-but-unresubmitted records to 'Alpa'.
 * - Inserts new 'Alpa' records for teachers, Guru BK, Wali Kelas, and Tata Usaha
 *   with no attendance record at all on that day.
 */
export async function evaluateAndApplyAutoAlpa(
  targetDateStr?: string,
  sekolahId?: string,
  options?: EvaluateAutoAlpaOptions
): Promise<AutoAlpaResult> {
  const evaluatedDate = normalizeDateStr(targetDateStr);
  const todayWita = getWitaDateStr();
  const cutoffTime = '00:00';

  // 1. Auto-alpa hanya berlaku tepat pergantian hari (00:00 WITA),
  // sehingga tanggal hari ini / masa depan belum dievaluasi kecuali dipaksa (force: true).
  if (evaluatedDate >= todayWita && !options?.force) {
    return {
      affectedCount: 0,
      details: [],
      cutoffTime,
      evaluatedDate,
      reason: `Auto-alpa menunggu pergantian hari (00:00 WITA) untuk tanggal ${evaluatedDate}.`
    };
  }

  // 2. Guard hari libur seharian penuh (Minggu & Kalender Pendidikan) sebelum mutasi Alpa apa pun
  const hariEvaluasi = getDayNameFromDate(evaluatedDate);
  if (hariEvaluasi === 'Minggu') {
    return { affectedCount: 0, details: [], cutoffTime, evaluatedDate, reason: `Hari Minggu (${evaluatedDate}) adalah hari libur seharian penuh.` };
  }

  let kalenderQuery = supabase
    .from('kalender_pendidikan')
    .select('id, sekolah_id, tanggal, tanggal_mulai, tanggal_selesai, tipe, keterangan');
  if (sekolahId) {
    kalenderQuery = kalenderQuery.or(`sekolah_id.eq.${sekolahId},sekolah_id.is.null,sekolah_id.eq.${UNIVERSAL_SCHOOL_ID}`);
  }
  const { data: kalenderRows } = await kalenderQuery;

  if (sekolahId) {
    const calStatus = resolveCalendarDayStatus(kalenderRows || [], evaluatedDate, sekolahId);
    if (calStatus.isHoliday) {
      return {
        affectedCount: 0,
        details: [],
        cutoffTime,
        evaluatedDate,
        reason: `Hari libur kalender akademik (${calStatus.keterangan || 'Libur'}) berlaku seharian penuh pada ${evaluatedDate}.`
      };
    }
  } else {
    const universalRows = (kalenderRows || []).filter((c: any) =>
      !c.sekolah_id || c.sekolah_id === UNIVERSAL_SCHOOL_ID
    );
    const universalStatus = resolveCalendarDayStatus(universalRows, evaluatedDate);
    if (universalStatus.isHoliday) {
      return {
        affectedCount: 0,
        details: [],
        cutoffTime,
        evaluatedDate,
        reason: `Hari libur nasional (${universalStatus.keterangan || 'Libur'}) berlaku seharian penuh pada ${evaluatedDate}.`
      };
    }
  }

  // 3. Query all presensi_guru records for the evaluated date
  const startOfDay = getWitaStartOfDay(evaluatedDate);
  const endOfDay = getWitaEndOfDay(evaluatedDate);

  let query = supabase
    .from('presensi_guru')
    .select(PRESENSI_EVAL_COLS)
    .gte('timestamp', startOfDay)
    .lte('timestamp', endOfDay);

  if (sekolahId) {
    query = query.eq('sekolah_id', sekolahId);
  }

  const { data: records, error } = await query;
  if (error) {
    console.error('[attendanceAlpa] Error fetching attendance records:', error.message);
    throw new Error(`Failed to query attendance for ${evaluatedDate}: ${error.message}`);
  }

  const presensiRecords = (records || []).filter(rec => {
    const ts = rec.timestamp || '';
    return extractWitaDateStr(ts) === evaluatedDate || ts.startsWith(evaluatedDate) || (ts >= startOfDay && ts <= endOfDay);
  });

  // 3b. Query approved or pending multi-day leave records covering evaluatedDate
  // Multi-day leave spans [tanggal_mulai, tanggal_selesai] where status_verifikasi !== 'Ditolak'
  let multiDayQuery = supabase
    .from('presensi_guru')
    .select(PRESENSI_EVAL_COLS)
    .lte('tanggal_mulai', evaluatedDate)
    .gte('tanggal_selesai', evaluatedDate)
    .neq('status_verifikasi', 'Ditolak');

  if (sekolahId) {
    multiDayQuery = multiDayQuery.eq('sekolah_id', sekolahId);
  }

  const { data: multiDayRecords, error: multiDayError } = await multiDayQuery;
  if (multiDayError) {
    console.error('[attendanceAlpa] Error fetching multi-day leave records:', multiDayError.message);
  }

  const activeMultiDayLeaves = (multiDayRecords || []).filter(rec => {
    if (rec.status_verifikasi === 'Ditolak') return false;
    if (isLateArrival(rec)) return false;
    const isLeaveType = ['Sakit', 'Izin', 'Dinas Luar'].includes(rec.jenis_presensi) ||
      rec.detail_izin === 'Sakit' || (rec.detail_izin && rec.detail_izin.includes('Izin'));
    if (!isLeaveType) return false;
    if (rec.tanggal_mulai && rec.tanggal_selesai) {
      return evaluatedDate >= rec.tanggal_mulai && evaluatedDate <= rec.tanggal_selesai;
    }
    return false;
  });

  // 4. Identify unresubmitted rejected records
  // Group all records by teacher name (normalized)
  const teacherRecordsMap = new Map<string, typeof presensiRecords>();
  for (const rec of presensiRecords) {
    const teacherKey = (rec.nama_guru || '').toLowerCase().trim();
    if (!teacherKey) continue;
    if (!teacherRecordsMap.has(teacherKey)) {
      teacherRecordsMap.set(teacherKey, []);
    }
    teacherRecordsMap.get(teacherKey)!.push(rec);
  }

  const details: AutoAlpaResult['details'] = [];

  for (const [teacherKey, teacherRecs] of teacherRecordsMap.entries()) {
    // Check if teacher has approved leave or active multi-day leave
    const hasApprovedLeave = teacherRecs.some(
      r => ['Sakit', 'Izin', 'Dinas Luar'].includes(r.jenis_presensi) && (r.status_verifikasi === 'Disetujui' || r.status_verifikasi === 'Diverifikasi')
    );
    const hasActiveMultiDay = activeMultiDayLeaves.some(
      l => (l.nama_guru || '').toLowerCase().trim() === teacherKey
    );
    if (hasApprovedLeave || hasActiveMultiDay) {
      continue; // Protected from Alpa
    }

    // Check if teacher has resubmitted attendance (status_verifikasi !== 'Ditolak' and !== 'Alpa') (F6-B1)
    const hasValidResubmission = teacherRecs.some(
      r => r.tipe_absen === 'Datang' && r.status_verifikasi !== 'Ditolak' && r.status_verifikasi !== 'Alpa'
    );

    if (hasValidResubmission) {
      continue; // Resubmission already present, skip conversion
    }

    // Find rejected Datang records for this teacher
    const rejectedDatangRecords = teacherRecs.filter(
      r => r.tipe_absen === 'Datang' && r.status_verifikasi === 'Ditolak'
    );

    for (const rejectedRec of rejectedDatangRecords) {
      // Mutate in database to Alpa (F6.2, F6.5)
      const { error: updateErr } = await supabase
        .from('presensi_guru')
        .update({
          status_verifikasi: 'Alpa',
          jenis_presensi: 'Alpa',
          catatan_admin: 'Status diubah menjadi Alpa karena tidak mengisi ulang presensi hingga batas waktu pulang.'
        })
        .eq('id', rejectedRec.id);

      if (updateErr) {
        console.error(`[attendanceAlpa] Failed to update record ${rejectedRec.id} to Alpa:`, updateErr.message);
      } else {
        details.push({
          id: rejectedRec.id,
          nama_guru: rejectedRec.nama_guru,
          previousStatus: rejectedRec.status_verifikasi,
          newStatus: 'Alpa',
          sekolah_id: rejectedRec.sekolah_id
        });
        await recordUnfilledJournalsAndPiket(
          { nama_guru: rejectedRec.nama_guru, user_id: rejectedRec.user_id || null, sekolah_id: rejectedRec.sekolah_id || null },
          evaluatedDate,
          { presensiDatang: { ...rejectedRec, status_verifikasi: 'Alpa', jenis_presensi: 'Alpa' } }
        );
      }
    }
  }

  // 5. INSERT Alpa untuk guru yang tidak punya record sama sekali hari ini
  // Guard: skip Sabtu jika sekolah 5 hari kerja, dan load daftar kebijakan perorangan guru
  let pengaturanQuery = supabase
    .from('pengaturan')
    .select('id, key, value, aturan_kehadiran_guru, guru_hanya_mengajar, jam_pulang_jumat, sekolah_id');
  if (sekolahId) {
    pengaturanQuery = pengaturanQuery.eq('sekolah_id', sekolahId);
  }
  const { data: pengaturanRows } = await pengaturanQuery;

  // Global Saturday check if evaluating single school
  if (sekolahId) {
    const hsCfg = (pengaturanRows || []).find((p: any) => p.key === 'hari_sekolah');
    if (parseInt(hsCfg?.value || '6', 10) === 5 && hariEvaluasi === 'Sabtu') {
      return { affectedCount: details.length, details, cutoffTime, evaluatedDate };
    }
  }

  // Fetch active sistem_blok for evaluatedDate
  let blokQuery = supabase
    .from('sistem_blok')
    .select('id, sekolah_id')
    .lte('tanggal_mulai', evaluatedDate)
    .gte('tanggal_selesai', evaluatedDate);
  if (sekolahId) blokQuery = blokQuery.eq('sekolah_id', sekolahId);
  const { data: activeBloks } = await blokQuery;

  // Global effective-semester check if evaluating single school
  if (sekolahId) {
    const singleSchoolCalStatus = resolveCalendarDayStatus(kalenderRows || [], evaluatedDate, sekolahId);
    const hasSchoolBlok = (activeBloks || []).some((b: any) => !b.sekolah_id || b.sekolah_id === sekolahId);
    const hasExplicitActivity = Boolean(singleSchoolCalStatus.isExplicitMasuk || singleSchoolCalStatus.kegiatan || hasSchoolBlok);
    const effSem = resolveEffectiveSemesterStatus(pengaturanRows || [], evaluatedDate, hasExplicitActivity);
    if (effSem.isOutsideEffectiveSemester) {
      return {
        affectedCount: details.length,
        details,
        cutoffTime,
        evaluatedDate,
        reason: effSem.lockedReason || `Tanggal ${evaluatedDate} berada di luar waktu efektif semester.`
      };
    }
  }

  // Fetch penugasan piket today
  let penugasanQuery = supabase
    .from('penugasan_piket')
    .select('guru_nama, guru_nip, guru_id, sekolah_id')
    .eq('hari', hariEvaluasi)
    .eq('tipe_petugas', 'Guru');
  if (sekolahId) penugasanQuery = penugasanQuery.eq('sekolah_id', sekolahId);
  const { data: penugasanList } = await penugasanQuery;

  // Fetch jadwal piket today fallback
  let jadwalPiketQuery = supabase
    .from('jadwal_piket')
    .select('daftar_guru, sekolah_id')
    .eq('hari', hariEvaluasi);
  if (sekolahId) jadwalPiketQuery = jadwalPiketQuery.eq('sekolah_id', sekolahId);
  const { data: jadwalPiketList } = await jadwalPiketQuery;

  // Fetch all schedules today
  let allJadwalQuery = supabase
    .from('jadwal_pelajaran')
    .select('id, nama_guru, user_id, sekolah_id, mata_pelajaran, mapel')
    .eq('hari', hariEvaluasi);
  if (sekolahId) allJadwalQuery = allJadwalQuery.eq('sekolah_id', sekolahId);
  const { data: allJadwalRaw } = await allJadwalQuery;
  const allJadwalToday = (allJadwalRaw || []).filter((j: any) => !isInvalidMapel(j.mata_pelajaran || j.mapel));

  // Fetch all weekly schedules to identify teachers with KBM vs without KBM
  let allWeeklyJadwalQuery = supabase
    .from('jadwal_pelajaran')
    .select('id, nama_guru, user_id, sekolah_id, mata_pelajaran, mapel');
  if (sekolahId) allWeeklyJadwalQuery = allWeeklyJadwalQuery.eq('sekolah_id', sekolahId);
  const { data: allWeeklyJadwalRaw } = await allWeeklyJadwalQuery;
  const allWeeklyJadwal = (allWeeklyJadwalRaw || []).filter((j: any) => !isInvalidMapel(j.mata_pelajaran || j.mapel));

  // Fetch semua guru aktif & gabungkan akun BK / Tata Usaha / Wali Kelas di users yang belum tertaut di data_guru
  let guruQuery = supabase
    .from('data_guru')
    .select('id, nip, nama_guru, mata_pelajaran, status, user_id, sekolah_id, wajib_hadir_hanya_mengajar')
    .eq('status', 'Aktif');
  let usersQuery = supabase
    .from('users')
    .select('id, nama, username, role, sekolah_id');
  if (sekolahId) {
    guruQuery = guruQuery.eq('sekolah_id', sekolahId);
    usersQuery = usersQuery.eq('sekolah_id', sekolahId);
  }
  const [{ data: guruListRaw }, usersRes] = await Promise.all([
    guruQuery,
    Promise.resolve(usersQuery).then((res: any) => (res?.error ? [] : res?.data || []), () => [])
  ]);
  const baseGuruList = guruListRaw || [];
  const linkedUserIds = new Set(
    baseGuruList
      .map((g: any) => resolveLinkedUserForTeacher(g, usersRes)?.id)
      .filter(Boolean)
      .map((id: any) => String(id))
  );
  const unlinkedStaff = (usersRes || [])
    .filter((u: any) => {
      if (!u?.id || linkedUserIds.has(String(u.id))) return false;
      const r = (u.role || '').toLowerCase().replace(/[\s_-]+/g, '');
      const isEligibleRole =
        isBkAccount(u.role) ||
        isTuAccount(u) ||
        r === 'guru' ||
        r === 'walikelas';
      return isEligibleRole && Boolean((u.nama || '').trim());
    })
    .map((u: any) => ({
      id: `user-${u.id}`,
      user_id: u.id,
      username: u.username,
      nip: u.username || '-',
      nama_guru: (u.nama || u.username || '').trim(),
      mata_pelajaran: isTuAccount(u) ? 'Tata Usaha' : isBkAccount(u.role) ? 'BK' : '',
      sekolah_id: u.sekolah_id || sekolahId || null,
      wajib_hadir_hanya_mengajar: false,
      _linkedUser: u,
    }));
  const guruList = [...baseGuruList, ...unlinkedStaff];

  for (const guru of guruList) {
    if (!guru.nama_guru) continue;

    // Per-school Saturday check if batch evaluating across schools
    const schoolPengaturan = (pengaturanRows || []).filter((p: any) =>
      !guru.sekolah_id || !p.sekolah_id || p.sekolah_id === guru.sekolah_id
    );
    const hsCfg = schoolPengaturan.find((p: any) => p.key === 'hari_sekolah');
    if (parseInt(hsCfg?.value || '6', 10) === 5 && hariEvaluasi === 'Sabtu') {
      continue;
    }

    // Per-school holiday & effective semester check if batch evaluating across schools
    const guruCal = (kalenderRows || []).filter((c: any) =>
      !c.sekolah_id || !guru.sekolah_id || c.sekolah_id === guru.sekolah_id || c.sekolah_id === UNIVERSAL_SCHOOL_ID
    );
    const isGuruExplicitMasuk = guruCal.some((c: any) => (c.tipe === 'Masuk' || c.tipe === 'Efektif') && isCalendarRowCoveringDate(c, evaluatedDate));
    const guruCalStatus = resolveCalendarDayStatus(guruCal, evaluatedDate, guru.sekolah_id);
    const isGuruSchoolHoliday = !isGuruExplicitMasuk && guruCalStatus.isHoliday;
    if (isGuruSchoolHoliday) {
      continue;
    }
    const hasGuruSchoolBlok = (activeBloks || []).some((b: any) =>
      !b.sekolah_id || !guru.sekolah_id || b.sekolah_id === guru.sekolah_id
    );
    const hasGuruExplicitActivity = Boolean(
      isGuruExplicitMasuk || guruCalStatus.isExplicitMasuk || guruCalStatus.kegiatan || hasGuruSchoolBlok
    );
    const guruEffSem = resolveEffectiveSemesterStatus(schoolPengaturan, evaluatedDate, hasGuruExplicitActivity);
    if (guruEffSem.isOutsideEffectiveSemester) {
      continue;
    }

    const namaNorm = guru.nama_guru.toLowerCase().trim();

    // Skip jika guru memiliki izin/sakit multi-hari aktif yang mencakup tanggal ini dan belum/tidak ditolak
    const hasActiveMultiDayLeave = activeMultiDayLeaves.some(leave => {
      if (guru.sekolah_id && leave.sekolah_id && leave.sekolah_id !== guru.sekolah_id) return false;
      const matchName = (leave.nama_guru || '').toLowerCase().trim() === namaNorm;
      const matchUser = Boolean(guru.user_id && leave.user_id === guru.user_id);
      return matchName || matchUser;
    });
    if (hasActiveMultiDayLeave) {
      continue; // Dilindungi dari Alpa karena cuti/izin multi-hari yang valid
    }

    // Skip jika sudah ada record hari ini (match by nama atau user_id)
    const hasRecord = presensiRecords.some(r => {
      if (guru.sekolah_id && r.sekolah_id && r.sekolah_id !== guru.sekolah_id) return false;
      return (r.nama_guru || '').toLowerCase().trim() === namaNorm
        || (guru.user_id && r.user_id === guru.user_id);
    });
    if (hasRecord) continue;

    // Evaluasi aturan kehadiran guru berbasis pilihan perorangan
    const aturanGlobal = resolveSchoolAturanKehadiran(schoolPengaturan);
    const guruHanyaMengajarList = resolveSchoolLegacyGhmList(schoolPengaturan);

    // Normalisasi nilai string boolean agar evaluasi aman dan konsisten
    if (guru.wajib_hadir_hanya_mengajar === 'false' || guru.wajib_hadir_hanya_mengajar === '0') {
      guru.wajib_hadir_hanya_mengajar = false;
    } else if (guru.wajib_hadir_hanya_mengajar === 'true' || guru.wajib_hadir_hanya_mengajar === '1') {
      guru.wajib_hadir_hanya_mengajar = true;
    }

    const schoolWeeklyJadwal = allWeeklyJadwal.filter((j: any) => !guru.sekolah_id || !j.sekolah_id || j.sekolah_id === guru.sekolah_id);
    const policy = resolveTeacherAttendancePolicy({
      teacher: guru,
      weeklySchedules: schoolWeeklyJadwal,
      guruHanyaMengajarList,
      aturanGlobal,
      preferLegacyListWhenGlobalKbm: true,
    });
    const isTu = policy.isTu;
    const cleanName = (guru.nama_guru || '').split(',')[0].trim().toLowerCase();
    const hasAnyWeeklyKbm = policy.hasAnyWeeklyKbm;
    const isNonKbmOrTu = isTu || !hasAnyWeeklyKbm;

    // Guru wajib_hadir_hanya_mengajar / exempt: cek apakah ada jadwal hari ini atau tugas piket
    const hasExplicitTeacherSetting = guru.wajib_hadir_hanya_mengajar !== null && guru.wajib_hadir_hanya_mengajar !== undefined;
    void hasExplicitTeacherSetting;

    // const isTeacherExempt = Boolean(guru.wajib_hadir_hanya_mengajar)
    const isTeacherExempt = !isNonKbmOrTu && policy.isTeacherExempt;

    const hasTeachingToday = (allJadwalToday || []).some((j: any) => {
      if (guru.sekolah_id && j.sekolah_id && j.sekolah_id !== guru.sekolah_id) return false;
      return isTeacherRecordMatch(j, guru, null, { allowSingleWordFirstToken: true });
    });

    const isBlokActive = Boolean((activeBloks || []).some((b: any) =>
      !guru.sekolah_id || !b.sekolah_id || b.sekolah_id === guru.sekolah_id
    ));

    if (isTeacherExempt) {
      const inPenugasan = (penugasanList || []).some((p: any) => {
        if (guru.sekolah_id && p.sekolah_id && p.sekolah_id !== guru.sekolah_id) return false;
        if (p.guru_id && ((guru.user_id && String(p.guru_id) === String(guru.user_id)) || (guru.id && String(p.guru_id) === String(guru.id)))) return true;
        if (guru.nip && p.guru_nip && String(p.guru_nip).trim() === String(guru.nip).trim()) return true;
        const pNama = (p.guru_nama || '').toLowerCase().trim();
        if (!pNama || !cleanName) return false;
        return pNama === namaNorm || pNama === cleanName || (cleanName.length >= 3 && pNama.includes(cleanName)) || (pNama.length >= 3 && cleanName.includes(pNama));
      });

      const inJadwalPiket = (jadwalPiketList || []).some((jp: any) => {
        if (guru.sekolah_id && jp.sekolah_id && jp.sekolah_id !== guru.sekolah_id) return false;
        return isGuruDiPiket(jp.daftar_guru, guru.nama_guru) || isGuruDiPiket(jp.daftar_guru, cleanName);
      });

      const isExemptNonTeaching = isTeacherExempt && !hasTeachingToday;
      const hasPiketDuty = (inPenugasan || inJadwalPiket) && !isExemptNonTeaching && (!isBlokActive || hasTeachingToday);

      if (!hasTeachingToday && !hasPiketDuty) {
        continue; // Tidak wajib hadir, bebas Alpa
      }
    }

    // INSERT record Alpa baru
    const alpaRecord = {
      id: crypto.randomUUID(),
      timestamp: `${evaluatedDate}T23:59:00+08:00`,
      nama_guru: guru.nama_guru,
      user_id: guru.user_id || null,
      tipe_absen: 'Datang',
      jenis_presensi: 'Alpa',
      status_verifikasi: 'Alpa',
      catatan_admin: 'Alpa otomatis: tidak melakukan presensi datang hingga batas waktu.',
      sekolah_id: guru.sekolah_id,
    };
    let { error: insErr } = await supabase.from('presensi_guru').insert(alpaRecord);
    if (insErr && (insErr.message.includes('schema cache') || insErr.message.includes('column'))) {
      const { user_id: _u, catatan_admin: _c, ...baseAlpaRecord } = alpaRecord;
      const retry = await supabase.from('presensi_guru').insert(baseAlpaRecord);
      if (!retry.error) insErr = null;
    }

    if (insErr) {
      console.error(`[attendanceAlpa] Failed to insert Alpa for ${guru.nama_guru}:`, insErr.message);
    } else {
      details.push({
        id: '(inserted)',
        nama_guru: guru.nama_guru,
        previousStatus: 'Tidak Ada Record',
        newStatus: 'Alpa',
        sekolah_id: guru.sekolah_id,
      });
      await recordUnfilledJournalsAndPiket(
        { nama_guru: guru.nama_guru, user_id: guru.user_id || null, sekolah_id: guru.sekolah_id || null },
        evaluatedDate,
        {
          isBlok: isBlokActive,
          isNonTeachingDay: isTeacherExempt && !hasTeachingToday,
          presensiDatang: alpaRecord,
        }
      );
    }
  }

  return {
    affectedCount: details.length,
    details,
    cutoffTime,
    evaluatedDate
  };
}

export interface AutoAlpaRangeResult {
  affectedCount: number;
  details: AutoAlpaResult['details'];
  evaluatedDates: string[];
  cutoffTime: string;
  reason?: string;
}

/**
 * Mengevaluasi dan menerapkan Auto-Alpa secara idempoten untuk seluruh hari kerja
 * yang sudah melewati pergantian hari dalam bulan terpilih (YYYY-MM-01 s/d kemarin,
 * atau seluruh bulan jika bulan lampau).
 */
export async function evaluateAndApplyAutoAlpaThroughYesterday(
  sekolahId?: string,
  monthStr?: string
): Promise<AutoAlpaRangeResult> {
  const todayWita = getWitaDateStr();
  const currentMonth = todayWita.substring(0, 7);
  const targetMonth = (monthStr && /^\d{4}-\d{2}$/.test(monthStr)) ? monthStr : currentMonth;

  if (targetMonth > currentMonth) {
    return {
      affectedCount: 0,
      details: [],
      evaluatedDates: [],
      cutoffTime: '00:00',
      reason: `Bulan ${targetMonth} belum berjalan.`
    };
  }

  const [yStr, mStr] = targetMonth.split('-');
  const year = parseInt(yStr, 10);
  const month = parseInt(mStr, 10);
  const lastDayOfMonth = new Date(year, month, 0).getDate();
  const monthStart = `${targetMonth}-01`;
  const monthEnd = `${targetMonth}-${String(lastDayOfMonth).padStart(2, '0')}`;
  const yesterdayWita = getWitaYesterdayStr(todayWita);

  const endDate = targetMonth === currentMonth ? yesterdayWita : monthEnd;
  if (endDate < monthStart) {
    return {
      affectedCount: 0,
      details: [],
      evaluatedDates: [],
      cutoffTime: '00:00',
      reason: `Belum ada hari lampau pada bulan ${targetMonth} (hari ini tanggal 1).`
    };
  }

  const allDetails: AutoAlpaResult['details'] = [];
  const evaluatedDates: string[] = [];
  const cur = new Date(`${monthStart}T12:00:00+08:00`);
  const end = new Date(`${endDate}T12:00:00+08:00`);

  while (cur <= end) {
    const dStr = getWitaDateStr(cur);
    const dayName = getDayNameFromDate(dStr);
    const cacheKey = `${sekolahId || 'all'}_${dStr}`;
    if (dayName !== 'Minggu') {
      if (dStr < yesterdayWita && evaluatedPastDatesCache.has(cacheKey)) {
        evaluatedDates.push(dStr);
      } else {
        const res = await evaluateAndApplyAutoAlpa(dStr, sekolahId);
        evaluatedDates.push(dStr);
        if (dStr < yesterdayWita) {
          evaluatedPastDatesCache.add(cacheKey);
        }
        if (res.details.length > 0) {
          allDetails.push(...res.details);
        }
      }
    }
    cur.setDate(cur.getDate() + 1);
  }

  return {
    affectedCount: allDetails.length,
    details: allDetails,
    evaluatedDates,
    cutoffTime: '00:00',
  };
}

export interface AutoCheckoutResult {
  affectedCount: number;
  details: {
    id: string;
    nama_guru: string;
    user_id?: string | null;
    sekolah_id?: string;
    previousStatus?: string;
    newStatus: string;
    pulangCepat?: boolean;
    jurnalKosongCreated?: number;
  }[];
  cutoffTime?: string;
  evaluatedDate?: string;
  reason?: string;
}

export interface PulangCepatEvaluation {
  isEligibleAutoCheckout: boolean;
  isPulangCepat: boolean;
  statusPresensi: 'Pulang Cepat' | 'Lupa Checkout';
  teachingSchedules: any[];
  emptySchedules: any[];
  filledJournals: any[];
  hasJurnalKegiatan: boolean;
  reason?: string;
}

/**
 * Normalizes teacher name by stripping academic titles and non-alphanumeric noise,
 * returning trimmed space-separated words.
 */
function cleanTeacherNameForMatch(name: string): string {
  return (name || '')
    .toLowerCase()
    .replace(/,.*$/, '') // Strip titles after comma (e.g. ", S.Pd.")
    .replace(/\b(ibu|bu|bapak|pak|bpk|ustadz|ustadzah|ust|guru|haji|h\.?|hj\.?|hjh\.?|kh\.?|kyai\.?|kiai\.?|dr\.?|ir\.?|prof\.?|drs\.?|dra\.?|s\.?pd\.?i?|m\.?pd\.?|s\.?kom\.?|s\.?si\.?|s\.?ag\.?|s\.?e\.?|s\.?t\.?|gr\.?)\b/gi, '') // Strip common academic titles & honorifics
    .replace(/[^a-z0-9]/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

function matchTeacherTokens(nameA: string, nameB: string): boolean {
  const cA = cleanTeacherNameForMatch(nameA);
  const cB = cleanTeacherNameForMatch(nameB);
  if (!cA || !cB) return false;
  if (cA === cB) return true;

  const aTokens = cA.split(' ').filter(w => w.length >= 2);
  const bTokens = cB.split(' ').filter(w => w.length >= 2);
  if (aTokens.length === 0 || bTokens.length === 0) return false;

  // Exact token match or subset of whole words:
  // (prevents sub-word collisions like "Fitra" matching "Fitrawan" or "Budi" matching "Budiman")
  const [shorter, longer] = aTokens.length <= bTokens.length ? [aTokens, bTokens] : [bTokens, aTokens];
  if (shorter.every(token => longer.includes(token))) {
    return true;
  }

  return false;
}

/**
 * Checks whether teacher and schedule match (by user_id or normalized teacher name).
 */
export function isTeacherScheduleMatch(
  teacher: { nama_guru: string; user_id?: string | null; sekolah_id?: string | null },
  schedule: any
): boolean {
  if (teacher.sekolah_id && schedule.sekolah_id && teacher.sekolah_id !== schedule.sekolah_id) {
    return false;
  }
  if (teacher.user_id && schedule.user_id) {
    return String(teacher.user_id) === String(schedule.user_id);
  }
  return matchTeacherTokens(teacher.nama_guru, schedule.nama_guru) || isTeacherNameEquivalent(teacher.nama_guru, schedule.nama_guru, true);
}

/**
 * Checks whether teacher and journal match (by user_id or normalized teacher name).
 */
export function isTeacherJournalMatch(
  teacher: { nama_guru: string; user_id?: string | null; sekolah_id?: string | null },
  journal: any
): boolean {
  if (teacher.sekolah_id && journal.sekolah_id && teacher.sekolah_id !== journal.sekolah_id) {
    return false;
  }
  // Check INVAL substitution marker (e.g. "[INVAL - Menggantikan: Ibu Winda] Jurnal KBM")
  // Allows substitute teacher (different user_id) to fulfill class on behalf of original teacher
  const invalMatch = (journal as any)?.keterangan?.match(/\[INVAL\s*-\s*Menggantikan:\s*([^\]]+)\]/i);
  if (invalMatch && invalMatch[1]) {
    const substitutedName = invalMatch[1].trim();
    if (teacher.nama_guru && isTeacherNameEquivalent(substitutedName, teacher.nama_guru, true)) {
      return true;
    }
  }
  if (teacher.user_id && journal.user_id) {
    return String(teacher.user_id) === String(journal.user_id);
  }
  return matchTeacherTokens(teacher.nama_guru, journal.nama_guru) || isTeacherNameEquivalent(teacher.nama_guru, journal.nama_guru, true);
}

function isFullDayLeaveRecord(rec: any): boolean {
  if (!rec || isLateArrival(rec)) return false;
  const fields = [rec.jenis_presensi, rec.detail_izin, rec.status_verifikasi]
    .map(v => String(v || '').trim().toLowerCase());
  return fields.some(v => v === 'izin' || v === 'sakit' || v === 'cuti');
}

/**
 * Evaluates whether an employee (Guru, BK, or Tata Usaha) qualifies for "Pulang Cepat"
 * and determines empty KBM schedules.
 * Conditions for Pulang Cepat:
 * - Checked in (valid non-Alpa, non-Ditolak, non-leave Datang)
 * - Did NOT perform valid presensi pulang
 * Empty KBM schedules are still computed only for teaching schedules without matching journals
 * (and omitted when Jurnal Kegiatan is filled) so journal delinquency rules remain unchanged.
 */
export function evaluatePulangCepatDanJurnal(
  teacher: { nama_guru: string; user_id?: string | null; sekolah_id?: string },
  teacherPresensi: any[],
  allSchedulesToday: any[],
  allJournalsToday: any[]
): PulangCepatEvaluation {
  // 1. Must have valid Datang
  const validDatang = teacherPresensi.find(
    r => r.tipe_absen === 'Datang' && r.status_verifikasi !== 'Ditolak' && r.status_verifikasi !== 'Alpa'
  );
  if (!validDatang) {
    return {
      isEligibleAutoCheckout: false,
      isPulangCepat: false,
      statusPresensi: 'Lupa Checkout',
      teachingSchedules: [],
      emptySchedules: [],
      filledJournals: [],
      hasJurnalKegiatan: false,
      reason: 'No valid Datang record'
    };
  }

  // 2. Must not be on full day leave (Izin / Sakit / Cuti, excluding Izin Terlambat)
  if (isFullDayLeaveRecord(validDatang)) {
    return {
      isEligibleAutoCheckout: false,
      isPulangCepat: false,
      statusPresensi: 'Lupa Checkout',
      teachingSchedules: [],
      emptySchedules: [],
      filledJournals: [],
      hasJurnalKegiatan: false,
      reason: 'Teacher is on approved leave'
    };
  }

  // 3. Must NOT already have a non-rejected Pulang record (normal checkout protects from pulang cepat)
  const hasPulang = teacherPresensi.some(r => r.tipe_absen === 'Pulang' && r.status_verifikasi !== 'Ditolak');
  if (hasPulang) {
    return {
      isEligibleAutoCheckout: false,
      isPulangCepat: false,
      statusPresensi: 'Lupa Checkout',
      teachingSchedules: [],
      emptySchedules: [],
      filledJournals: [],
      hasJurnalKegiatan: false,
      reason: 'Teacher already performed presensi pulang'
    };
  }

  // Find journals for this teacher
  const teacherJournals = (allJournalsToday || []).filter(j =>
    isTeacherJournalMatch(teacher, j) && j.status_verifikasi !== 'Ditolak'
  );

  // Check if teacher filled Jurnal Kegiatan (preserved so no false Tidak Masuk Kelas is flagged)
  const hasJurnalKegiatan = teacherJournals.some(j =>
    (j.keterangan && j.keterangan.includes('Jurnal Kegiatan')) ||
    (j.mapel && j.mapel.includes('Jurnal Kegiatan')) ||
    ((j.kegiatan || j.keterangan) && (!j.kelas || j.kelas === '-'))
  );

  // Find teaching schedules for this teacher
  const teacherSchedules = (allSchedulesToday || []).filter(s =>
    isTeacherScheduleMatch(teacher, s)
  );

  if (hasJurnalKegiatan) {
    return {
      isEligibleAutoCheckout: true,
      isPulangCepat: true,
      statusPresensi: 'Pulang Cepat',
      teachingSchedules: teacherSchedules,
      emptySchedules: [],
      filledJournals: teacherJournals,
      hasJurnalKegiatan: true,
      reason: 'Checked in without presensi pulang (Pulang Cepat; Jurnal Kegiatan filled)'
    };
  }

  if (teacherSchedules.length === 0) {
    return {
      isEligibleAutoCheckout: true,
      isPulangCepat: true,
      statusPresensi: 'Pulang Cepat',
      teachingSchedules: [],
      emptySchedules: [],
      filledJournals: teacherJournals,
      hasJurnalKegiatan: false,
      reason: 'Checked in without presensi pulang (Pulang Cepat; no teaching schedule today)'
    };
  }

  // Find empty schedules (schedules without matching accepted teaching journal)
  const emptySchedules = teacherSchedules.filter(s => {
    return !teacherJournals.some(j =>
      j.status_verifikasi !== 'Tidak Masuk Kelas' && isJurnalMatchJadwal(j, s)
    );
  });

  const filledTeachingJournals = teacherSchedules.filter(s => {
    return teacherJournals.some(j =>
      j.status_verifikasi !== 'Tidak Masuk Kelas' && isJurnalMatchJadwal(j, s)
    );
  });

  return {
    isEligibleAutoCheckout: true,
    isPulangCepat: true,
    statusPresensi: 'Pulang Cepat',
    teachingSchedules: teacherSchedules,
    emptySchedules,
    filledJournals: filledTeachingJournals,
    hasJurnalKegiatan: false,
    reason: emptySchedules.length > 0
      ? 'Teacher has teaching schedule, did not fill journal, and did not checkout (Pulang Cepat)'
      : 'Checked in without presensi pulang (Pulang Cepat; teaching journals filled)'
  };
}

/**
 * Evaluates attendance on targetDate past jam_pulang_akhir cutoff for teachers who checked in
 * but forgot to check out (no 'Pulang' record).
 * Automatically inserts an explicit auto-checkout record with:
 * is_auto_checkout = true, status_verifikasi = 'Lupa Checkout',
 * catatan_admin = 'Auto-checkout: Guru tidak melakukan presensi pulang'
 *
 * If teacher has teaching schedules on that day, did not fill journals, and did not checkout:
 * - Marks status as "Pulang Cepat"
 * - Automatically fills all empty teaching schedules as "Tidak Masuk Kelas" in jurnal_pembelajaran
 */
export async function evaluateAndApplyAutoCheckout(
  targetDateStr?: string,
  sekolahId?: string,
  options?: EvaluateAutoAlpaOptions,
  client: any = supabase
): Promise<AutoCheckoutResult> {
  const evaluatedDate = normalizeDateStr(targetDateStr);
  const todayWita = getWitaDateStr();
  const currentTimeWita = getWitaTimeStr();

  // 1. Fetch jam_pulang_akhir from pengaturan
  let configQuery = client.from('pengaturan').select('key, value, sekolah_id').eq('key', 'jam_pulang_akhir');
  if (sekolahId) {
    configQuery = configQuery.eq('sekolah_id', sekolahId);
  }
  const { data: configData } = await configQuery.maybeSingle();
  let cutoffTime = configData?.value || '22:00';

  // 1b. Check active school-wide sistem_blok time override for jam_pulang_akhir
  try {
    let blokCutoffQ = client
      .from('sistem_blok')
      .select('id, mode_blok, tipe_target, override_jam_pulang_akhir, sekolah_id')
      .lte('tanggal_mulai', evaluatedDate)
      .gte('tanggal_selesai', evaluatedDate);
    if (sekolahId) {
      blokCutoffQ = blokCutoffQ.eq('sekolah_id', sekolahId);
    }
    const { data: blokRows } = await blokCutoffQ;
    const schoolOverride = (blokRows || [])
      .map(parseBlokItem)
      .find(
        (b: any) =>
          (b.mode_blok === 'penyesuaian_jam' || b.mode_blok === 'keduanya') &&
          (b.tipe_target === 'sekolah' || b.tipe_target === 'keseluruhan' || !b.tipe_target) &&
          Boolean(b.override_jam_pulang_akhir)
      );
    if (schoolOverride?.override_jam_pulang_akhir) {
      cutoffTime = schoolOverride.override_jam_pulang_akhir;
    }
  } catch (e) {
    console.warn('[attendanceAlpa] Failed checking sistem_blok override_jam_pulang_akhir:', e);
  }

  // 2. Pre-cutoff early exit
  if (evaluatedDate === todayWita && !options?.force) {
    if (isBeforeCutoff(currentTimeWita, cutoffTime)) {
      return {
        affectedCount: 0,
        details: [],
        cutoffTime,
        evaluatedDate,
        reason: `Cutoff time (${cutoffTime} WITA) has not been reached yet for today (${currentTimeWita} WITA).`
      };
    }
  }

  // 2b. Full-day holiday guard (Minggu & Kalender Pendidikan)
  const hariEvaluasiCheckout = getDayNameFromDate(evaluatedDate);
  if (hariEvaluasiCheckout === 'Minggu') {
    return {
      affectedCount: 0,
      details: [],
      cutoffTime,
      evaluatedDate,
      reason: `Hari Minggu (${evaluatedDate}) adalah hari libur seharian penuh.`
    };
  }

  let checkoutCalRows: any[] = [];
  try {
    let calQ: any = client
      .from('kalender_pendidikan')
      .select('id, sekolah_id, tanggal, tanggal_mulai, tanggal_selesai, tipe, keterangan');
    if (sekolahId && typeof calQ?.or === 'function') {
      calQ = calQ.or(`sekolah_id.eq.${sekolahId},sekolah_id.is.null,sekolah_id.eq.${UNIVERSAL_SCHOOL_ID}`);
    }
    const calRes = await calQ;
    checkoutCalRows = calRes?.data || [];
    if (sekolahId) {
      const calStatus = resolveCalendarDayStatus(checkoutCalRows, evaluatedDate, sekolahId);
      if (calStatus.isHoliday) {
        return {
          affectedCount: 0,
          details: [],
          cutoffTime,
          evaluatedDate,
          reason: `Hari libur kalender akademik (${calStatus.keterangan || 'Libur'}) berlaku seharian penuh pada ${evaluatedDate}.`
        };
      }
    } else {
      const universalRows = checkoutCalRows.filter((c: any) => !c.sekolah_id || c.sekolah_id === UNIVERSAL_SCHOOL_ID);
      const universalStatus = resolveCalendarDayStatus(universalRows, evaluatedDate);
      if (universalStatus.isHoliday) {
        return {
          affectedCount: 0,
          details: [],
          cutoffTime,
          evaluatedDate,
          reason: `Hari libur nasional (${universalStatus.keterangan || 'Libur'}) berlaku seharian penuh pada ${evaluatedDate}.`
        };
      }
    }
  } catch (calErr) {
    console.warn('[attendanceAlpa] Failed checking kalender_pendidikan in auto-checkout:', calErr);
  }

  // 3. Query all presensi_guru records for the evaluated date
  const startOfDay = getWitaStartOfDay(evaluatedDate);
  const endOfDay = getWitaEndOfDay(evaluatedDate);

  let query = client
    .from('presensi_guru')
    .select(PRESENSI_EVAL_COLS)
    .gte('timestamp', startOfDay)
    .lte('timestamp', endOfDay);

  if (sekolahId) {
    query = query.eq('sekolah_id', sekolahId);
  }

  const { data: records, error } = await query;
  if (error) {
    console.error('[attendanceAlpa] Error fetching attendance records for auto-checkout:', error.message);
    throw new Error(`Failed to query attendance for ${evaluatedDate}: ${error.message}`);
  }

  const presensiRecords = (records || []).filter((rec: any) => {
    const ts = rec.timestamp || '';
    return extractWitaDateStr(ts) === evaluatedDate || ts.startsWith(evaluatedDate) || (ts >= startOfDay && ts <= endOfDay);
  });

  // 3b. Fetch all schedules and journals for the evaluated date
  const hariEvaluasi = getDayNameFromDate(evaluatedDate);

  let jadwalQuery = client
    .from('jadwal_pelajaran')
    .select('id, hari, nama_guru, user_id, sekolah_id, kelas, mapel, mata_pelajaran, jam_mulai, jam_selesai');
  if (sekolahId) {
    jadwalQuery = jadwalQuery.eq('sekolah_id', sekolahId);
  }
  const { data: allJadwalRaw, error: jadwalErr } = await jadwalQuery;
  const allSchoolJadwal = (allJadwalRaw || []).filter((j: any) => !isInvalidMapel(j.mata_pelajaran || j.mapel));
  const allJadwalToday = allSchoolJadwal.filter((j: any) => j.hari === hariEvaluasi);
  if (jadwalErr) {
    console.error('[attendanceAlpa] Error fetching schedules for auto-checkout:', jadwalErr.message);
  }

  let jurnalQuery = client
    .from('jurnal_pembelajaran')
    .select('id, nama_guru, user_id, sekolah_id, kelas, mapel, keterangan, status_verifikasi, tanggal')
    .eq('tanggal', evaluatedDate);
  if (sekolahId) {
    jurnalQuery = jurnalQuery.eq('sekolah_id', sekolahId);
  }
  const { data: allJurnalToday, error: jurnalErr } = await jurnalQuery;
  if (jurnalErr) {
    console.error('[attendanceAlpa] Error fetching journals for auto-checkout:', jurnalErr.message);
  }

  // Safely identify BK accounts and teacher attendance policies
  const bkIdentifiers = new Set<string>();
  const bkNames: string[] = [];
  let dataGuruRows: any[] = [];
  let userRows: any[] = [];
  let cfgRows: any[] = [];
  try {
    let dgQ: any = client.from('data_guru').select('id, nip, nama_guru, mata_pelajaran, user_id, sekolah_id, wajib_hadir_hanya_mengajar');
    if (sekolahId && typeof dgQ?.eq === 'function') dgQ = dgQ.eq('sekolah_id', sekolahId);
    const dgRes = await dgQ;
    dataGuruRows = dgRes?.data || [];
    for (const r of dataGuruRows) {
      if (isBkAccount(r?.role, r?.mata_pelajaran)) {
        if (r?.user_id) bkIdentifiers.add(String(r.user_id).trim());
        if (r?.nama) bkNames.push(r.nama);
      }
    }
    let usrQ: any = client.from('users').select('id, nama, role');
    if (sekolahId && typeof usrQ?.eq === 'function') usrQ = usrQ.eq('sekolah_id', sekolahId);
    const usrRes = await usrQ;
    userRows = usrRes?.data || [];
    for (const u of userRows) {
      if (isBkAccount(u?.role, u?.mata_pelajaran)) {
        if (u?.id) bkIdentifiers.add(String(u.id).trim());
        if (u?.nama) bkNames.push(u.nama);
      }
    }
    let cfgQ: any = client.from('pengaturan').select('key, value, sekolah_id').in('key', ['aturan_kehadiran', 'guru_hanya_mengajar']);
    if (sekolahId && typeof cfgQ?.eq === 'function') cfgQ = cfgQ.eq('sekolah_id', sekolahId);
    const cfgRes = await cfgQ;
    cfgRows = cfgRes?.data || [];
  } catch (_) {}

  // Group by teacher - consolidate records that share user_id or match normalized teacher name
  const teacherGroups: (typeof presensiRecords)[] = [];
  for (const rec of presensiRecords) {
    const recName = (rec.nama_guru || '').trim();
    const recUid = rec.user_id ? String(rec.user_id).trim() : null;
    if (!recName && !recUid) continue;

    const existingGroup = teacherGroups.find(group => {
      return group.some((item: any) => {
        if (rec.sekolah_id && item.sekolah_id && rec.sekolah_id !== item.sekolah_id) {
          return false;
        }
        const itemUid = item.user_id ? String(item.user_id).trim() : null;
        if (recUid && itemUid) {
          return recUid === itemUid;
        }
        return matchTeacherTokens(recName, item.nama_guru || '');
      });
    });

    if (existingGroup) {
      existingGroup.push(rec);
    } else {
      teacherGroups.push([rec]);
    }
  }

  const details: AutoCheckoutResult['details'] = [];

  for (const teacherRecs of teacherGroups) {
    // Check if teacher has valid Datang
    const validDatang = teacherRecs.find(
      (r: any) => r.tipe_absen === 'Datang' && r.status_verifikasi !== 'Ditolak' && r.status_verifikasi !== 'Alpa'
    );
    if (!validDatang) continue;

    // Per-school holiday guard for batch auto-checkout
    if (!sekolahId && checkoutCalRows.length > 0 && validDatang.sekolah_id) {
      const recCalStatus = resolveCalendarDayStatus(checkoutCalRows, evaluatedDate, validDatang.sekolah_id);
      if (recCalStatus.isHoliday) continue;
    }

    // Skip employees on full-day leave (Izin / Sakit / Cuti, excluding Izin Terlambat)
    if (isFullDayLeaveRecord(validDatang)) continue;

    // Check if employee already has a non-rejected Pulang record
    const hasPulang = teacherRecs.some((r: any) => r.tipe_absen === 'Pulang' && r.status_verifikasi !== 'Ditolak');
    if (hasPulang) continue;

    // Skip Pulang Cepat / auto-checkout on non-KBM days for KBM-only teachers
    const matchedGuru = dataGuruRows.find((g: any) =>
      (!validDatang.sekolah_id || !g.sekolah_id || g.sekolah_id === validDatang.sekolah_id) &&
      isTeacherRecordMatch(validDatang, g, null)
    );
    const matchedUser = userRows.find((u: any) =>
      (validDatang.user_id && u.id === validDatang.user_id) ||
      (matchedGuru?.user_id && u.id === matchedGuru.user_id)
    );
    const schoolCfg = cfgRows.filter((c: any) => !validDatang.sekolah_id || !c.sekolah_id || c.sekolah_id === validDatang.sekolah_id);
    const schoolJadwal = allSchoolJadwal.filter((j: any) => !validDatang.sekolah_id || !j.sekolah_id || j.sekolah_id === validDatang.sekolah_id);
    const policy = resolveTeacherAttendancePolicy({
      teacher: matchedGuru || validDatang,
      linkedUser: matchedUser || null,
      weeklySchedules: schoolJadwal,
      aturanGlobal: resolveSchoolAturanKehadiran(schoolCfg),
      guruHanyaMengajarList: resolveSchoolLegacyGhmList(schoolCfg),
      preferLegacyListWhenGlobalKbm: true,
    });
    const hasTeachingToday = (allJadwalToday || []).some((s: any) =>
      (!validDatang.sekolah_id || !s.sekolah_id || s.sekolah_id === validDatang.sekolah_id) &&
      isTeacherScheduleMatch({ nama_guru: validDatang.nama_guru, user_id: validDatang.user_id, sekolah_id: validDatang.sekolah_id }, s)
    );
    if (policy.isTeacherExempt && !hasTeachingToday) {
      continue;
    }

    // Evaluate Pulang Cepat
    const evalResult = evaluatePulangCepatDanJurnal(
      {
        nama_guru: validDatang.nama_guru,
        user_id: validDatang.user_id,
        sekolah_id: validDatang.sekolah_id,
      },
      teacherRecs,
      allJadwalToday || [],
      allJurnalToday || []
    );

    const isPulangCepat = evalResult.isPulangCepat;
    const targetStatus = isPulangCepat ? 'Pulang Cepat' : 'Lupa Checkout';
    const targetJenis = isPulangCepat ? 'Pulang Cepat' : 'Auto-Checkout';
    const targetLokasi = isPulangCepat ? 'Sistem Otomatis (Pulang Cepat)' : 'Sistem Otomatis (Lupa Checkout)';
    const targetCatatan = isPulangCepat
      ? (evalResult.emptySchedules.length > 0
          ? 'Auto-checkout: Guru pulang cepat (tidak mengisi jurnal & tidak presensi pulang)'
          : 'Auto-checkout: Pulang cepat (melakukan presensi datang tetapi tidak melakukan presensi pulang)')
      : 'Auto-checkout: Guru tidak melakukan presensi pulang';

    // Insert explicit auto-checkout record
    const autoCheckoutId = crypto.randomUUID();
    const rawCutoff = (cutoffTime || '22:00').replace('.', ':').trim();
    const formattedCutoff = rawCutoff.length >= 5 ? rawCutoff.substring(0, 5) : rawCutoff;
    const autoRecord = isPulangCepat
      ? {
          id: autoCheckoutId,
          timestamp: `${evaluatedDate}T${formattedCutoff}:00+08:00`,
          nama_guru: validDatang.nama_guru,
          user_id: validDatang.user_id || null,
          tipe_absen: 'Pulang',
          jenis_presensi: 'Pulang Cepat',
          status_verifikasi: 'Pulang Cepat',
          catatan_admin: targetCatatan,
          sekolah_id: validDatang.sekolah_id,
          lokasi: 'Sistem Otomatis (Pulang Cepat)',
          jarak: '0 m',
          is_auto_checkout: true
        }
      : {
          id: autoCheckoutId,
          timestamp: `${evaluatedDate}T${formattedCutoff}:00+08:00`,
          nama_guru: validDatang.nama_guru,
          user_id: validDatang.user_id || null,
          tipe_absen: 'Pulang',
          jenis_presensi: 'Auto-Checkout',
          status_verifikasi: 'Lupa Checkout',
          catatan_admin: 'Auto-checkout: Guru tidak melakukan presensi pulang',
          sekolah_id: validDatang.sekolah_id,
          lokasi: 'Sistem Otomatis (Lupa Checkout)',
          jarak: '0 m',
          is_auto_checkout: true
        };

    let { error: insErr } = await client.from('presensi_guru').insert(autoRecord);
    if (insErr && (insErr.message.includes('schema cache') || insErr.message.includes('column'))) {
      const { is_auto_checkout: _, user_id: _u, catatan_admin: _c, ...baseAutoRecord } = autoRecord;
      const retry = await client.from('presensi_guru').insert(baseAutoRecord);
      if (!retry.error) {
        insErr = null;
      }
    }

    if (insErr) {
      console.error(`[attendanceAlpa] Failed to insert auto-checkout for ${validDatang.nama_guru}:`, insErr.message);
    } else {
      let jurnalsCreated = 0;
      const isBkUser = Boolean(
        (validDatang.user_id && bkIdentifiers.has(String(validDatang.user_id).trim())) ||
        bkNames.some(bn => matchTeacherTokens(validDatang.nama_guru, bn))
      );
      // R3: Auto-record unfilled KBM, Kegiatan, and Piket duties
      const unfilledRes = await recordUnfilledJournalsAndPiket(
        {
          nama_guru: validDatang.nama_guru,
          user_id: validDatang.user_id,
          sekolah_id: validDatang.sekolah_id,
        },
        evaluatedDate,
        {
          isBk: isBkUser,
          jadwalKBM: evalResult.teachingSchedules,
          jurnalKBM: (allJurnalToday || []).filter((j: any) => isTeacherJournalMatch(validDatang, j)),
          jurnalKegiatan: (allJurnalToday || []).find((j: any) =>
            isTeacherJournalMatch(validDatang, j) &&
            j.status_verifikasi !== 'Ditolak' &&
            j.status_verifikasi !== 'Tidak Melaksanakan Kegiatan' &&
            ((j.keterangan && j.keterangan.includes('Jurnal Kegiatan')) || (j.mapel && j.mapel.includes('Jurnal Kegiatan')))
          ) || null
        },
        client
      );
      jurnalsCreated = unfilledRes.unfilledKbmCount + (unfilledRes.unfilledKegiatanCreated ? 1 : 0);

      details.push({
        id: autoCheckoutId,
        nama_guru: validDatang.nama_guru,
        user_id: validDatang.user_id,
        sekolah_id: validDatang.sekolah_id,
        previousStatus: 'Belum Pulang',
        newStatus: targetStatus,
        pulangCepat: isPulangCepat,
        jurnalKosongCreated: jurnalsCreated
      });
    }
  }

  return {
    affectedCount: details.length,
    details,
    cutoffTime,
    evaluatedDate
  };
}

/**
 * R3: Catatan Keterangan Otomatis pada Rekap Jurnal
 * Records automatic entries for unfilled journals and piket:
 * - Jurnal KBM yang tidak diisi: "tidak masuk kelas" (status_verifikasi: "Tidak Masuk Kelas")
 * - Jurnal kegiatan yang tidak diisi: "tidak melaksanakan kegiatan apapun" (status_verifikasi: "Tidak Melaksanakan Kegiatan")
 * - Laporan piket yang tidak diisi: "tidak membuat laporan piket"
 */
export async function recordUnfilledJournalsAndPiket(
  teacher: { nama_guru: string; user_id?: string | null; sekolah_id?: string | null },
  targetDateStr: string,
  state: {
    isPiket?: boolean;
    laporanPiket?: any | null;
    jadwalKBM?: any[];
    jurnalKBM?: any[];
    jurnalKegiatan?: any | null;
    isBlok?: boolean;
    isDinasLuar?: boolean;
    isNonTeachingDay?: boolean;
    bebasAlpa?: boolean;
    presensiDatang?: any;
    isIzinSakit?: boolean;
    [key: string]: any;
  } = {},
  client: any = supabase
): Promise<{ unfilledKbmCount: number; unfilledKegiatanCreated: boolean; unfilledPiketCreated: boolean }> {
  const evaluatedDate = normalizeDateStr(targetDateStr);
  const nowTs = getWitaTimestamp();
  let unfilledKbmCount = 0;
  let unfilledKegiatanCreated = false;
  let unfilledPiketCreated = false;

  try {
    // 0. Autonomous state resolution if caller provided partial or empty state
    let jadwalKBM = state.jadwalKBM;
    if (jadwalKBM === undefined) {
      const dayName = getWitaDayName(new Date(`${evaluatedDate}T00:00:00+08:00`));
      let jQ = client.from('jadwal_pelajaran').select(JADWAL_EVAL_COLS).eq('hari', dayName);
      if (teacher.sekolah_id) jQ = jQ.eq('sekolah_id', teacher.sekolah_id);
      const { data: jData } = await jQ;
      jadwalKBM = (jData || []).filter((s: any) => !isInvalidMapel(s.mata_pelajaran || s.mapel) && isTeacherScheduleMatch(teacher, s));
    }

    let jurnalKBM = state.jurnalKBM;
    let jurnalKegiatan = state.jurnalKegiatan;
    if (jurnalKBM === undefined || jurnalKegiatan === undefined) {
      let jbQ = client.from('jurnal_pembelajaran').select(JURNAL_EVAL_COLS).eq('tanggal', evaluatedDate);
      if (teacher.sekolah_id) jbQ = jbQ.eq('sekolah_id', teacher.sekolah_id);
      const { data: jbData } = await jbQ;
      const tJournals = (jbData || []).filter((j: any) => isTeacherJournalMatch(teacher, j));
      if (jurnalKBM === undefined) {
        jurnalKBM = tJournals.filter((j: any) => 
          !((j.keterangan && j.keterangan.includes('Jurnal Kegiatan')) || (j.mapel && j.mapel.includes('Jurnal Kegiatan')) || (!j.kelas || j.kelas === '-'))
        );
      }
      if (jurnalKegiatan === undefined) {
        jurnalKegiatan = tJournals.find((j: any) => 
          j.status_verifikasi !== 'Ditolak' &&
          j.status_verifikasi !== 'Tidak Melaksanakan Kegiatan' &&
          j.status_verifikasi !== 'Tidak Masuk Kelas' &&
          (j.keterangan || '').toLowerCase() !== 'tidak melaksanakan kegiatan apapun' &&
          (j.materi || '').toLowerCase() !== 'tidak melaksanakan kegiatan apapun' &&
          ((j.keterangan && j.keterangan.includes('Jurnal Kegiatan')) ||
           (j.mapel && j.mapel.includes('Jurnal Kegiatan')) ||
           ((j.kegiatan || j.keterangan) && (!j.kelas || j.kelas === '-')))
        ) || null;
      }
    }

    // Determine if teacher has filled a valid Jurnal Kegiatan for evaluatedDate
    let hasTeacherKegiatan = Boolean(
      jurnalKegiatan &&
      jurnalKegiatan.status_verifikasi !== 'Ditolak' &&
      jurnalKegiatan.status_verifikasi !== 'Tidak Melaksanakan Kegiatan' &&
      jurnalKegiatan.status_verifikasi !== 'Tidak Masuk Kelas' &&
      (jurnalKegiatan.keterangan || '').toLowerCase() !== 'tidak melaksanakan kegiatan apapun' &&
      (jurnalKegiatan.materi || '').toLowerCase() !== 'tidak melaksanakan kegiatan apapun'
    );

    if (!hasTeacherKegiatan) {
      try {
        let jkQ = client.from('jurnal_pembelajaran').select(JURNAL_EVAL_COLS).eq('tanggal', evaluatedDate);
        if (teacher.sekolah_id) jkQ = jkQ.eq('sekolah_id', teacher.sekolah_id);
        const { data: jkRows } = await jkQ;
        const foundJk = (jkRows || []).find((j: any) =>
          isTeacherJournalMatch(teacher, j) &&
          j.status_verifikasi !== 'Ditolak' &&
          j.status_verifikasi !== 'Tidak Melaksanakan Kegiatan' &&
          j.status_verifikasi !== 'Tidak Masuk Kelas' &&
          (j.keterangan || '').toLowerCase() !== 'tidak melaksanakan kegiatan apapun' &&
          (j.materi || '').toLowerCase() !== 'tidak melaksanakan kegiatan apapun' &&
          ((j.keterangan && j.keterangan.includes('Jurnal Kegiatan')) ||
           (j.mapel && j.mapel.includes('Jurnal Kegiatan')) ||
           ((j.kegiatan || j.keterangan) && (!j.kelas || j.kelas === '-')))
        );
        if (foundJk) {
          hasTeacherKegiatan = true;
          if (!jurnalKegiatan) jurnalKegiatan = foundJk;
        }
      } catch (_) {}
    }

    let isPiket = state.isPiket;
    let laporanPiket = state.laporanPiket;
    if (isPiket === undefined) {
      const dayName = getWitaDayName(new Date(`${evaluatedDate}T00:00:00+08:00`));
      let pQ = client.from('penugasan_piket').select('id, guru_nama, guru_nip, guru_id, hari, tipe_petugas, sekolah_id').eq('hari', dayName).eq('tipe_petugas', 'Guru');
      if (teacher.sekolah_id) pQ = pQ.eq('sekolah_id', teacher.sekolah_id);
      const { data: pData } = await pQ;
      isPiket = (pData || []).some((p: any) => matchTeacherTokens(teacher.nama_guru, p.guru_nama));
      if (!isPiket) {
        let jpQ = client.from('jadwal_piket').select('id, hari, daftar_guru, sekolah_id').eq('hari', dayName);
        if (teacher.sekolah_id) jpQ = jpQ.eq('sekolah_id', teacher.sekolah_id);
        const { data: jpData } = await jpQ;
        isPiket = (jpData || []).some((jp: any) => jp.daftar_guru && matchTeacherTokens(teacher.nama_guru, jp.daftar_guru));
      }
    }

    if (isPiket && laporanPiket === undefined) {
      let lpQ = client.from('laporan_piket').select('id, tanggal, guru_pelapor, status_verifikasi, sekolah_id').eq('tanggal', evaluatedDate);
      if (teacher.sekolah_id) lpQ = lpQ.eq('sekolah_id', teacher.sekolah_id);
      const { data: lpData } = await lpQ;
      laporanPiket = (lpData || []).find((lp: any) => matchTeacherTokens(teacher.nama_guru, lp.guru_pelapor)) || null;
    }

    // Determine if teacher is legitimately excused via Sakit, Izin, or Dinas Luar (single-day or multi-day span)
    let presensiDatang = state.presensiDatang;
    if (presensiDatang === undefined) {
      // 1. Check single-day presence record for evaluatedDate
      let pQ = client.from('presensi_guru').select(PRESENSI_EVAL_COLS).eq('tipe_absen', 'Datang');
      if (teacher.sekolah_id) pQ = pQ.eq('sekolah_id', teacher.sekolah_id);
      const startOfDay = getWitaStartOfDay(evaluatedDate);
      const endOfDay = getWitaEndOfDay(evaluatedDate);
      if (typeof (pQ as any)?.gte === 'function') pQ = (pQ as any).gte('timestamp', startOfDay);
      if (typeof (pQ as any)?.lte === 'function') pQ = (pQ as any).lte('timestamp', endOfDay);
      const { data: pData } = await pQ;

      let foundToday = (pData || []).find((p: any) => {
        const pDate = extractWitaDateStr(p.timestamp) || (p.timestamp ? p.timestamp.substring(0, 10) : '');
        if (pDate && pDate !== evaluatedDate) return false;
        return matchTeacherTokens(teacher.nama_guru, p.nama_guru) || (teacher.user_id && p.user_id && teacher.user_id === p.user_id);
      });

      if (foundToday) {
        presensiDatang = foundToday;
      } else {
        // 2. Check active multi-day leaves spanning evaluatedDate (Support for Day 2+ of leave)
        let multiQ = client
          .from('presensi_guru')
          .select(PRESENSI_EVAL_COLS);
        if (typeof (multiQ as any)?.lte === 'function') multiQ = (multiQ as any).lte('tanggal_mulai', evaluatedDate);
        if (typeof (multiQ as any)?.not === 'function') multiQ = (multiQ as any).not('tanggal_mulai', 'is', null);
        if (typeof (multiQ as any)?.neq === 'function') multiQ = (multiQ as any).neq('status_verifikasi', 'Ditolak');
        if (teacher.sekolah_id && typeof (multiQ as any)?.eq === 'function') multiQ = (multiQ as any).eq('sekolah_id', teacher.sekolah_id);
        const { data: multiData } = await multiQ;

        const activeMultiLeave = (multiData || []).find((p: any) => {
          if (p.status_verifikasi === 'Ditolak') return false;
          if (isLateArrival(p)) return false;

          const isMatch = matchTeacherTokens(teacher.nama_guru, p.nama_guru) || 
            (teacher.user_id && p.user_id && teacher.user_id === p.user_id);
          if (!isMatch) return false;

          return isPresensiCoveringDate(p, evaluatedDate);
        });

        presensiDatang = activeMultiLeave || null;
      }
    }

    // Izin Terlambat / Terlambat is not leave: KBM journal must still be filled
    const leaveType: 'Sakit' | 'Izin' | 'Cuti' | 'Dinas Luar' | null =
      getPresensiLeaveCategory(presensiDatang) ||
      (state.isIzinSakit ? 'Sakit' : state.isDinasLuar ? 'Dinas Luar' : null);

    const leaveNote = presensiDatang?.detail_izin || presensiDatang?.keterangan || (leaveType || '');
    const leaveProof = presensiDatang?.link_bukti && presensiDatang.link_bukti !== '-' ? presensiDatang.link_bukti : '-';

    // 1. KBM Schedules not filled -> Auto-record (Presensi Sakit/Izin/Dinas Luar or "tidak masuk kelas")
    // When teacher already filled Jurnal Kegiatan on evaluatedDate, do NOT record "tidak masuk kelas"
    if (jadwalKBM && jadwalKBM.length > 0 && !hasTeacherKegiatan) {
      for (const sched of jadwalKBM) {
        const isFilled = (jurnalKBM || []).some(j => 
          j.status_verifikasi !== 'Tidak Masuk Kelas' && isJurnalMatchJadwal(j, sched)
        );
        if (!isFilled) {
          // Check if already recorded in DB using normalized token and fuzzy matching
          let q = client
            .from('jurnal_pembelajaran')
            .select(JURNAL_EVAL_COLS)
            .eq('tanggal', evaluatedDate);
          if (teacher.sekolah_id) q = q.eq('sekolah_id', teacher.sekolah_id);
          const { data: existing } = await q;

          const alreadyRecorded = (existing || []).some((j: any) =>
            isTeacherJournalMatch(teacher, j) && isJurnalMatchJadwal(j, sched)
          );

          if (!alreadyRecorded) {
            const isExcused = Boolean(leaveType);
            const kbmRecord = {
              id: crypto.randomUUID(),
              timestamp: nowTs,
              nama_guru: teacher.nama_guru,
              user_id: teacher.user_id || null,
              sekolah_id: teacher.sekolah_id || sched.sekolah_id || null,
              tanggal: evaluatedDate,
              kelas: sched.kelas || '-',
              mapel: sched.mata_pelajaran || sched.mapel || '-',
              jam_ke: sched.jam_mulai && sched.jam_selesai ? `${sched.jam_mulai} - ${sched.jam_selesai}` : (sched.jam_ke || '-'),
              materi: isExcused ? leaveType! : 'tidak masuk kelas',
              materi_pembelajaran: isExcused ? leaveType! : 'tidak masuk kelas',
              konten: isExcused ? leaveType! : 'tidak masuk kelas',
              kegiatan: isExcused ? `Presensi ${leaveType}${leaveNote ? `: ${leaveNote}` : ''}` : 'tidak masuk kelas',
              kegiatan_pembelajaran: isExcused ? `Presensi ${leaveType}` : 'tidak masuk kelas',
              keterangan: isExcused ? leaveType! : 'tidak masuk kelas',
              status_verifikasi: isExcused ? leaveType! : 'Tidak Masuk Kelas',
              // catatan_admin: 'Auto-record: Guru tidak masuk kelas (pulang cepat)'
              catatan_admin: isExcused ? `Otomatis terisi sesuai presensi (${leaveType})` : 'Auto-record: Guru tidak masuk kelas (pulang cepat)',
              catatan_refleksi: isExcused ? `Presensi ${leaveType}` : 'tidak masuk kelas',
              kehadiran_murid: '-',
              absensi_siswa: '-',
              foto_kegiatan: isExcused ? leaveProof : '-',
              link_bukti_foto: isExcused ? leaveProof : '-'
            };
            const { error: insErr } = await client.from('jurnal_pembelajaran').insert(kbmRecord);
            if (insErr && (insErr.message?.includes('schema cache') || insErr.message?.includes('column'))) {
              const { user_id: _u, catatan_admin: _, catatan_refleksi: _2, konten: _3, kegiatan_pembelajaran: _4, ...baseRec } = kbmRecord;
              await client.from('jurnal_pembelajaran').insert(baseRec);
            }
            unfilledKbmCount++;
          }
        }
      }
    }

    // 2. Jurnal Kegiatan not filled -> "tidak melaksanakan kegiatan apapun"
    // Excused leaves, BK counselors, and teachers with Jurnal BK today must NOT generate delinquent kegiatan records
    const isExcusedFromActivity = Boolean(leaveType || state.isIzinSakit);
    const isBkTeacher = Boolean(
      state.isBk ||
      (state.jurnalBK && state.jurnalBK.length > 0) ||
      isBkAccount((teacher as any).role, (teacher as any).mata_pelajaran)
    );
    let hasSubmittedBkToday = Boolean(state.jurnalBK && state.jurnalBK.length > 0);
    if (!hasSubmittedBkToday && !isBkTeacher && !isExcusedFromActivity && (jadwalKBM?.length === 0 || state.isBlok || state.isDinasLuar) && !state.isNonTeachingDay) {
      try {
        let bkCheckQ = client.from('jurnal_bk').select('id, guru_id, nama_guru, status_verifikasi').eq('tanggal', evaluatedDate);
        if (teacher.sekolah_id) bkCheckQ = bkCheckQ.eq('sekolah_id', teacher.sekolah_id);
        const { data: bkRows } = await bkCheckQ;
        if (Array.isArray(bkRows)) {
          hasSubmittedBkToday = bkRows.some((b: any) => b.status_verifikasi !== 'Ditolak' && isTeacherJournalMatch(teacher, b));
        }
      } catch (_) {}
    }
    const needsKegiatan = !isExcusedFromActivity && !isBkTeacher && !hasSubmittedBkToday && (jadwalKBM?.length === 0 || state.isBlok || state.isDinasLuar) && !state.isNonTeachingDay;
    if (needsKegiatan && !jurnalKegiatan && !hasTeacherKegiatan) {
      let q = client
        .from('jurnal_pembelajaran')
        .select(JURNAL_EVAL_COLS)
        .eq('tanggal', evaluatedDate);
      if (teacher.sekolah_id) q = q.eq('sekolah_id', teacher.sekolah_id);
      const { data: existingKegiatan } = await q;

      const alreadyRecordedKegiatan = (existingKegiatan || []).some((j: any) =>
        isTeacherJournalMatch(teacher, j) &&
        (j.keterangan === 'tidak melaksanakan kegiatan apapun' || j.keterangan === 'Jurnal Kegiatan' || j.mapel === 'Jurnal Kegiatan')
      );

      if (!alreadyRecordedKegiatan) {
        const emptyKegiatanRecord = {
          id: crypto.randomUUID(),
          timestamp: nowTs,
          nama_guru: teacher.nama_guru,
          user_id: teacher.user_id || null,
          sekolah_id: teacher.sekolah_id || null,
          tanggal: evaluatedDate,
          kelas: '-',
          mapel: 'Jurnal Kegiatan',
          jam_ke: '-',
          materi: 'tidak melaksanakan kegiatan apapun',
          materi_pembelajaran: 'tidak melaksanakan kegiatan apapun',
          materi_kegiatan: 'tidak melaksanakan kegiatan apapun',
          konten: 'tidak melaksanakan kegiatan apapun',
          kegiatan: 'tidak melaksanakan kegiatan apapun',
          kegiatan_pembelajaran: 'tidak melaksanakan kegiatan apapun',
          keterangan: 'tidak melaksanakan kegiatan apapun',
          status_verifikasi: 'Tidak Melaksanakan Kegiatan',
          catatan_admin: 'Auto-record: Guru tidak melaksanakan kegiatan apapun',
          catatan_refleksi: 'tidak melaksanakan kegiatan apapun',
          kehadiran_murid: '-'
        };
        const { error: insErr } = await client.from('jurnal_pembelajaran').insert(emptyKegiatanRecord);
        if (insErr && (insErr.message?.includes('schema cache') || insErr.message?.includes('column'))) {
          const { user_id: _u, catatan_admin: _, catatan_refleksi: _2, konten: _3, materi_kegiatan: _4, kegiatan_pembelajaran: _5, ...baseRec } = emptyKegiatanRecord;
          await client.from('jurnal_pembelajaran').insert(baseRec);
        }
        unfilledKegiatanCreated = true;
      }
    }

    // 3. Laporan Piket not filled -> "tidak membuat laporan piket" (skip jika guru sedang Sakit/Izin/Cuti/Dinas Luar)
    if (isPiket && !laporanPiket && !isExcusedFromActivity) {
      let q = client
        .from('laporan_piket')
        .select('id, tanggal, guru_pelapor, status_verifikasi, sekolah_id')
        .eq('tanggal', evaluatedDate);
      if (teacher.sekolah_id) q = q.eq('sekolah_id', teacher.sekolah_id);
      const { data: existingPiket } = await q;

      const alreadyRecordedPiket = (existingPiket || []).some((p: any) =>
        matchTeacherTokens(teacher.nama_guru, p.guru_pelapor)
      );

      if (!alreadyRecordedPiket) {
        const emptyPiketRecord = {
          id: crypto.randomUUID(),
          timestamp: nowTs,
          tanggal: evaluatedDate,
          guru_pelapor: teacher.nama_guru,
          user_id: teacher.user_id || null,
          sekolah_id: teacher.sekolah_id || null,
          catatan_apel: 'tidak membuat laporan piket',
          keterangan: 'tidak membuat laporan piket',
          status_verifikasi: 'tidak membuat laporan piket',
          rekap_absen_kelas: null,
          link_foto: '-'
        };
        const { error: pErr } = await client.from('laporan_piket').insert(emptyPiketRecord);
        if (pErr && (pErr.message?.includes('schema cache') || pErr.message?.includes('column'))) {
          const { user_id: _u, keterangan: _, ...basePiket } = emptyPiketRecord;
          await client.from('laporan_piket').insert(basePiket);
        }
        unfilledPiketCreated = true;
      }
    }
  } catch (err) {
    console.warn('[attendanceAlpa] Error recording unfilled journals/piket:', err);
  }

  return { unfilledKbmCount, unfilledKegiatanCreated, unfilledPiketCreated };
}

/**
 * Otomasi pengisian jurnal KBM saat guru berhalangan hadir (Sakit, Izin, Dinas Luar).
 * Mengisi seluruh jadwal KBM guru pada tanggal yang ditentukan dengan status dan keterangan presensi yang bersangkutan.
 */
export async function autoFillKbmJournalsForLeave(
  teacher: { nama_guru: string; user_id?: string | null; sekolah_id?: string | null; id?: string },
  targetDateStr: string,
  leaveType: 'Sakit' | 'Izin' | 'Cuti' | 'Dinas Luar',
  leaveDetails?: { detail_izin?: string; keterangan?: string; link_bukti?: string },
  client: any = supabase
): Promise<number> {
  try {
    const evaluatedDate = normalizeDateStr(targetDateStr);
    const dayName = getWitaDayName(new Date(`${evaluatedDate}T00:00:00+08:00`));
    if (dayName === 'Minggu') return 0;

    // 1. Ambil jadwal KBM guru pada hari tersebut
    let jQ = client.from('jadwal_pelajaran').select(JADWAL_EVAL_COLS).eq('hari', dayName);
    if (teacher.sekolah_id) jQ = jQ.eq('sekolah_id', teacher.sekolah_id);
    const { data: jadwalData } = await jQ;

    const teacherSchedules = (jadwalData || []).filter(
      (s: any) => !isInvalidMapel(s.mata_pelajaran || s.mapel) && isTeacherScheduleMatch(teacher, s)
    );

    if (teacherSchedules.length === 0) return 0;

    // 2. Ambil jurnal yang sudah ada pada tanggal tersebut
    let jbQ = client.from('jurnal_pembelajaran').select(JURNAL_EVAL_COLS).eq('tanggal', evaluatedDate);
    if (teacher.sekolah_id) jbQ = jbQ.eq('sekolah_id', teacher.sekolah_id);
    const { data: existingJournals } = await jbQ;

    let insertedCount = 0;
    const nowTs = getWitaTimestamp();
    const note = leaveDetails?.keterangan || leaveDetails?.detail_izin || leaveType;
    const proofUrl = leaveDetails?.link_bukti && leaveDetails.link_bukti !== '-' ? leaveDetails.link_bukti : '-';

    for (const sched of teacherSchedules) {
      const alreadyFilled = (existingJournals || []).some(
        (j: any) => isTeacherJournalMatch(teacher, j) && isJurnalMatchJadwal(j, sched)
      );

      if (!alreadyFilled) {
        const autoJournalRecord = {
          id: crypto.randomUUID(),
          timestamp: nowTs,
          nama_guru: teacher.nama_guru,
          user_id: teacher.user_id || null,
          sekolah_id: teacher.sekolah_id || sched.sekolah_id || null,
          tanggal: evaluatedDate,
          kelas: sched.kelas || '-',
          mapel: sched.mata_pelajaran || sched.mapel || '-',
          jam_ke: sched.jam_mulai && sched.jam_selesai ? `${sched.jam_mulai} - ${sched.jam_selesai}` : (sched.jam_ke || '-'),
          materi: leaveType,
          materi_pembelajaran: leaveType,
          konten: leaveType,
          kegiatan: `Presensi ${leaveType}${note ? `: ${note}` : ''}`,
          kegiatan_pembelajaran: `Presensi ${leaveType}`,
          keterangan: leaveType,
          status_verifikasi: leaveType,
          catatan_admin: `Otomatis terisi sesuai presensi (${leaveType})`,
          catatan_refleksi: `Presensi ${leaveType}`,
          kehadiran_murid: '-',
          absensi_siswa: '-',
          foto_kegiatan: proofUrl,
          link_bukti_foto: proofUrl
        };

        const { error } = await client.from('jurnal_pembelajaran').insert(autoJournalRecord);
        if (error && (error.message?.includes('schema cache') || error.message?.includes('column'))) {
          const { user_id: _u, catatan_admin: _, catatan_refleksi: _2, konten: _3, kegiatan_pembelajaran: _4, ...baseRec } = autoJournalRecord;
          await client.from('jurnal_pembelajaran').insert(baseRec);
        }
        if (!error) insertedCount++;
      }
    }

    return insertedCount;
  } catch (err) {
    console.warn('[autoFillKbmJournalsForLeave] Error:', err);
    return 0;
  }
}

/**
 * Automated Journal Cutoff Excused Detection:
 * Evaluates empty teaching schedules and auto-closes them as excused (leaveType) or unexcused delinquency ("tidak masuk kelas").
 * Recognizes multi-day leaves spanning evaluatedDate (Day 2+).
 */
export async function autoCloseOrMarkDelinquentJournals(
  teacher: { nama_guru: string; user_id?: string | null; sekolah_id?: string | null },
  targetDateStr: string,
  state: {
    isPiket?: boolean;
    laporanPiket?: any | null;
    jadwalKBM?: any[];
    jurnalKBM?: any[];
    jurnalKegiatan?: any | null;
    presensiDatang?: any;
    isIzinSakit?: boolean;
    [key: string]: any;
  } = {},
  client: any = supabase
): Promise<{ unfilledKbmCount: number; unfilledKegiatanCreated: boolean; unfilledPiketCreated: boolean }> {
  return recordUnfilledJournalsAndPiket(teacher, targetDateStr, state, client);
}


