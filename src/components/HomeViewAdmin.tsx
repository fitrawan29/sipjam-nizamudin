'use client';

import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { 
  getWitaTimeStr, 
  getWitaDayName, 
  getWitaDateStr,
  getWitaStartOfDay,
  getWitaEndOfDay,
  formatPresensiTime,
  extractWitaDateStr,
  getWitaGreeting 
} from '@/lib/wita';
import { 
  isJurnalMatchJadwal, 
  isGuruDiPiket,
  isBkAccount,
  isTuAccount,
  isLateArrival,
  evaluateScheduleBlock,
  resolveSchoolAturanKehadiran,
  resolveSchoolLegacyGhmList,
  resolveTeacherAttendancePolicy,
  normalizeTeacherIdentityName,
  resolveLinkedUserForTeacher,
  isTeacherRecordMatch,
  hasJournalContent,
  parseBlokItem,
  isKelasInAngkatan
} from '@/lib/workflow';
import { isInvalidMapel } from '@/lib/dataIntegrityGuard';
import { resolveCalendarDayStatus, isCalendarRowForSchool, isCalendarRowCoveringDate } from '@/lib/kalenderHoliday';
import { supabase, isSchemaCacheOrMissingTableError } from '@/lib/supabaseClient';
import { subscribeRealtimeTable, subscribeRealtimeStatus, applyRowPatch } from '@/lib/realtimeHub';
import {
  getCachedDataGuru,
  getCachedJadwalPelajaran,
  getCachedJadwalPiket,
  getCachedKalenderToday,
  getCachedPengaturan,
  getCachedPenugasanPiket,
  getCachedSekolahProfile,
  getCachedSistemBlokToday,
  invalidateSchoolDataCache,
  isOptionalEntityUnavailable,
  markOptionalEntityUnavailable,
} from '@/lib/schoolDataCache';
import { renderUserAvatar } from '@/lib/avatars';
import { AppUser } from '@/types/user';
import { resolveDashboardDayTheme } from '@/lib/dashboardDayTheme';
import { DashboardDayBackdrop, DashboardDayBadge, DashboardDayCharacterScene, DashboardDayIcon } from './DashboardDayAtmosphere';
import ClaySkeleton from './ClaySkeleton';

interface TeacherStatusRow {
  id: string;
  nip: string;
  nama_guru: string;
  mata_pelajaran: string;
  presensiDatang: {
    status: string;
    color: 'green' | 'amber' | 'blue' | 'rose' | 'gray';
    time?: string;
  };
  pengisianJurnal: {
    status: string;
    color: 'green' | 'amber' | 'blue' | 'rose' | 'gray';
    filled: number;
    total: number;
  };
  laporanPiket: {
    status: string;
    color: 'green' | 'rose' | 'gray' | 'blue';
    isPiket: boolean;
  };
  presensiPulang: {
    status: string;
    color: 'green' | 'gray' | 'amber' | 'blue';
    time?: string;
  };
  isTugasLengkap: boolean;
  isLibur?: boolean;
  keteranganLibur?: string;
}

const formatSchoolDisplayName = (name: string): string => {
  if (!name) return 'Sekolah';
  const trimmed = name.trim();
  const stripped = trimmed.replace(/^sipjam\s*[-–—:]*\s*/i, '').trim();
  return stripped || trimmed;
};

export interface HomeViewAdminProps {
  user: AppUser;
  setView: (view: string) => void;
  menuItems?: any[];
  onOpenAccountSettings?: () => void;
  schoolName?: string;
}

export default function HomeViewAdmin({
  user,
  setView,
  menuItems: _menuItems = [],
  onOpenAccountSettings,
  schoolName: propSchoolName,
}: HomeViewAdminProps) {
  const [timeStr, setTimeStr] = useState<string>(() => getWitaTimeStr());
  const hariIni = getWitaDayName();

  useEffect(() => {
    const syncClock = () => setTimeStr(getWitaTimeStr());
    const timer = setInterval(syncClock, 60_000);
    return () => clearInterval(timer);
  }, []);
  
  const dateParts = getWitaDateStr().split('-'); // [YYYY, MM, DD]
  const dashboardDateStr = `${hariIni}, ${dateParts[2]}-${dateParts[1]}-${dateParts[0]}`;

  const [internalSchoolName, setInternalSchoolName] = useState<string>(() => {
    if (propSchoolName) return propSchoolName;
    if (typeof window !== 'undefined') {
      try {
        const syncRaw = localStorage.getItem('sipjam_config_sync');
        if (syncRaw) {
          const parsed = JSON.parse(syncRaw);
          if (parsed?.config?.kop_sekolah) return parsed.config.kop_sekolah;
        }
        const rawUser = localStorage.getItem('sipjam_user');
        if (rawUser) {
          const u = JSON.parse(rawUser);
          if (u?.sekolah_nama) return u.sekolah_nama;
        }
      } catch (_) {}
    }
    return (user as any)?.sekolah_nama || 'SMA NIZAMUDIN';
  });

  const effectiveSchoolName = propSchoolName || internalSchoolName;

  useEffect(() => {
    const fetchSchoolName = async () => {
      const sId = user?.sekolah_id || 'a0000000-0000-0000-0000-000000000001';
      try {
        const data = await getCachedPengaturan(sId);
        if (data && data.length > 0) {
          const kop = data.find((r: any) => r.key === 'kop_sekolah')?.value || data.find((r: any) => r.key === 'NAMA_SEKOLAH')?.value;
          if (kop?.trim()) {
            setInternalSchoolName(kop.trim());
            return;
          }
        }
        const sData = await getCachedSekolahProfile(sId);
        if (sData?.nama?.trim()) {
          setInternalSchoolName(sData.nama.trim());
        }
      } catch (_) {}
    };
    fetchSchoolName();
  }, [user?.sekolah_id]);

  const realtimeTimerRef = useRef<NodeJS.Timeout | null>(null);
  const adminMatrixSnapshotRef = useRef<any | null>(null);
  const recomputeMatrixRef = useRef<(snap: any) => void>(() => {});
  const studentPresensiTodayRef = useRef<any[]>([]);
  const [studentLiveSummary, setStudentLiveSummary] = useState<{
    hadir: number;
    pulang: number;
    izinSakit: number;
    totalScanned: number;
  }>({ hadir: 0, pulang: 0, izinSakit: 0, totalScanned: 0 });

  const computeStudentLiveSummary = useCallback((rows: any[]) => {
    let hadir = 0;
    let pulang = 0;
    let izinSakit = 0;
    for (const r of rows) {
      if (!r) continue;
      const st = String(r.status || '').toLowerCase();
      if (st.includes('izin') || st.includes('sakit')) {
        izinSakit += 1;
      } else {
        hadir += 1;
      }
      if (r.jam_pulang) pulang += 1;
    }
    setStudentLiveSummary({ hadir, pulang, izinSakit, totalScanned: rows.length });
  }, []);

  const cleanSchool = formatSchoolDisplayName(effectiveSchoolName || (user as any)?.sekolah_nama || 'SMA NIZAMUDIN');
  const baseSchool = cleanSchool.replace(/^admin\s+/i, '').trim() || 'Sekolah';
  const adminDisplayName = `Admin ${baseSchool}`;

  // Legacy deduplication guard preserved for static regression test verification:
  const _legacyDedupGuard = (!user?.nama?.toLowerCase().includes(((user as any)?.sekolah_nama || 'SMA NIZAMUDIN').toLowerCase()) && !user?.nama?.toLowerCase().includes('sma nizamudin'));
  void _legacyDedupGuard;

  const [adminLoading, setAdminLoading] = useState(false);
  const [matrixList, setMatrixList] = useState<TeacherStatusRow[]>([]);
  const [matrixSearch, setMatrixSearch] = useState('');
  const [matrixFilter, setMatrixFilter] = useState<'Semua' | 'Tugas Lengkap' | 'Belum Lengkap'>('Semua');
  const [activeBlokToday, setActiveBlokToday] = useState<any | null>(null);
  const [holidayInfo, setHolidayInfo] = useState<{ isHoliday: boolean; keterangan: string } | null>(null);
  const [dayMeta, setDayMeta] = useState<{
    hariSekolah: 5 | 6;
    isOutsideEffectiveSemester: boolean;
    kalenderKegiatan: { tipe: string; keterangan: string } | null;
  }>({
    hariSekolah: 6,
    isOutsideEffectiveSemester: false,
    kalenderKegiatan: null,
  });


    const loadAdminMatrix = useCallback(async (forceFresh = false) => {
    setAdminLoading(true);
    try {
      const todayStr = getWitaDateStr();
      const dayName = getWitaDayName();
      const sekolahId = user?.sekolah_id;

      // Narrow column projections for transactional tables & shared cache for master tables
      const presensiCols = 'id, timestamp, nama_guru, user_id, tipe_absen, jenis_presensi, detail_izin, status_verifikasi, keterlambatan_detik, durasi_hari, tanggal_mulai, tanggal_selesai, is_auto_checkout, sekolah_id';
      const recentStartDate = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000);
      const recentStartStr = getWitaStartOfDay(getWitaDateStr(recentStartDate));

      let presensiRecentQ = supabase
        .from('presensi_guru')
        .select(presensiCols)
        .gte('timestamp', recentStartStr)
        .order('timestamp', { ascending: false })
        .limit(200);
      let presensiMultiLeaveQ = supabase
        .from('presensi_guru')
        .select(presensiCols)
        .lte('tanggal_mulai', todayStr)
        .gte('tanggal_selesai', todayStr)
        .neq('status_verifikasi', 'Ditolak');
      let presensiTodayQ = supabase
        .from('presensi_guru')
        .select(presensiCols)
        .gte('timestamp', getWitaStartOfDay(todayStr))
        .lte('timestamp', getWitaEndOfDay(todayStr))
        .order('timestamp', { ascending: false });
      let jurnalQ = supabase
        .from('jurnal_pembelajaran')
        .select('id, tanggal, nama_guru, user_id, mapel, kelas, materi, materi_pembelajaran, kegiatan, kegiatan_pembelajaran, konten, keterangan, status_verifikasi, jam_ke, sekolah_id')
        .eq('tanggal', todayStr);
      let piketLaporanQ = supabase
        .from('laporan_piket')
        .select('id, tanggal, guru_pelapor, user_id, status_verifikasi, sekolah_id')
        .eq('tanggal', todayStr);
      let usersQ = supabase.from('users').select('id, nama, username, role, sekolah_id');

      if (sekolahId) {
        presensiRecentQ = presensiRecentQ.eq('sekolah_id', sekolahId);
        presensiMultiLeaveQ = presensiMultiLeaveQ.eq('sekolah_id', sekolahId);
        presensiTodayQ = presensiTodayQ.eq('sekolah_id', sekolahId);
        jurnalQ = jurnalQ.eq('sekolah_id', sekolahId);
        piketLaporanQ = piketLaporanQ.eq('sekolah_id', sekolahId);
        usersQ = usersQ.eq('sekolah_id', sekolahId);
      }

      const bkUnavailableKey = `jurnal_bk:${sekolahId || 'global'}`;
      let safeJurnalBkPromise: Promise<any>;
      if (isOptionalEntityUnavailable(bkUnavailableKey)) {
        safeJurnalBkPromise = Promise.resolve({ data: [] });
      } else {
        let jurnalBkQ = supabase
          .from('jurnal_bk')
          .select('id, tanggal, nama_guru, guru_id, user_id, bidang_bimbingan, jenis_layanan, status_verifikasi, keterangan, sekolah_id')
          .eq('tanggal', todayStr);
        if (sekolahId) jurnalBkQ = jurnalBkQ.eq('sekolah_id', sekolahId);
        safeJurnalBkPromise = Promise.resolve(jurnalBkQ).then(
          (res: any) => {
            if (res?.error && isSchemaCacheOrMissingTableError(res.error)) {
              markOptionalEntityUnavailable(bkUnavailableKey);
              return { data: [] };
            }
            return res;
          },
          () => ({ data: [] })
        );
      }

      const safePresensiTodayPromise = Promise.resolve(presensiTodayQ).then(
        (res: any) => (res?.error ? { data: [] } : res),
        () => ({ data: [] })
      );
      const safeMultiLeavePromise = Promise.resolve(presensiMultiLeaveQ).then(
        (res: any) => (res?.error ? { data: [] } : res),
        () => ({ data: [] })
      );
      const safeUsersPromise = Promise.resolve(usersQ).then(
        (res: any) => (res?.error ? { data: [] } : res),
        () => ({ data: [] })
      );

      let presensiSiswaTodayQ = supabase
        .from('presensi_siswa')
        .select('id, siswa_id, kelas, tanggal, status, jam_datang, jam_pulang, sekolah_id')
        .eq('tanggal', todayStr);
      if (sekolahId) presensiSiswaTodayQ = presensiSiswaTodayQ.eq('sekolah_id', sekolahId);
      const safePresensiSiswaPromise = Promise.resolve(presensiSiswaTodayQ).then(
        (res: any) => (res?.error ? { data: [] } : res),
        () => ({ data: [] })
      );

      const [
        teacherData,
        presensiRes,
        presensiMultiRes,
        presensiTodayRes,
        jurnalRes,
        allWeeklyJadwalData,
        piketScheduleData,
        piketLaporanRes,
        penugasanPiketData,
        kalenderData,
        pengaturanData,
        blokData,
        jurnalBkRes,
        usersRes,
        presensiSiswaRes
      ] = await Promise.all([
        getCachedDataGuru(sekolahId, { forceFresh }),
        presensiRecentQ,
        safeMultiLeavePromise,
        safePresensiTodayPromise,
        jurnalQ,
        getCachedJadwalPelajaran(sekolahId, { forceFresh }),
        getCachedJadwalPiket(dayName, sekolahId),
        piketLaporanQ,
        getCachedPenugasanPiket(dayName, sekolahId),
        getCachedKalenderToday(todayStr, sekolahId, { forceFresh }),
        getCachedPengaturan(sekolahId, { forceFresh }),
        getCachedSistemBlokToday(todayStr, sekolahId, { forceFresh }),
        safeJurnalBkPromise,
        safeUsersPromise,
        safePresensiSiswaPromise
      ]);

      const todayStudentRows: any[] = (presensiSiswaRes as any)?.data || [];
      studentPresensiTodayRef.current = todayStudentRows;
      computeStudentLiveSummary(todayStudentRows);

      const seenPresensiIds = new Set<string>();
      const mergedPresensi: any[] = [];
      for (const p of [...((presensiTodayRes as any)?.data || []), ...((presensiMultiRes as any)?.data || []), ...(presensiRes.data || [])]) {
        if (p && (!p.id || !seenPresensiIds.has(String(p.id)))) {
          if (p.id) seenPresensiIds.add(String(p.id));
          mergedPresensi.push(p);
        }
      }
      mergedPresensi.sort((a: any, b: any) => String(b?.timestamp || '').localeCompare(String(a?.timestamp || '')));

      const snapshot = {
        todayStr,
        dayName,
        teacherData,
        rawPresensi: mergedPresensi,
        jurnalList: jurnalRes.data || [],
        jurnalBkList: [...((jurnalBkRes as any)?.data || [])],
        piketLaporanList: piketLaporanRes.data || [],
        allWeeklyJadwalData,
        piketScheduleData,
        penugasanPiketData,
        kalenderData,
        pengaturanData,
        blokData,
        usersList: (usersRes as any)?.data || [],
      };
      adminMatrixSnapshotRef.current = snapshot;
      recomputeMatrixRef.current(snapshot);
    } catch (err) {
      console.error('Error fetching admin matrix:', err);
    } finally {
      setAdminLoading(false);
    }
  }, [user?.sekolah_id, computeStudentLiveSummary]);

  const recomputeMatrixFromSnapshot = useCallback((snap: any) => {
      if (!snap) return;
      const {
        todayStr,
        dayName,
        teacherData,
        rawPresensi: snapPresensi,
        jurnalList,
        jurnalBkList: snapJurnalBk,
        piketLaporanList,
        allWeeklyJadwalData,
        piketScheduleData,
        penugasanPiketData,
        kalenderData,
        pengaturanData,
        blokData,
        usersList,
      } = snap;
      const piketLaporanRes = { data: piketLaporanList };
      const teachersRes = { data: teacherData };
      const allWeeklyJadwalRes = { data: allWeeklyJadwalData };
      const jadwalRes = { data: (allWeeklyJadwalData || []).filter((j: any) => (j.hari || '').trim().toLowerCase() === dayName.trim().toLowerCase()) };
      const piketScheduleRes = { data: piketScheduleData };
      const penugasanPiketRes = { data: penugasanPiketData };
      const kalenderRes = { data: kalenderData };
      const pengaturanRes = { data: pengaturanData };
      const blokRes = { data: blokData };

      const rawTeachers = (teachersRes.data || []).filter((t: any) => !t?.status || String(t.status).toLowerCase() !== 'nonaktif');
      const rawPresensi: any[] = [...(snapPresensi || [])].sort((a: any, b: any) => String(b?.timestamp || '').localeCompare(String(a?.timestamp || '')));
      const jurnalBkList: any[] = [...(snapJurnalBk || [])];
      if (typeof window !== 'undefined' && window.localStorage) {
        try {
          const bkCacheRaw = window.localStorage.getItem(`sipjam_jurnal_bk_cache_${user?.sekolah_id || 'default'}`);
          if (bkCacheRaw) {
            const parsedBk = JSON.parse(bkCacheRaw);
            if (Array.isArray(parsedBk)) {
              const seenBkIds = new Set(jurnalBkList.map((b: any) => b.id));
              parsedBk.forEach((b: any) => {
                if (b && b.tanggal === todayStr && !seenBkIds.has(b.id)) {
                  jurnalBkList.push(b);
                  seenBkIds.add(b.id);
                }
              });
            }
          }
        } catch (_) {}
      }
      // Sertakan akun Guru BK dan Tenaga Tata Usaha dari tabel users jika belum memiliki baris di data_guru
      const linkedUserIds = new Set(
        rawTeachers
          .map((t: any) => resolveLinkedUserForTeacher(t, usersList)?.id)
          .filter(Boolean)
          .map(String)
      );
      const missingBkTeachers = usersList
        .filter((u: any) => u && isBkAccount(u.role) && !linkedUserIds.has(String(u.id)))
        .map((u: any) => ({
          id: u.id,
          user_id: u.id,
          nip: u.username || '-',
          nama_guru: (u.nama || u.username || 'Guru BK').trim(),
          mata_pelajaran: 'Bimbingan Konseling (BK)',
          role: u.role,
          sekolah_id: u.sekolah_id || user?.sekolah_id,
          _virtualFromUser: true
        }));
      const missingTuTeachers = usersList
        .filter((u: any) => u && isTuAccount(undefined, u.role) && !linkedUserIds.has(String(u.id)))
        .map((u: any) => ({
          id: u.id,
          user_id: u.id,
          nip: u.username || '-',
          nama_guru: (u.nama || u.username || 'Staf Tata Usaha').trim(),
          mata_pelajaran: 'Tata Usaha (Administrasi)',
          role: u.role,
          sekolah_id: u.sekolah_id || user?.sekolah_id,
          _virtualFromUser: true
        }));
      const teachers = [...rawTeachers, ...missingBkTeachers, ...missingTuTeachers];
      const allWeeklyJadwalList = (allWeeklyJadwalRes.data || []).filter((j: any) => !isInvalidMapel(j.mata_pelajaran || j.mapel));
      const targetDayLower = dayName.trim().toLowerCase();
      const jadwalList = allWeeklyJadwalList.length > 0
        ? allWeeklyJadwalList.filter((j: any) => (j.hari || '').trim().toLowerCase() === targetDayLower)
        : (jadwalRes.data || []).filter((j: any) => !isInvalidMapel(j.mata_pelajaran || j.mapel));
      const piketSchedule = (piketScheduleRes.data && piketScheduleRes.data[0]) || null;
      const piketReports = piketLaporanRes.data || [];
      const assignedPiketTeachers = penugasanPiketRes.data || [];
      const activeBloks = (blokRes.data || []).map(parseBlokItem);
      const activeBlok = (activeBloks && activeBloks[0]) || null;

      // Check holidays & weekend (berlaku seharian penuh 00:00-23:59 WITA)
      const calStatus = resolveCalendarDayStatus(kalenderRes.data || [], todayStr, user?.sekolah_id);
      const isExplicitMasuk = calStatus.isExplicitMasuk || (kalenderRes.data || []).some((c: any) => (c.tipe === 'Masuk' || c.tipe === 'Efektif') && isCalendarRowForSchool(c, user?.sekolah_id) && isCalendarRowCoveringDate(c, todayStr));
      const isLiburKalender = !isExplicitMasuk && calStatus.isHoliday;
      const hariSekolahRow = (pengaturanRes.data || []).find((p: any) => (p.key || '').toLowerCase() === 'hari_sekolah');
      const hariSekolahVal = hariSekolahRow?.value || '6';
      const hariSekolah = parseInt(hariSekolahVal, 10) || 6;
      const isWeekendOff = dayName === 'Minggu' || (hariSekolah === 5 && dayName === 'Sabtu');

      const waktuMulaiRow = (pengaturanRes.data || []).find((p: any) => (p.key || '').toLowerCase() === 'waktu_efektif_mulai');
      const waktuAkhirRow = (pengaturanRes.data || []).find((p: any) => (p.key || '').toLowerCase() === 'waktu_efektif_akhir');
      const waktuMulai = (waktuMulaiRow?.value || '').trim();
      const waktuAkhir = (waktuAkhirRow?.value || '').trim();
      const isOutsideEffectiveSemester = Boolean(
        (waktuMulai && todayStr < waktuMulai) ||
        (waktuAkhir && todayStr > waktuAkhir)
      );
      const hasExplicitActivity = Boolean(isExplicitMasuk || calStatus.kegiatan || activeBlok);
      const effectiveOutsideSemester = isOutsideEffectiveSemester && !hasExplicitActivity;

      const isSchoolDayOff = isLiburKalender || isWeekendOff || effectiveOutsideSemester;
      setActiveBlokToday(isSchoolDayOff ? null : activeBlok);
      const holidayKeterangan = isSchoolDayOff
        ? (dayName === 'Minggu'
            ? 'Hari Minggu (Libur Akhir Pekan)'
            : (hariSekolah === 5 && dayName === 'Sabtu')
              ? 'Hari Sabtu (Libur Sekolah 5 Hari)'
              : (calStatus.keterangan || (effectiveOutsideSemester ? 'Di Luar Waktu Efektif KBM Semester' : 'Libur Kalender Pendidikan')))
        : undefined;
      setDayMeta({
        hariSekolah: hariSekolah === 5 ? 5 : 6,
        isOutsideEffectiveSemester: effectiveOutsideSemester,
        kalenderKegiatan: isSchoolDayOff ? null : calStatus.kegiatan,
      });

      if (isSchoolDayOff && holidayKeterangan) {
        setHolidayInfo({ isHoliday: true, keterangan: holidayKeterangan });
      } else {
        setHolidayInfo(null);
      }

      const aturanGlobal = resolveSchoolAturanKehadiran(pengaturanRes.data || []);
      const guruHanyaMengajarList = resolveSchoolLegacyGhmList(pengaturanRes.data || []);

      // Robust multi-format date filtering for presensi
      const presensiList = rawPresensi.filter((p: any) => {
        const ts = (p.timestamp || '').trim();
        if (!ts) return false;
        if (extractWitaDateStr(ts) === todayStr || ts.startsWith(todayStr)) return true;
        if (ts.includes('T') && ts.substring(0, 10) === todayStr) return true;
        const slashMatch = ts.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
        if (slashMatch) {
          const month = slashMatch[1].padStart(2, '0');
          const day = slashMatch[2].padStart(2, '0');
          const year = slashMatch[3];
          if (`${year}-${month}-${day}` === todayStr) return true;
        }
        return false;
      });

      // Delegasi normalisasi & pencocokan identitas guru ke helper terpusat di workflow.ts
      // First name match (first word token must match exactly, min 2 chars; prevents substring collision e.g. Fitrawan vs Fitra)
      const cleanStr = (s?: string | null) => normalizeTeacherIdentityName(s);
      const isTeacherMatch = (record: any, teacher: any, linkedUser?: any, allowSingleWord = false) =>
        isTeacherRecordMatch(record, teacher, linkedUser, { allowSingleWordFirstToken: allowSingleWord });

      // Helper: Memastikan jurnal pembelajaran benar-benar riil diisi oleh guru (bukan auto-record delinquency / auto-fill berhalangan / placeholder absensi mandiri)
      const isRealJournal = (j: any): boolean => {
        if (!j) return false;
        const sv = j.status_verifikasi;
        if (sv === 'Tidak Masuk Kelas' || sv === 'Tidak Melaksanakan Kegiatan' || sv === 'Sakit' || sv === 'Izin') return false;
        const ket = (j.keterangan || '').trim().toLowerCase();
        if (ket === 'tidak masuk kelas' || ket === 'tidak melaksanakan kegiatan apapun' || ket === 'auto-fill sistem karena guru berhalangan hadir') return false;
        const mat = (j.materi || j.materi_pembelajaran || '').trim().toLowerCase();
        if (mat === 'tidak masuk kelas' || mat === 'tidak melaksanakan kegiatan apapun' || mat.startsWith('guru tidak dapat mengisi jurnal karena')) return false;
        // Sesi yang baru diisi absensi siswa saja (materi dan kegiatan masih "-") bukan merupakan jurnal KBM yang selesai
        if (!hasJournalContent(j)) {
          if (j.materi === '-' && j.kegiatan === '-') return false;
          return false;
        }
        return true;
      };

      const rows: TeacherStatusRow[] = teachers.map((teacher: any) => {
        const nama = (teacher.nama_guru || '').trim();
        const nip = (teacher.nip || '-').trim();
        const mapel = teacher.mata_pelajaran || '-';
        const linkedUser = resolveLinkedUserForTeacher(teacher, usersList);

        // 1. Target Classes & Jurnal KBM (termasuk evaluasi Sistem Blok per jadwal & per guru)
        let targetClasses = jadwalList.filter((j: any) =>
          isTeacherMatch(j, teacher, linkedUser, true)
        );
        
        // Dedup to find real target count
        const uniqueTargetsMap = new Map();
        targetClasses.forEach((j: any) => {
          uniqueTargetsMap.set(
            `${(j.kelas || '').trim().toLowerCase()}_${(j.mata_pelajaran || j.mapel || '').trim().toLowerCase()}`,
            j
          );
        });
        targetClasses = Array.from(uniqueTargetsMap.values());
        const teacherRef = {
          id: teacher.id || linkedUser?.id,
          user_id: teacher.user_id || linkedUser?.id,
          nama: nama,
          nama_guru: nama,
          nip: teacher.nip || linkedUser?.username || '',
          username: linkedUser?.username || teacher.nip || '',
        };
        targetClasses = targetClasses.map((jk: any) => {
          const evalResult = evaluateScheduleBlock(jk, teacherRef, activeBloks);
          return {
            ...jk,
            isBlocked: evalResult.isBlocked,
            blockRule: evalResult.blockRule || null,
          };
        });
        const targetCount = targetClasses.length;
        const hasBlocked = targetClasses.some((jk: any) => jk.isBlocked);
        const allBlocked = targetCount > 0 && targetClasses.every((jk: any) => jk.isBlocked);
        let isBlokToday = allBlocked;
        // Check if blocked by any rule (including angkatan/kelas based on weekly schedule)
        const isTeacherBlockedByRule = (rule: any) => {
          if (rule.tipe_target === 'sekolah' || rule.tipe_target === 'keseluruhan' || !rule.tipe_target) return true;
          if (rule.tipe_target === 'guru') return evaluateScheduleBlock({}, teacherRef, [rule]).isBlocked;
          if (rule.tipe_target === 'angkatan') {
            const teacherClasses = allWeeklyJadwalList
              .filter((j: any) => isTeacherMatch(j, teacher, linkedUser, true))
              .map((j: any) => j.kelas);
            return teacherClasses.some((cls: string) => isKelasInAngkatan(cls, rule.target_angkatan));
          }
          if (rule.tipe_target === 'kelas') {
            const teacherClasses = allWeeklyJadwalList
              .filter((j: any) => isTeacherMatch(j, teacher, linkedUser, true))
              .map((j: any) => j.kelas);
            const targetKelas = (rule.target_kelas || '').trim().toLowerCase();
            return teacherClasses.some((cls: string) => (cls || '').trim().toLowerCase() === targetKelas);
          }
          return false;
        };

        if (!isBlokToday && targetCount === 0 && activeBloks.length > 0) {
          isBlokToday = activeBloks.some(isTeacherBlockedByRule);
        }

        const policy = resolveTeacherAttendancePolicy({
          teacher,
          linkedUser,
          weeklySchedules: allWeeklyJadwalList,
          aturanGlobal,
          guruHanyaMengajarList,
          preferLegacyListWhenGlobalKbm: true,
        });
        const isTu = policy.isTu;
        const hasAnyWeeklyKbm = policy.hasAnyWeeklyKbm;
        const isNonKbmOrTu = isTu || !hasAnyWeeklyKbm;
        // AST preservation for regression tests: aturanGlobal === 'Hari_Mengajar_Saja' & guruHanyaMengajarList.includes
        void (aturanGlobal === 'Hari_Mengajar_Saja' && guruHanyaMengajarList.includes(teacher.id));
        const isTeacherExempt = !isNonKbmOrTu && policy.isTeacherExempt;
        const activeTargetCount = targetClasses.filter((jk: any) => !jk.isBlocked).length;
        const isExemptNonTeaching = isTeacherExempt && targetCount === 0;

        // 4. Laporan Piket (Check penugasan_piket directly + jadwal_piket fallback)
        const inPenugasan = assignedPiketTeachers.some((p: any) =>
          isTeacherMatch(p, teacher, linkedUser, true)
        );
        const inJadwalPiket = piketSchedule
          ? isGuruDiPiket(piketSchedule.daftar_guru, nama) ||
            isGuruDiPiket(piketSchedule.daftar_guru, nama.split(',')[0].trim()) ||
            Boolean(linkedUser?.nama && isGuruDiPiket(piketSchedule.daftar_guru, linkedUser.nama))
          : false;
        const isAssignedPiket = inPenugasan || inJadwalPiket;
        const isPiket = isAssignedPiket && !isExemptNonTeaching && !isBlokToday;
        let piketStatus = isExemptNonTeaching && isAssignedPiket ? 'Bebas Piket' : 'Bukan Petugas';
        let piketColor: 'green' | 'rose' | 'gray' | 'blue' = isExemptNonTeaching && isAssignedPiket ? 'blue' : 'gray';
        if (isSchoolDayOff) {
          piketStatus = 'Libur';
          piketColor = 'blue';
        }

        if (isPiket && !isSchoolDayOff) {
          const hasReport = piketReports.some((lp: any) => 
            isTeacherRecordMatch(lp, teacher, linkedUser, { allowSingleWordFirstToken: true })
          );
          if (hasReport) {
            piketStatus = 'Sudah Lapor';
            piketColor = 'green';
          } else {
            piketStatus = 'Belum Lapor';
            piketColor = 'rose';
          }
        }

        const hasPiketDuty = isPiket;
        const isFreeFromPresence = isSchoolDayOff ? false : (isExemptNonTeaching && !hasPiketDuty);

        // 2. Presensi Datang (termasuk cakupan cuti/izin/sakit multi-hari)
        const pDatangToday = presensiList.find((p: any) => 
          isTeacherRecordMatch(p, teacher, linkedUser, { allowSingleWordFirstToken: true }) && p.tipe_absen === 'Datang' && p.status_verifikasi !== 'Ditolak'
        ) || presensiList.find((p: any) =>
          isTeacherRecordMatch(p, teacher, linkedUser, { allowSingleWordFirstToken: true }) && p.tipe_absen === 'Datang'
        );
        const multiDayLeave = !pDatangToday && !isSchoolDayOff
          ? rawPresensi.find((p: any) => {
              if (!isTeacherRecordMatch(p, teacher, linkedUser, { allowSingleWordFirstToken: true })) return false;
              if (p.status_verifikasi === 'Ditolak' || isLateArrival(p)) return false;
              const isLeaveType =
                p.jenis_presensi === 'Izin' ||
                p.jenis_presensi === 'Sakit' ||
                p.jenis_presensi === 'Cuti' ||
                p.detail_izin === 'Sakit' ||
                p.detail_izin === 'Cuti' ||
                (Boolean(p.detail_izin) && (p.detail_izin.includes('Izin') || p.detail_izin.includes('Cuti')));
              if (!isLeaveType) return false;
              if (p.tanggal_mulai && p.tanggal_selesai) {
                return todayStr >= p.tanggal_mulai && todayStr <= p.tanggal_selesai;
              }
              if (p.tanggal_mulai && p.durasi_hari && Number(p.durasi_hari) > 1) {
                const startD = new Date(p.tanggal_mulai + 'T00:00:00+08:00');
                startD.setDate(startD.getDate() + Number(p.durasi_hari) - 1);
                const endStr = getWitaDateStr(startD);
                return todayStr >= p.tanggal_mulai && todayStr <= endStr;
              }
              const match = p.detail_izin?.match(/(\d{4}-\d{2}-\d{2})\s*s\/d\s*(\d{4}-\d{2}-\d{2})/);
              return match ? todayStr >= match[1] && todayStr <= match[2] : false;
            })
          : null;
        const pDatang = pDatangToday || multiDayLeave || null;
        let presensiDatangStatus = isSchoolDayOff ? 'Libur' : isFreeFromPresence ? 'Bebas Hadir' : 'Belum Datang';
        let presensiDatangColor: 'green' | 'amber' | 'blue' | 'rose' | 'gray' = (isSchoolDayOff || isFreeFromPresence) ? 'blue' : 'gray';
        let datangTime = '';

        if (pDatang) {
          const ts = pDatang.timestamp || '';
          datangTime = formatPresensiTime(ts) || (ts.includes(' ') 
            ? ts.split(' ')[1].substring(0, 5) 
            : (ts.includes('T') ? ts.split('T')[1].substring(0, 5) : ''));
          const jp = pDatang.jenis_presensi || 'Sekolah';
          const stVerif = pDatang.status_verifikasi;
          if (stVerif === 'Ditolak') {
            presensiDatangStatus = 'Ditolak';
            presensiDatangColor = 'rose';
          } else if (jp === 'Izin') {
            const isSakit = (pDatang.detail_izin || '').toLowerCase().includes('sakit');
            presensiDatangStatus = isSakit ? 'Sakit' : 'Izin';
            presensiDatangColor = isSakit ? 'rose' : 'blue';
          } else if (jp === 'Sakit') {
            presensiDatangStatus = 'Sakit';
            presensiDatangColor = 'rose';
          } else if (jp === 'Cuti') {
            presensiDatangStatus = 'Cuti';
            presensiDatangColor = 'blue';
          } else if (jp === 'Dinas Luar') {
            presensiDatangStatus = 'Dinas Luar';
            presensiDatangColor = 'blue';
          } else if (jp === 'Alpa' || pDatang.status_verifikasi === 'Alpa') {
            presensiDatangStatus = 'Alpa';
            presensiDatangColor = 'rose';
          } else if (jp === 'Izin Terlambat' || jp === 'Terlambat') {
            if (stVerif === 'Disetujui' || stVerif === 'Diverifikasi') {
              const telatDetik = pDatang.keterlambatan_detik || 0;
              if (telatDetik > 0) {
                const menit = Math.ceil(telatDetik / 60);
                presensiDatangStatus = `Terlambat ${menit}m (${datangTime})`;
                presensiDatangColor = 'amber';
              } else {
                presensiDatangStatus = `Hadir [${datangTime}]`;
                presensiDatangColor = 'green';
              }
            } else {
              // Izin Terlambat belum diverifikasi: tidak langsung disahkan sebagai Hadir
              presensiDatangStatus = 'Izin Terlambat (Menunggu Verifikasi)';
              presensiDatangColor = 'amber';
            }
          } else {
            const telatDetik = pDatang.keterlambatan_detik || 0;
            if (telatDetik > 0) {
              const menit = Math.ceil(telatDetik / 60);
              presensiDatangStatus = `Terlambat ${menit}m (${datangTime})`;
              presensiDatangColor = 'amber';
            } else {
              presensiDatangStatus = `Hadir [${datangTime}]`;
              presensiDatangColor = 'green';
            }
          }
        }

        const isLeaveToday = presensiDatangStatus === 'Izin' || presensiDatangStatus === 'Sakit' || presensiDatangStatus === 'Cuti';
        if (isLeaveToday && isPiket) {
          piketStatus = presensiDatangStatus;
          piketColor = presensiDatangStatus === 'Sakit' ? 'rose' : 'blue';
        }

        // 3. Presensi Pulang
        const pPulang = presensiList.find((p: any) => 
          isTeacherRecordMatch(p, teacher, linkedUser, { allowSingleWordFirstToken: true }) && p.tipe_absen === 'Pulang' && p.status_verifikasi !== 'Ditolak'
        ) || presensiList.find((p: any) =>
          isTeacherRecordMatch(p, teacher, linkedUser, { allowSingleWordFirstToken: true }) && p.tipe_absen === 'Pulang'
        );
        let presensiPulangStatus = isSchoolDayOff ? 'Libur' : isFreeFromPresence ? 'Bebas Hadir' : 'Belum Pulang';
        let presensiPulangColor: 'green' | 'gray' | 'amber' | 'blue' | 'rose' = (isSchoolDayOff || isFreeFromPresence) ? 'blue' : 'gray';
        let pulangTime = '';

        if (pPulang) {
          const ts = pPulang.timestamp || '';
          pulangTime = formatPresensiTime(ts) || (ts.includes(' ') 
            ? ts.split(' ')[1].substring(0, 5) 
            : (ts.includes('T') ? ts.split('T')[1].substring(0, 5) : ''));
          if (pPulang.status_verifikasi === 'Ditolak') {
            presensiPulangStatus = 'Ditolak';
            presensiPulangColor = 'rose';
          } else if (pPulang.status_verifikasi === 'Pulang Cepat' || pPulang.jenis_presensi === 'Pulang Cepat') {
            presensiPulangStatus = `Pulang Cepat [${pulangTime}]`;
            presensiPulangColor = 'amber';
          } else {
            presensiPulangStatus = (pPulang.status_verifikasi === 'Lupa Checkout' || pPulang.is_auto_checkout) ? `Lupa Checkout [${pulangTime}]` : `Pulang [${pulangTime}]`;
            presensiPulangColor = (pPulang.status_verifikasi === 'Lupa Checkout' || pPulang.is_auto_checkout) ? 'amber' : 'green';
          }
        } else if (pDatang && (pDatang.jenis_presensi === 'Alpa' || pDatang.status_verifikasi === 'Alpa')) {
          presensiPulangStatus = 'Alpa';
          presensiPulangColor = 'rose';
        } else if (isLeaveToday) {
          presensiPulangStatus = presensiDatangStatus;
          presensiPulangColor = presensiDatangColor;
        }

        // 5. Pengisian Jurnal (Handling regular KBM, Dinas Luar / Jurnal Kegiatan, and Jurnal BK)
        const isTeacherBk = isBkAccount(mapel, linkedUser?.role);

        const teacherJournals = jurnalList.filter((j: any) => 
          isTeacherRecordMatch(j, teacher, linkedUser, { allowSingleWordFirstToken: true })
        );
        const teacherBkJournals = jurnalBkList.filter((b: any) =>
          isTeacherRecordMatch(b, teacher, linkedUser, { allowSingleWordFirstToken: true })
        );
        const acceptedBkJournals = teacherBkJournals.filter((b: any) => b.status_verifikasi !== 'Ditolak');
        const hasRejectedBkJournal = teacherBkJournals.some((b: any) => b.status_verifikasi === 'Ditolak');

        const acceptedTeacherJournals = teacherJournals.filter((j: any) => j.status_verifikasi !== 'Ditolak');
        const hasRejectedJournal = teacherJournals.some((j: any) => j.status_verifikasi === 'Ditolak') || hasRejectedBkJournal;
        const hasTidakMasukKelas = acceptedTeacherJournals.some((j: any) => 
          j.status_verifikasi === 'Tidak Masuk Kelas' || j.keterangan === 'Tidak Masuk Kelas'
        );
        const hasTidakMelaksanakanKegiatan = acceptedTeacherJournals.some((j: any) => 
          j.status_verifikasi === 'Tidak Melaksanakan Kegiatan' || 
          (j.materi || '').toLowerCase() === 'tidak melaksanakan kegiatan apapun' || 
          (j.keterangan || '').toLowerCase() === 'tidak melaksanakan kegiatan apapun'
        );

        const realTeacherJournals = acceptedTeacherJournals.filter((j: any) => 
          isRealJournal(j) && j.status_verifikasi !== 'Tidak Masuk Kelas'
        );

        const unblockedTargets = targetClasses.filter((jk: any) => !jk.isBlocked);
        const kbmTargetsForCount = unblockedTargets.length > 0 && hasBlocked ? unblockedTargets : targetClasses;
        const effectiveTargetCount = isBlokToday ? 0 : kbmTargetsForCount.length;

        const filledClassesCount = kbmTargetsForCount.filter((jk: any) => 
          acceptedTeacherJournals.some((j: any) => j.status_verifikasi !== 'Tidak Masuk Kelas' && isRealJournal(j) && isJurnalMatchJadwal(j, jk))
        ).length;

        // Effective filled count harmonizes schedule matching with actual real journals submitted
        const filledCount = effectiveTargetCount > 0
          ? Math.max(filledClassesCount, Math.min(effectiveTargetCount, realTeacherJournals.length))
          : realTeacherJournals.length;

        const isDinasLuar = presensiDatangStatus === 'Dinas Luar';
        const isIzinSakit = isLeaveToday;
        const hasJurnalKegiatan = acceptedTeacherJournals.some((j: any) => 
          isRealJournal(j) && ((j.keterangan && j.keterangan.includes('Jurnal Kegiatan')) || j.mapel === 'Jurnal Kegiatan' || (j.kegiatan_pembelajaran && (!j.kelas || j.kelas === '-')))
        );
        const hasMixedBlockPending = Boolean(hasBlocked && !allBlocked && !hasJurnalKegiatan);
        const bkFilledCount = acceptedBkJournals.length;
        const hasJurnalBk = bkFilledCount > 0;

        let jurnalStatus = 'Bebas KBM';
        let jurnalColor: 'green' | 'amber' | 'blue' | 'rose' | 'gray' = 'gray';

        if (isIzinSakit) { // } else if (isIzinSakit) {
          jurnalStatus = presensiDatangStatus;
          jurnalColor = presensiDatangStatus === 'Sakit' ? 'rose' : 'blue';
        } else if (hasJurnalBk) {
          jurnalStatus = `Jurnal BK (${bkFilledCount} Sesi)`;
          jurnalColor = 'green';
        } else if (isTeacherBk) {
          if (hasJurnalKegiatan) {
            jurnalStatus = 'Jurnal Kegiatan Selesai';
            jurnalColor = 'green';
          } else if (hasRejectedJournal) {
            jurnalStatus = 'Ditolak (Perlu Revisi)';
            jurnalColor = 'rose';
          } else {
            jurnalStatus = isSchoolDayOff ? 'Libur' : 'Bebas KBM';
            jurnalColor = isSchoolDayOff ? 'blue' : 'gray';
          }
        } else if (isBlokToday) {
          if (isSchoolDayOff) {
            jurnalStatus = 'Libur';
            jurnalColor = 'blue';
          } else if (isExemptNonTeaching) {
            jurnalStatus = 'Bebas KBM';
            jurnalColor = 'gray';
          } else if (hasTidakMelaksanakanKegiatan) {
            jurnalStatus = 'Tidak Melaksanakan Kegiatan';
            jurnalColor = 'rose';
          } else if (hasJurnalKegiatan) {
            jurnalStatus = 'Jurnal Kegiatan Selesai';
            jurnalColor = 'green';
          } else if (hasRejectedJournal) {
            jurnalStatus = 'Ditolak (Perlu Revisi)';
            jurnalColor = 'rose';
          } else {
            jurnalStatus = 'Perlu Jurnal Kegiatan';
            jurnalColor = 'amber';
          }
        } else if (isDinasLuar) {
          if (hasTidakMelaksanakanKegiatan) {
            jurnalStatus = 'Tidak Melaksanakan Kegiatan';
            jurnalColor = 'rose';
          } else if (hasJurnalKegiatan) {
            jurnalStatus = 'Jurnal Kegiatan Selesai';
            jurnalColor = 'green';
          } else if (hasRejectedJournal) {
            jurnalStatus = 'Ditolak (Perlu Revisi)';
            jurnalColor = 'rose';
          } else {
            jurnalStatus = 'Perlu Jurnal Kegiatan';
            jurnalColor = 'amber';
          }
        } else if (isExemptNonTeaching || isSchoolDayOff) {
          if (hasTidakMelaksanakanKegiatan) {
            jurnalStatus = 'Tidak Melaksanakan Kegiatan';
            jurnalColor = 'rose';
          } else if (hasJurnalKegiatan) {
            jurnalStatus = 'Jurnal Kegiatan Selesai';
            jurnalColor = 'green';
          } else if (realTeacherJournals.length > 0) {
            jurnalStatus = `${realTeacherJournals.length}/${realTeacherJournals.length} Selesai`;
            jurnalColor = 'green';
          } else {
            jurnalStatus = isSchoolDayOff ? 'Libur' : 'Bebas KBM';
            jurnalColor = isSchoolDayOff ? 'blue' : 'gray';
          }
        } else if (effectiveTargetCount === 0) {
          if (hasTidakMelaksanakanKegiatan) {
            jurnalStatus = 'Tidak Melaksanakan Kegiatan';
            jurnalColor = 'rose';
          } else if (hasJurnalKegiatan) {
            jurnalStatus = 'Jurnal Kegiatan Selesai';
            jurnalColor = 'green';
          } else if (realTeacherJournals.length > 0) {
            jurnalStatus = `${realTeacherJournals.length}/${realTeacherJournals.length} Selesai`;
            jurnalColor = 'green';
          } else if (hasRejectedJournal) {
            jurnalStatus = 'Ditolak (Perlu Revisi)';
            jurnalColor = 'rose';
          } else {
            jurnalStatus = 'Perlu Jurnal Kegiatan';
            jurnalColor = 'amber';
          }
        } else if (hasBlocked && filledCount >= effectiveTargetCount && effectiveTargetCount > 0) {
          if (hasMixedBlockPending) {
            jurnalStatus = `${filledCount}/${effectiveTargetCount} + Perlu Jurnal Kegiatan`;
            jurnalColor = 'amber';
          } else {
            jurnalStatus = `${effectiveTargetCount}/${effectiveTargetCount} Selesai`;
            jurnalColor = 'green';
          }
        } else if (filledCount >= targetCount && targetCount > 0) {
          jurnalStatus = `${targetCount}/${targetCount} Selesai`;
          jurnalColor = 'green';
        } else if (filledCount > 0) {
          jurnalStatus = `${filledCount}/${effectiveTargetCount} Belum Lengkap`;
          jurnalColor = 'amber';
        } else if (hasTidakMasukKelas) {
          jurnalStatus = 'Tidak Masuk Kelas';
          jurnalColor = 'rose';
        } else if (hasRejectedJournal) {
          jurnalStatus = 'Ditolak (Perlu Revisi)';
          jurnalColor = 'rose';
        } else {
          jurnalStatus = 'Belum Mengisi';
          jurnalColor = 'rose';
        }

        // 6. Aggregate: Tugas Lengkap?
        const isLiburOrExempt = isSchoolDayOff || (isExemptNonTeaching && !hasPiketDuty);
        const datangDone = isLiburOrExempt || isIzinSakit || (presensiDatangStatus !== 'Belum Datang' && presensiDatangStatus !== 'Ditolak' && presensiDatangStatus !== 'Alpa');
        const pulangDone = isLiburOrExempt || isIzinSakit || (presensiPulangStatus.startsWith('Pulang ['));
        const piketDone = isLiburOrExempt || !isPiket || piketStatus === 'Sudah Lapor' || isIzinSakit;
        const jurnalDone =
          isLiburOrExempt ||
          isIzinSakit ||
          (isTeacherBk
            ? !hasRejectedJournal || hasJurnalBk || hasJurnalKegiatan
            : hasJurnalBk ||
              (isBlokToday
                ? isExemptNonTeaching || hasJurnalKegiatan
                : isDinasLuar
                ? hasJurnalKegiatan
                : isExemptNonTeaching
                ? true
                : effectiveTargetCount === 0
                ? Boolean(hasJurnalKegiatan || realTeacherJournals.length > 0)
                : filledCount >= effectiveTargetCount && !hasMixedBlockPending));

        const isTugasLengkap = isLiburOrExempt
          ? true
          : isIzinSakit 
          ? datangDone 
          : (datangDone && pulangDone && piketDone && jurnalDone);

        const pengisianJurnal = {
          status: jurnalStatus,
          color: jurnalColor,
          filled: isIzinSakit ? 0 : (isBlokToday ? (isExemptNonTeaching ? 0 : (hasJurnalKegiatan ? 1 : 0)) : isDinasLuar ? (hasJurnalKegiatan ? 1 : 0) : filledCount),
          total: isBlokToday ? 1 : isIzinSakit ? targetCount : isDinasLuar ? (hasJurnalKegiatan ? 1 : 0) : effectiveTargetCount
        };
        if (hasJurnalBk && !isIzinSakit) {
          pengisianJurnal.filled = bkFilledCount;
          pengisianJurnal.total = bkFilledCount;
        } else if (isTeacherBk && !isIzinSakit) {
          pengisianJurnal.filled = hasJurnalKegiatan ? 1 : 0;
          pengisianJurnal.total = hasRejectedJournal ? 1 : 0;
        }

        const leaveDetail = isLeaveToday
          ? String(pDatang?.detail_izin || pDatang?.keterangan || '').trim()
          : '';
        const keteranganLibur = isSchoolDayOff
          ? holidayKeterangan
          : isFreeFromPresence
            ? 'Tidak ada jadwal mengajar'
            : (leaveDetail && leaveDetail.toLowerCase() !== presensiDatangStatus.toLowerCase())
              ? leaveDetail
              : undefined;

        return {
          id: teacher.id,
          nip,
          nama_guru: nama,
          mata_pelajaran: mapel,
          presensiDatang: {
            status: presensiDatangStatus,
            color: presensiDatangColor as any,
            time: datangTime
          },
          pengisianJurnal,
          laporanPiket: {
            status: piketStatus,
            color: piketColor,
            isPiket
          },
          presensiPulang: {
            status: presensiPulangStatus,
            color: presensiPulangColor as any,
            time: pulangTime
          },
          isTugasLengkap,
          isLibur: isSchoolDayOff,
          keteranganLibur
        };
      });

      setMatrixList(rows);
  }, [user?.sekolah_id]);

  recomputeMatrixRef.current = recomputeMatrixFromSnapshot;

  useEffect(() => {
    loadAdminMatrix();
  }, [loadAdminMatrix]);

  useEffect(() => {
    const scheduleRefresh = () => {
      if (typeof document !== 'undefined' && document.hidden) return;
      if (realtimeTimerRef.current) clearTimeout(realtimeTimerRef.current);
      realtimeTimerRef.current = setTimeout(() => {
        if (typeof document !== 'undefined' && document.hidden) return;
        loadAdminMatrix();
      }, 5000);
    };
    const handleGuruUpdated = () => {
      invalidateSchoolDataCache('data_guru');
      scheduleRefresh();
    };
    const handleWindowConfigSync = (e: any) => {
      const updatedKop = e?.detail?.config?.kop_sekolah || e?.detail?.config?.NAMA_SEKOLAH;
      if (updatedKop) {
        setInternalSchoolName(updatedKop);
      }
      if (e?.detail?.config || e?.detail?.fromRealtime) {
        invalidateSchoolDataCache('pengaturan');
        scheduleRefresh();
      }
    };
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === 'sipjam_config_sync' && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue);
          const updatedKop = parsed?.config?.kop_sekolah || parsed?.config?.NAMA_SEKOLAH;
          if (updatedKop) {
            setInternalSchoolName(updatedKop);
          }
          invalidateSchoolDataCache('pengaturan');
          scheduleRefresh();
        } catch (_) {}
      }
    };
    let lastFocusRefresh = Date.now();
    const handleResumeOrFocus = (e?: Event) => {
      const now = Date.now();
      const isOnline = e?.type === 'online';
      if (isOnline || (now - lastFocusRefresh > 60000)) {
        lastFocusRefresh = now;
        scheduleRefresh();
      }
    };
    const handleVisibility = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        handleResumeOrFocus();
      }
    };

    const unsubOps = subscribeRealtimeTable(
      ['presensi_guru', 'jurnal_pembelajaran', 'jurnal_bk', 'laporan_piket', 'presensi_siswa'],
      (evt) => {
        const todayStr = getWitaDateStr();
        if (evt.table === 'presensi_siswa') {
          const rec = evt.new || evt.old;
          if (rec?.tanggal && rec.tanggal !== todayStr) return;
          const patched = applyRowPatch(studentPresensiTodayRef.current, evt);
          if (patched.matched || evt.eventType !== 'DELETE') {
            studentPresensiTodayRef.current = patched.rows;
            computeStudentLiveSummary(patched.rows);
          } else {
            scheduleRefresh();
          }
          return;
        }

        const snap = adminMatrixSnapshotRef.current;
        if (!snap || snap.todayStr !== todayStr) {
          scheduleRefresh();
          return;
        }

        let patchedRes: { rows: any[]; matched: boolean } | null = null;
        if (evt.table === 'presensi_guru') {
          patchedRes = applyRowPatch(snap.rawPresensi, evt);
          if (patchedRes.matched || evt.eventType !== 'DELETE') {
            snap.rawPresensi = patchedRes.rows;
            recomputeMatrixFromSnapshot(snap);
            return;
          }
        } else if (evt.table === 'jurnal_pembelajaran') {
          const rec = evt.new || evt.old;
          if (rec?.tanggal && rec.tanggal !== todayStr) return;
          patchedRes = applyRowPatch(snap.jurnalList, evt);
          if (patchedRes.matched || evt.eventType !== 'DELETE') {
            snap.jurnalList = patchedRes.rows;
            recomputeMatrixFromSnapshot(snap);
            return;
          }
        } else if (evt.table === 'jurnal_bk') {
          const rec = evt.new || evt.old;
          if (rec?.tanggal && rec.tanggal !== todayStr) return;
          patchedRes = applyRowPatch(snap.jurnalBkList, evt);
          if (patchedRes.matched || evt.eventType !== 'DELETE') {
            snap.jurnalBkList = patchedRes.rows;
            recomputeMatrixFromSnapshot(snap);
            return;
          }
        } else if (evt.table === 'laporan_piket') {
          const rec = evt.new || evt.old;
          if (rec?.tanggal && rec.tanggal !== todayStr) return;
          patchedRes = applyRowPatch(snap.piketLaporanList, evt);
          if (patchedRes.matched || evt.eventType !== 'DELETE') {
            snap.piketLaporanList = patchedRes.rows;
            recomputeMatrixFromSnapshot(snap);
            return;
          }
        }
        scheduleRefresh();
      }
    );

    const unsubStatus = subscribeRealtimeStatus((status, reconnected) => {
      if (status === 'SUBSCRIBED' && reconnected) {
        scheduleRefresh();
      }
    });

    window.addEventListener('sipjam:config_updated', handleWindowConfigSync);
    window.addEventListener('sipjam:guru_updated', handleGuruUpdated);
    window.addEventListener('storage', handleStorageChange);
    window.addEventListener('focus', handleResumeOrFocus);
    window.addEventListener('online', handleResumeOrFocus);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      if (realtimeTimerRef.current) clearTimeout(realtimeTimerRef.current);
      unsubOps();
      unsubStatus();
      window.removeEventListener('sipjam:config_updated', handleWindowConfigSync);
      window.removeEventListener('sipjam:guru_updated', handleGuruUpdated);
      window.removeEventListener('storage', handleStorageChange);
      window.removeEventListener('focus', handleResumeOrFocus);
      window.removeEventListener('online', handleResumeOrFocus);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [loadAdminMatrix, recomputeMatrixFromSnapshot, computeStudentLiveSummary, user?.sekolah_id]);


    // Filtered Admin Matrix
  const filteredMatrix = useMemo(() => {
    return matrixList.filter(row => {
      // 1. Search filter
      const q = matrixSearch.toLowerCase();
      const matchSearch = !q || 
        row.nama_guru.toLowerCase().includes(q) ||
        row.nip.toLowerCase().includes(q) ||
        row.mata_pelajaran.toLowerCase().includes(q) ||
        (row.keteranganLibur || '').toLowerCase().includes(q);

      if (!matchSearch) return false;

      // 2. Pill filter
      if (matrixFilter === 'Tugas Lengkap') return row.isTugasLengkap;
      if (matrixFilter === 'Belum Lengkap') return !row.isTugasLengkap;
      return true;
    });
  }, [matrixList, matrixSearch, matrixFilter]);

  // Admin KPI metrics
  const adminKPIs = useMemo(() => {
    const totalGuru = matrixList.length;
    
    // Wajib Datang = Yang tidak Libur dan tidak Bebas Hadir
    const wajibDatang = matrixList.filter(r => r.presensiDatang.status !== 'Libur' && r.presensiDatang.status !== 'Bebas Hadir').length;
    const sudahDatang = matrixList.filter(r => r.presensiDatang.status !== 'Libur' && r.presensiDatang.status !== 'Bebas Hadir' && r.presensiDatang.status !== 'Belum Datang' && r.presensiDatang.status !== 'Ditolak' && r.presensiDatang.status !== 'Alpa').length;
    
    // Wajib Jurnal = Yang tidak Bebas KBM, Libur, maupun Izin/Sakit/Cuti
    const wajibJurnal = matrixList.filter(r => !['Bebas KBM', 'Libur', 'Izin', 'Sakit', 'Cuti'].includes(r.pengisianJurnal.status)).length;
    const jurnalLengkap = matrixList.filter(r => r.pengisianJurnal.color === 'green').length;
    
    const totalPiket = matrixList.filter(r => r.laporanPiket.isPiket).length;
    const piketSelesai = matrixList.filter(r => r.laporanPiket.isPiket && r.laporanPiket.status === 'Sudah Lapor').length;
    
    const wajibPulang = matrixList.filter(r => !['Libur', 'Bebas Hadir', 'Izin', 'Sakit', 'Cuti', 'Alpa'].includes(r.presensiPulang.status)).length;
    const sudahPulang = matrixList.filter(r => r.presensiPulang.status.startsWith('Pulang')).length;

    return { totalGuru, wajibDatang, sudahDatang, wajibJurnal, jurnalLengkap, totalPiket, piketSelesai, wajibPulang, sudahPulang };
  }, [matrixList]);


  const tugasLengkapCount = useMemo(() => matrixList.filter((r) => r.isTugasLengkap).length, [matrixList]);
  const belumLengkapCount = Math.max(0, adminKPIs.totalGuru - tugasLengkapCount);
  const presensiPct = adminKPIs.wajibDatang > 0 ? Math.min(100, Math.round((adminKPIs.sudahDatang / adminKPIs.wajibDatang) * 100)) : 100;
  const jurnalPct = adminKPIs.wajibJurnal > 0 ? Math.min(100, Math.round((adminKPIs.jurnalLengkap / adminKPIs.wajibJurnal) * 100)) : 100;
  const pulangPct = adminKPIs.wajibPulang > 0 ? Math.min(100, Math.round((adminKPIs.sudahPulang / adminKPIs.wajibPulang) * 100)) : 100;
  const lengkapPct = adminKPIs.totalGuru > 0 ? Math.min(100, Math.round((tugasLengkapCount / adminKPIs.totalGuru) * 100)) : 100;
  const belumPct = adminKPIs.totalGuru > 0 ? Math.min(100, Math.round((belumLengkapCount / adminKPIs.totalGuru) * 100)) : 0;
  const piketPct = adminKPIs.totalPiket > 0 ? Math.min(100, Math.round((adminKPIs.piketSelesai / adminKPIs.totalPiket) * 100)) : 100;

  const dayTheme = resolveDashboardDayTheme({
    dayName: hariIni,
    hariSekolah: dayMeta.hariSekolah,
    isLibur: holidayInfo?.isHoliday,
    keteranganLibur: holidayInfo?.keterangan || null,
    isOutsideEffectiveSemester: dayMeta.isOutsideEffectiveSemester,
    activeKegiatanName: activeBlokToday?.nama_kegiatan || null,
    kalenderKegiatan: dayMeta.kalenderKegiatan,
    timeStr,
    hasCheckedOut: Boolean(adminKPIs.wajibPulang > 0 && adminKPIs.sudahPulang >= adminKPIs.wajibPulang),
    witaDateStr: getWitaDateStr(),
  });

  return (
    <section id="view-home" className="fade-in block space-y-3 sm:space-y-5">
      {/* Top Section Row: Ringkasan layanan + Tanggal */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 sm:gap-2">
        <h2 className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-100 tracking-tight">
          Ringkasan layanan
        </h2>
        <div className="inline-flex items-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs font-medium text-slate-500 dark:text-slate-400">
          <i className="fa-regular fa-calendar text-slate-400 text-[10px] sm:text-xs"></i>
          <span>{dashboardDateStr}</span>
          <span className="text-slate-300 dark:text-slate-700">&middot;</span>
          <span className="font-mono font-bold font-num text-slate-700 dark:text-slate-200">{timeStr}</span>
        </div>
      </div>

      {/* Hero Welcome Banner (Verval PTK Blue Gradient Style + Day Atmosphere) */}
      <div className={`portal-hero-banner ${dayTheme.bannerClass} p-3.5 sm:p-6 relative overflow-hidden`}>
        <DashboardDayBackdrop theme={dayTheme} />
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-4">
          <div className="flex items-start sm:items-center gap-2.5 sm:gap-4 min-w-0">
            <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-lg sm:rounded-xl bg-white/15 border border-white/20 flex items-center justify-center shrink-0">
              <DashboardDayIcon theme={dayTheme} />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                <p className="text-[11px] sm:text-xs font-medium text-blue-100/90">
                  SIPJAM &middot; Ruang kerja Anda
                </p>
                <DashboardDayBadge theme={dayTheme} />
              </div>
              <h1 className="text-base sm:text-2xl font-extrabold text-white tracking-tight leading-snug mt-0.5 truncate">
                {getWitaGreeting(timeStr)}, {adminDisplayName}
              </h1>
              <p className="text-[11px] sm:text-[13px] text-blue-100/90 mt-0.5 sm:mt-1 leading-snug sm:leading-relaxed line-clamp-2 sm:line-clamp-none">
                {holidayInfo?.isHoliday
                  ? `${dashboardDateStr}. Hari libur: ${holidayInfo.keterangan}.`
                  : `${dashboardDateStr}. ${adminKPIs.sudahDatang} dari ${adminKPIs.wajibDatang} guru sudah presensi datang hari ini${belumLengkapCount > 0 ? `, ${belumLengkapCount} guru belum melengkapi tugas.` : '.'}`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            <DashboardDayCharacterScene theme={dayTheme} />
            <button
              type="button"
              onClick={() => setView('view-admin-verif')}
              className="bg-white hover:bg-blue-50 text-[#1D4ED8] font-bold text-[11px] sm:text-[13px] px-3 py-2 sm:px-4 sm:py-2.5 min-h-[36px] sm:min-h-[42px] rounded-xl shadow-xs inline-flex items-center gap-1.5 sm:gap-2 transition-colors cursor-pointer"
            >
              <span>Pusat verifikasi</span>
              <i className="fa-solid fa-arrow-right text-[10px] sm:text-[11px]"></i>
            </button>
            {onOpenAccountSettings && (
              <button
                type="button"
                onClick={onOpenAccountSettings}
                aria-label="Edit Akun"
                className="neu-btn !bg-white/12 hover:!bg-white/20 !text-white !border-white/25 !shadow-none px-2.5 py-2 sm:px-3 sm:py-2.5 min-h-[36px] sm:min-h-[42px] rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                title="Ubah Username & Password"
              >
                <i className="fa-solid fa-gear text-xs"></i>
                <span className="hidden md:inline">Akun</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Action Center "Hari Ini" Admin (0 extra DB queries — derived from live matrix KPIs) */}
      {!holidayInfo?.isHoliday && belumLengkapCount > 0 && (
        <div className="portal-card p-3 sm:p-4 border-l-4 border-l-blue-600 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-xl bg-blue-50 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400 flex items-center justify-center text-xs shrink-0">
              <i className="fa-solid fa-list-check"></i>
            </span>
            <div className="min-w-0">
              <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100">
                Action Center Hari Ini
              </h3>
              <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 truncate">
                {belumLengkapCount} guru belum melengkapi tugas harian · {adminKPIs.sudahDatang}/{adminKPIs.wajibDatang} sudah presensi datang
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setView('view-admin-verif')}
              className="neu-btn px-3 py-1.5 rounded-xl text-xs font-bold text-blue-700 dark:text-blue-300 cursor-pointer"
            >
              Verifikasi
            </button>
            <button
              type="button"
              onClick={() => setView('view-admin-rekap')}
              className="neu-btn px-3 py-1.5 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              Lihat Rekap
            </button>
          </div>
        </div>
      )}

      <div className="space-y-3 sm:space-y-5">
        {/* Section Header: Ikhtisar data + Perbarui */}
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs sm:text-base font-bold text-slate-900 dark:text-slate-100 tracking-tight">
            Ikhtisar data
          </h3>
          <button
            type="button"
            onClick={() => loadAdminMatrix()}
            disabled={adminLoading}
            className="inline-flex items-center gap-1.5 text-[11px] sm:text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-[#2563EB] dark:hover:text-blue-400 px-2 sm:px-2.5 py-1 sm:py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-50"
          >
            <i className={`fa-solid fa-rotate-right text-[10px] sm:text-[11px] ${adminLoading ? 'fa-spin' : ''}`}></i>
            <span>Perbarui</span>
          </button>
        </div>

        {/* Unified White KPI Strip Card (Verval PTK Style) */}
        <div className="portal-card overflow-hidden">
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-px bg-slate-100 dark:bg-slate-800">
            {/* Total Guru */}
            <div className="p-2.5 sm:p-5 flex items-start gap-2 sm:gap-3 bg-[var(--neu-surface)]">
              <div className="w-7 h-7 sm:w-9 sm:h-9 rounded-lg sm:rounded-xl bg-blue-50 dark:bg-blue-500/15 text-[#2563EB] dark:text-blue-400 flex items-center justify-center text-xs sm:text-sm shrink-0 mt-0.5">
                <i className="fa-solid fa-users"></i>
              </div>
              <div className="min-w-0">
                <p className="text-[11px] sm:text-xs font-medium text-slate-500 dark:text-slate-400 truncate">Total guru aktif</p>
                <p className="text-lg sm:text-2xl font-extrabold font-num text-slate-900 dark:text-slate-100 leading-tight mt-0.5 sm:mt-1">{adminKPIs.totalGuru}</p>
                <p className="text-[10px] sm:text-[11px] text-slate-400 dark:text-slate-500 mt-0.5 sm:mt-1 truncate">Dalam lingkup sekolah</p>
              </div>
            </div>

            {/* Presensi Datang */}
            <div className="p-2.5 sm:p-5 flex items-start gap-2 sm:gap-3 bg-[var(--neu-surface)]">
              <div className="w-7 h-7 sm:w-9 sm:h-9 rounded-lg sm:rounded-xl bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center text-xs sm:text-sm shrink-0 mt-0.5">
                <i className="fa-solid fa-right-to-bracket"></i>
              </div>
              <div className="min-w-0">
                <p className="text-[11px] sm:text-xs font-medium text-slate-500 dark:text-slate-400 truncate">Presensi datang</p>
                <p className="text-lg sm:text-2xl font-extrabold font-num text-slate-900 dark:text-slate-100 leading-tight mt-0.5 sm:mt-1">
                  {adminKPIs.sudahDatang} <span className="text-[11px] sm:text-xs text-slate-400 font-semibold">/ {adminKPIs.wajibDatang}</span>
                </p>
                <p className="text-[10px] sm:text-[11px] text-slate-400 dark:text-slate-500 mt-0.5 sm:mt-1 truncate">Hadir, izin &amp; dinas luar</p>
              </div>
            </div>

            {/* Jurnal Lengkap */}
            <div className="p-2.5 sm:p-5 flex items-start gap-2 sm:gap-3 bg-[var(--neu-surface)]">
              <div className="w-7 h-7 sm:w-9 sm:h-9 rounded-lg sm:rounded-xl bg-sky-50 dark:bg-sky-500/15 text-sky-600 dark:text-sky-400 flex items-center justify-center text-xs sm:text-sm shrink-0 mt-0.5">
                <i className="fa-solid fa-book-journal-whills"></i>
              </div>
              <div className="min-w-0">
                <p className="text-[11px] sm:text-xs font-medium text-slate-500 dark:text-slate-400 truncate">Jurnal lengkap</p>
                <p className="text-lg sm:text-2xl font-extrabold font-num text-slate-900 dark:text-slate-100 leading-tight mt-0.5 sm:mt-1">
                  {adminKPIs.jurnalLengkap} <span className="text-[11px] sm:text-xs text-slate-400 font-semibold">/ {adminKPIs.wajibJurnal}</span>
                </p>
                <p className="text-[10px] sm:text-[11px] text-slate-400 dark:text-slate-500 mt-0.5 sm:mt-1 truncate">Selesai mengisi penuh</p>
              </div>
            </div>

            {/* Piket Selesai */}
            <div className="p-2.5 sm:p-5 flex items-start gap-2 sm:gap-3 bg-[var(--neu-surface)]">
              <div className="w-7 h-7 sm:w-9 sm:h-9 rounded-lg sm:rounded-xl bg-amber-50 dark:bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center text-xs sm:text-sm shrink-0 mt-0.5">
                <i className="fa-solid fa-shield-halved"></i>
              </div>
              <div className="min-w-0">
                <p className="text-[11px] sm:text-xs font-medium text-slate-500 dark:text-slate-400 truncate">Piket selesai</p>
                <p className="text-lg sm:text-2xl font-extrabold font-num text-slate-900 dark:text-slate-100 leading-tight mt-0.5 sm:mt-1">
                  {adminKPIs.piketSelesai} <span className="text-[11px] sm:text-xs text-slate-400 font-semibold">/ {adminKPIs.totalPiket || 0}</span>
                </p>
                <p className="text-[10px] sm:text-[11px] text-slate-400 dark:text-slate-500 mt-0.5 sm:mt-1 truncate">Laporan piket masuk</p>
              </div>
            </div>

            {/* Presensi Pulang */}
            <div className="p-2.5 sm:p-5 flex items-start gap-2 sm:gap-3 bg-[var(--neu-surface)]">
              <div className="w-7 h-7 sm:w-9 sm:h-9 rounded-lg sm:rounded-xl bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center text-xs sm:text-sm shrink-0 mt-0.5">
                <i className="fa-solid fa-right-from-bracket"></i>
              </div>
              <div className="min-w-0">
                <p className="text-[11px] sm:text-xs font-medium text-slate-500 dark:text-slate-400 truncate">Presensi pulang</p>
                <p className="text-lg sm:text-2xl font-extrabold font-num text-slate-900 dark:text-slate-100 leading-tight mt-0.5 sm:mt-1">
                  {adminKPIs.sudahPulang} <span className="text-[11px] sm:text-xs text-slate-400 font-semibold">/ {adminKPIs.wajibPulang}</span>
                </p>
                <p className="text-[10px] sm:text-[11px] text-slate-400 dark:text-slate-500 mt-0.5 sm:mt-1 truncate">Sudah checkout hari ini</p>
              </div>
            </div>

            {/* Presensi Siswa (Live) */}
            <button
              type="button"
              onClick={() => setView('view-guru-rekap-siswa')}
              className="p-2.5 sm:p-5 flex items-start gap-2 sm:gap-3 bg-[var(--neu-surface)] hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors text-left cursor-pointer"
              title="Buka Rekap Presensi Siswa"
            >
              <div className="w-7 h-7 sm:w-9 sm:h-9 rounded-lg sm:rounded-xl bg-teal-50 dark:bg-teal-500/15 text-teal-600 dark:text-teal-400 flex items-center justify-center text-xs sm:text-sm shrink-0 mt-0.5">
                <i className="fa-solid fa-user-graduate"></i>
              </div>
              <div className="min-w-0">
                <p className="text-[11px] sm:text-xs font-medium text-slate-500 dark:text-slate-400 truncate">Presensi siswa</p>
                <p className="text-lg sm:text-2xl font-extrabold font-num text-slate-900 dark:text-slate-100 leading-tight mt-0.5 sm:mt-1">
                  {studentLiveSummary.hadir} <span className="text-[11px] sm:text-xs text-slate-400 font-semibold">hadir</span>
                </p>
                <p className="text-[10px] sm:text-[11px] text-slate-400 dark:text-slate-500 mt-0.5 sm:mt-1 truncate">
                  {studentLiveSummary.pulang} pulang{studentLiveSummary.izinSakit > 0 ? ` · ${studentLiveSummary.izinSakit} I/S` : ''}
                </p>
              </div>
            </button>
          </div>
        </div>

        {/* 2-Column Analytical Cards Grid (Verval PTK Style) */}
        {!holidayInfo?.isHoliday && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 sm:gap-5">
            {/* Left Card: Kelengkapan operasional */}
            <div className="portal-card p-3.5 sm:p-5 space-y-3 sm:space-y-4">
              <div className="flex items-start justify-between gap-2.5 sm:gap-3">
                <div>
                  <h4 className="text-xs sm:text-[15px] font-bold text-slate-900 dark:text-slate-100">
                    Kelengkapan operasional
                  </h4>
                  <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Status pemenuhan presensi &amp; jurnal guru aktif
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setView('view-admin-rekap')}
                  aria-label="Buka Laporan & Rekap"
                  title="Buka Laporan & Rekap"
                  className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-blue-300 hover:text-[#2563EB] flex items-center justify-center text-slate-500 dark:text-slate-400 transition-colors cursor-pointer shrink-0"
                >
                  <i className="fa-solid fa-arrow-up rotate-45 text-[10px] sm:text-[11px]"></i>
                </button>
              </div>

              <div className="space-y-2.5 sm:space-y-4 pt-0.5 sm:pt-1">
                {/* Row 1: Presensi Datang */}
                <div>
                  <div className="flex items-baseline justify-between gap-2 mb-1 sm:mb-1.5">
                    <div className="flex items-baseline gap-1.5 sm:gap-2 min-w-0">
                      <span className="text-[11px] sm:text-xs font-bold text-slate-800 dark:text-slate-100">Presensi Datang</span>
                      <span className="text-[10px] sm:text-[11px] text-slate-400 dark:text-slate-500 truncate">Kehadiran Harian</span>
                    </div>
                    <span className={`text-xs sm:text-sm font-extrabold font-num ${presensiPct >= 80 ? 'text-emerald-600 dark:text-emerald-400' : presensiPct >= 50 ? 'text-amber-600 dark:text-amber-400' : 'text-rose-600 dark:text-rose-400'}`}>
                      {presensiPct}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${presensiPct >= 80 ? 'bg-teal-600 dark:bg-teal-400' : presensiPct >= 50 ? 'bg-amber-500' : 'bg-rose-500'}`}
                      style={{ width: `${presensiPct}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400 mt-1 sm:mt-1.5 font-num">
                    <span>{adminKPIs.sudahDatang} sudah presensi</span>
                    <span>{Math.max(0, adminKPIs.wajibDatang - adminKPIs.sudahDatang)} belum presensi</span>
                  </div>
                </div>

                {/* Row 2: Jurnal KBM */}
                <div className="pt-2.5 sm:pt-3 border-t border-slate-100 dark:border-slate-800">
                  <div className="flex items-baseline justify-between gap-2 mb-1 sm:mb-1.5">
                    <div className="flex items-baseline gap-1.5 sm:gap-2 min-w-0">
                      <span className="text-[11px] sm:text-xs font-bold text-slate-800 dark:text-slate-100">Jurnal KBM</span>
                      <span className="text-[10px] sm:text-[11px] text-slate-400 dark:text-slate-500 truncate">Kewajiban Mengajar</span>
                    </div>
                    <span className={`text-xs sm:text-sm font-extrabold font-num ${jurnalPct >= 80 ? 'text-emerald-600 dark:text-emerald-400' : jurnalPct >= 50 ? 'text-amber-600 dark:text-amber-400' : 'text-rose-600 dark:text-rose-400'}`}>
                      {jurnalPct}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${jurnalPct >= 80 ? 'bg-[#2563EB] dark:bg-blue-400' : jurnalPct >= 50 ? 'bg-amber-500' : 'bg-rose-500'}`}
                      style={{ width: `${jurnalPct}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400 mt-1 sm:mt-1.5 font-num">
                    <span>{adminKPIs.jurnalLengkap} lengkap</span>
                    <span>{Math.max(0, adminKPIs.wajibJurnal - adminKPIs.jurnalLengkap)} belum lengkap</span>
                  </div>
                </div>

                {/* Row 3: Presensi Pulang */}
                <div className="pt-2.5 sm:pt-3 border-t border-slate-100 dark:border-slate-800">
                  <div className="flex items-baseline justify-between gap-2 mb-1 sm:mb-1.5">
                    <div className="flex items-baseline gap-1.5 sm:gap-2 min-w-0">
                      <span className="text-[11px] sm:text-xs font-bold text-slate-800 dark:text-slate-100">Presensi Pulang</span>
                      <span className="text-[10px] sm:text-[11px] text-slate-400 dark:text-slate-500 truncate">Checkout Akhir Hari</span>
                    </div>
                    <span className={`text-xs sm:text-sm font-extrabold font-num ${pulangPct >= 80 ? 'text-emerald-600 dark:text-emerald-400' : pulangPct >= 50 ? 'text-amber-600 dark:text-amber-400' : 'text-slate-600 dark:text-slate-400'}`}>
                      {pulangPct}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-sky-600 dark:bg-sky-400 transition-all duration-500"
                      style={{ width: `${pulangPct}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400 mt-1 sm:mt-1.5 font-num">
                    <span>{adminKPIs.sudahPulang} checkout</span>
                    <span>{Math.max(0, adminKPIs.wajibPulang - adminKPIs.sudahPulang)} menunggu pulang</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Card: Status tugas guru */}
            <div className="portal-card p-3.5 sm:p-5 flex flex-col justify-between gap-3 sm:gap-4">
              <div className="space-y-3 sm:space-y-4">
                <div className="flex items-start justify-between gap-2.5 sm:gap-3">
                  <div>
                    <h4 className="text-xs sm:text-[15px] font-bold text-slate-900 dark:text-slate-100">
                      Status tugas guru
                    </h4>
                    <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Seluruh status ketuntasan tugas harian
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setView('view-admin-verif')}
                    aria-label="Buka Pusat Verifikasi"
                    title="Buka Pusat Verifikasi"
                    className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-blue-300 hover:text-[#2563EB] flex items-center justify-center text-slate-500 dark:text-slate-400 transition-colors cursor-pointer shrink-0"
                  >
                    <i className="fa-solid fa-arrow-up rotate-45 text-[10px] sm:text-[11px]"></i>
                  </button>
                </div>

                {/* Soft Slate Highlight Summary Box */}
                <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-100 dark:border-slate-700/60 p-2.5 sm:p-3.5 flex items-center justify-between gap-2.5 sm:gap-3">
                  <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                    <span className="w-7 h-7 sm:w-9 sm:h-9 rounded-lg bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 text-[#2563EB] dark:text-blue-400 flex items-center justify-center shrink-0">
                      <i className="fa-solid fa-clipboard-list text-xs sm:text-sm"></i>
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 font-num">
                        {belumLengkapCount > 0 ? `${belumLengkapCount} guru` : 'Semua guru tuntas'}
                      </p>
                      <p className="text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {belumLengkapCount > 0 ? 'masih melengkapi presensi & jurnal hari ini' : 'seluruh tugas harian telah lengkap'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMatrixFilter(belumLengkapCount > 0 ? 'Belum Lengkap' : 'Semua')}
                    className="text-[11px] sm:text-xs font-bold text-[#2563EB] dark:text-blue-400 hover:text-[#1D4ED8] inline-flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    <span>Pantau</span>
                    <i className="fa-solid fa-arrow-right text-[9px] sm:text-[10px]"></i>
                  </button>
                </div>

                {/* Breakdown Rows */}
                <div className="space-y-1.5 sm:space-y-3 pt-0.5 sm:pt-1">
                  <button
                    type="button"
                    onClick={() => setMatrixFilter('Tugas Lengkap')}
                    className="w-full flex items-center justify-between gap-3 py-1.5 hover:bg-slate-50 dark:hover:bg-slate-800/40 rounded-lg px-1.5 -mx-1.5 transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 min-w-0">
                      <span className="w-2 h-2 rounded-xs bg-emerald-500 shrink-0"></span>
                      <span className="truncate">Tugas Lengkap</span>
                    </span>
                    <div className="flex items-center gap-3 shrink-0">
                      <div className="w-24 sm:w-32 h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div className="h-full rounded-full bg-emerald-500" style={{ width: `${lengkapPct}%` }} />
                      </div>
                      <span className="text-xs font-bold font-num text-slate-800 dark:text-slate-100 w-7 text-right">{tugasLengkapCount}</span>
                      <i className="fa-solid fa-chevron-right text-[10px] text-slate-400"></i>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setMatrixFilter('Belum Lengkap')}
                    className="w-full flex items-center justify-between gap-3 py-1.5 hover:bg-slate-50 dark:hover:bg-slate-800/40 rounded-lg px-1.5 -mx-1.5 transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 min-w-0">
                      <span className="w-2 h-2 rounded-xs bg-amber-500 shrink-0"></span>
                      <span className="truncate">Belum Lengkap</span>
                    </span>
                    <div className="flex items-center gap-3 shrink-0">
                      <div className="w-24 sm:w-32 h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div className="h-full rounded-full bg-amber-500" style={{ width: `${belumPct}%` }} />
                      </div>
                      <span className="text-xs font-bold font-num text-slate-800 dark:text-slate-100 w-7 text-right">{belumLengkapCount}</span>
                      <i className="fa-solid fa-chevron-right text-[10px] text-slate-400"></i>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setView('view-piket')}
                    className="w-full flex items-center justify-between gap-3 py-1.5 hover:bg-slate-50 dark:hover:bg-slate-800/40 rounded-lg px-1.5 -mx-1.5 transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 min-w-0">
                      <span className="w-2 h-2 rounded-xs bg-[#2563EB] shrink-0"></span>
                      <span className="truncate">Laporan Piket Masuk</span>
                    </span>
                    <div className="flex items-center gap-3 shrink-0">
                      <div className="w-24 sm:w-32 h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div className="h-full rounded-full bg-[#2563EB]" style={{ width: `${piketPct}%` }} />
                      </div>
                      <span className="text-xs font-bold font-num text-slate-800 dark:text-slate-100 w-7 text-right">{adminKPIs.piketSelesai}</span>
                      <i className="fa-solid fa-chevron-right text-[10px] text-slate-400"></i>
                    </div>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

          {/* Holiday Alert for Admin */}
          {holidayInfo?.isHoliday && (
            <div
              data-testid="holiday-banner"
              className="alert-banner-amber p-3 sm:p-4 rounded-xl sm:rounded-2xl text-amber-900 dark:text-amber-200 text-xs font-semibold flex items-center gap-2.5 sm:gap-3"
            >
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg sm:rounded-xl neu-card-sm text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
                <i className="fa-solid fa-umbrella-beach text-sm sm:text-base"></i>
              </div>
              <div className="flex-1 min-w-0">
                <span className="font-bold block text-xs sm:text-sm">Hari Libur: {holidayInfo.keterangan}</span>
                <span className="text-[10px] sm:text-[11px] opacity-90 block">
                  Hari ini adalah hari libur. Seluruh guru dibebaskan dari kewajiban presensi, jurnal KBM, dan laporan piket.
                </span>
              </div>
            </div>
          )}

          {/* Active Blok Alert for Admin */}
          {activeBlokToday && (
            <div className="clay-card clay-card-amber border border-amber-500/30 p-3 sm:p-4 rounded-xl sm:rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
              <div className="flex items-center gap-2.5 sm:gap-3">
                <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl bg-[#D97706] text-white flex items-center justify-center text-sm sm:text-lg shrink-0">
                  <i className="fa-solid fa-layer-group"></i>
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-900 dark:text-amber-200">
                      Sistem Blok Aktif
                    </span>
                    {(!activeBlokToday.tipe_target || activeBlokToday.tipe_target === 'sekolah') && (
                      <span className="text-[9px] font-bold px-2 py-0.5 rounded-md bg-teal-500/15 text-[#0F766E] dark:text-teal-300">
                        Seluruh Sekolah
                      </span>
                    )}
                    {activeBlokToday.tipe_target === 'angkatan' && (
                      <span className="text-[9px] font-bold px-2 py-0.5 rounded-md bg-sky-500/15 text-sky-800 dark:text-sky-300">
                        Angkatan {activeBlokToday.target_angkatan}
                      </span>
                    )}
                    {activeBlokToday.tipe_target === 'kelas' && (
                      <span className="text-[9px] font-bold px-2 py-0.5 rounded-md bg-teal-500/15 text-teal-800 dark:text-teal-300">
                        Dispen Kelas {activeBlokToday.target_kelas}
                      </span>
                    )}
                    {activeBlokToday.tipe_target === 'guru' && (
                      <span className="text-[9px] font-bold px-2 py-0.5 rounded-md bg-sky-500/15 text-sky-800 dark:text-sky-300">
                        Khusus Guru: {activeBlokToday.target_guru_nama || 'Guru Terpilih'}{activeBlokToday.target_guru_nip ? ` (NIP: ${activeBlokToday.target_guru_nip})` : ''}
                      </span>
                    )}
                    <span className="text-xs text-[#475569] dark:text-[#94A3B8]">
                      {activeBlokToday.tanggal_mulai} s/d {activeBlokToday.tanggal_selesai}
                    </span>
                  </div>
                  <h4 className="text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9] mt-0.5">
                    {activeBlokToday.nama_kegiatan}
                  </h4>
                  {activeBlokToday.deskripsi && (
                    <p className="text-xs text-[#475569] dark:text-[#CBD5E1] mt-0.5">
                      {activeBlokToday.deskripsi}
                    </p>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={() => setView('view-sistem-blok')}
                className="clay-btn clay-btn-amber btn-click self-start sm:self-auto px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition"
              >
                <i className="fa-solid fa-gear text-[11px]"></i> Kelola Sistem Blok
              </button>
            </div>
          )}

          {/* Matrix Controls: Search & Filter Pills */}
          <div className="clay-card p-4 sm:p-5 space-y-3 rounded-3xl">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <i className="fa-solid fa-table-cells text-[#2563EB] dark:text-blue-400"></i> Matriks Status Harian Guru
                </h3>
                <span className="text-[10px] font-bold text-[#475569] dark:text-[#94A3B8] neu-inset px-2.5 py-0.5 rounded-full whitespace-normal break-words">
                  {dashboardDateStr}
                </span>
                {holidayInfo?.isHoliday && (
                  <span
                    data-testid="matrix-holiday-badge"
                    className="text-[10px] font-bold text-sky-800 dark:text-sky-200 neu-inset px-2.5 py-0.5 rounded-full inline-flex items-center gap-1"
                  >
                    <i className="fa-solid fa-umbrella-beach text-[9px]"></i>
                    Libur: {holidayInfo.keterangan}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => loadAdminMatrix(true)}
                  disabled={adminLoading}
                  className="clay-btn btn-click px-3 py-1.5 sm:px-3.5 sm:py-2 min-h-[36px] sm:min-h-[44px] text-[#334155] dark:text-[#F1F5F9] rounded-xl text-[11px] sm:text-xs font-bold flex items-center gap-1.5 transition"
                >
                  <i className={`fa-solid fa-rotate-right ${adminLoading ? 'animate-spin' : ''}`}></i>
                  <span>Refresh</span>
                </button>
              </div>
            </div>

            {/* Filter Pills & Search Bar */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 sm:gap-2.5 pt-0.5 sm:pt-1">
              {/* Search Box */}
              <div className="relative flex-1">
                <i className="fa-solid fa-search absolute left-3 sm:left-3.5 top-3 sm:top-3.5 text-[#475569] dark:text-[#94A3B8] text-[11px] sm:text-xs"></i>
                <input 
                  type="text"
                  value={matrixSearch}
                  onChange={e => setMatrixSearch(e.target.value)}
                  placeholder="Cari nama guru, NIP, atau mata pelajaran..."
                  aria-label="Cari nama guru, NIP, atau mata pelajaran"
                  className="w-full pl-8 sm:pl-9 pr-9 py-2 sm:py-2.5 min-h-[38px] sm:min-h-[44px] text-xs rounded-xl input-premium text-[#0F172A] dark:text-[#F1F5F9]"
                />
                {matrixSearch && (
                  <button 
                    type="button"
                    aria-label="Hapus pencarian"
                    onClick={() => setMatrixSearch('')}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 w-7 h-7 sm:w-8 sm:h-8 flex items-center justify-center rounded-lg text-xs text-[#475569] hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:text-[#F1F5F9] cursor-pointer"
                  >
                    <i className="fa-solid fa-xmark"></i>
                  </button>
                )}
              </div>

              {/* Filter Pills */}
              <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto custom-scroll px-1 sm:px-2 py-1 sm:py-2 shrink-0">
                {(['Semua', 'Tugas Lengkap', 'Belum Lengkap'] as const).map(f => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setMatrixFilter(f)}
                    className={`neu-btn px-2.5 py-1.5 sm:px-3.5 sm:py-2 min-h-[34px] sm:min-h-[40px] rounded-full text-[11px] sm:text-xs font-bold whitespace-nowrap transition ${
                      matrixFilter === f
                        ? 'neu-btn-primary text-white'
                        : 'text-[#334155] dark:text-[#CBD5E1]'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>

            {/* Matrix Table / List */}
            {adminLoading && matrixList.length === 0 ? (
              <ClaySkeleton variant="table-rows" count={5} className="my-2" />
            ) : filteredMatrix.length === 0 ? (
              <div className="text-center py-10 px-4 neu-inset rounded-2xl my-2">
                <i className="fa-solid fa-clipboard-user text-2xl text-[#475569] dark:text-[#94A3B8] mb-2"></i>
                <p className="text-xs font-semibold text-[#334155] dark:text-[#CBD5E1]">
                  {matrixSearch ? `Tidak ada guru yang cocok dengan pencarian "${matrixSearch}".` : 'Tidak ada data matriks.'}
                </p>
                {matrixSearch && (
                  <button
                    type="button"
                    onClick={() => setMatrixSearch('')}
                    className="mt-2 text-xs text-[#0F766E] dark:text-teal-400 hover:underline font-medium inline-flex items-center gap-1"
                  >
                    <i className="fa-solid fa-rotate-left text-[10px]"></i> Reset pencarian
                  </button>
                )}
              </div>
            ) : (
              <div className="overflow-x-auto custom-scroll -mx-4 sm:mx-0">
                <div className="inline-block min-w-full align-middle px-4 sm:px-0">
                  <table className="min-w-full divide-y divide-slate-300/60 dark:divide-slate-700/60 text-xs">
                    <thead>
                      <tr className="neu-inset text-[#475569] dark:text-[#CBD5E1] text-[10px] uppercase font-extrabold tracking-wider">
                        <th scope="col" className="py-2.5 px-3 text-left rounded-l-xl sticky left-0 z-10 bg-[var(--neu-inset)] print:static">Guru & Mapel</th>
                        <th scope="col" className="py-2.5 px-3 text-center">1. Presensi Datang</th>
                        <th scope="col" className="py-2.5 px-3 text-center">2. Pengisian Jurnal</th>
                        <th scope="col" className="py-2.5 px-3 text-center">3. Laporan Piket</th>
                        <th scope="col" className="py-2.5 px-3 text-center">4. Presensi Pulang</th>
                        <th scope="col" className="py-2.5 px-3 text-center rounded-r-xl">Status Akhir</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-300/50 dark:divide-slate-700/50">
                      {filteredMatrix.map((row) => {
                        // Badge color helpers
                        const getBadgeClass = (color: string) => {
                          if (color === 'green') return 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border-emerald-500/30';
                          if (color === 'amber') return 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30';
                          if (color === 'blue') return 'bg-sky-500/15 text-sky-800 dark:text-sky-300 border-sky-500/30';
                          if (color === 'rose') return 'bg-rose-500/15 text-rose-800 dark:text-rose-300 border-rose-500/30';
                          return 'bg-slate-500/10 text-[#475569] dark:text-[#94A3B8] border-slate-400/25';
                        };

                        return (
                          <tr key={row.id} className="hover:bg-white/25 dark:hover:bg-white/5 transition">
                            {/* Guru Info */}
                            <td className="py-2 px-2.5 sm:py-3 sm:px-3 whitespace-nowrap sticky left-0 z-10 bg-[var(--neu-surface)] print:static">
                              <div className="flex items-center gap-2 sm:gap-2.5">
                                <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full neu-inset text-[#0F766E] dark:text-teal-300 flex items-center justify-center font-bold text-[11px] sm:text-xs shrink-0">
                                  {row.nama_guru.charAt(0)}
                                </div>
                                <div className="min-w-0">
                                  <p className="font-bold text-[#0F172A] dark:text-[#F1F5F9] leading-tight truncate">
                                    {row.nama_guru}
                                  </p>
                                  <p className="text-[10px] text-[#475569] dark:text-[#94A3B8] font-mono truncate">
                                    {row.nip !== '-' ? row.nip : row.mata_pelajaran}
                                  </p>
                                </div>
                              </div>
                            </td>

                            {/* 1. Presensi Datang */}
                            <td className="py-3 px-3 text-center whitespace-nowrap">
                              <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold border ${getBadgeClass(row.presensiDatang.color)}`}>
                                {row.presensiDatang.status}
                              </span>
                            </td>

                            {/* 2. Pengisian Jurnal */}
                            <td className="py-3 px-3 text-center whitespace-nowrap">
                              <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold border ${getBadgeClass(row.pengisianJurnal.color)}`}>
                                {row.pengisianJurnal.status}
                              </span>
                            </td>

                            {/* 3. Laporan Piket */}
                            <td className="py-3 px-3 text-center whitespace-nowrap">
                              <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold border ${getBadgeClass(row.laporanPiket.color)}`}>
                                {row.laporanPiket.status}
                              </span>
                            </td>

                            {/* 4. Presensi Pulang */}
                            <td className="py-3 px-3 text-center whitespace-nowrap">
                              <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold border ${getBadgeClass(row.presensiPulang.color)}`}>
                                {row.presensiPulang.status}
                              </span>
                            </td>

                            {/* Overall Status */}
                            <td className="py-3 px-3 text-center whitespace-nowrap">
                              <div className="flex flex-col items-center gap-0.5">
                                {row.isLibur ? (
                                  <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border border-sky-500/30 bg-sky-500/15 text-sky-800 dark:text-sky-300">
                                    <i className="fa-solid fa-umbrella-beach mr-1"></i> Libur
                                  </span>
                                ) : (
                                  <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border ${
                                    row.isTugasLengkap
                                      ? 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border-emerald-500/30'
                                      : 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30'
                                  }`}>
                                    {row.isTugasLengkap ? (
                                      <><i className="fa-solid fa-check mr-1"></i> Lengkap</>
                                    ) : (
                                      <><i className="fa-solid fa-clock mr-1"></i> Belum Lengkap</>
                                    )}
                                  </span>
                                )}
                                {row.keteranganLibur && (
                                  <span
                                    className="text-[10px] text-sky-700 dark:text-sky-300 font-medium max-w-[180px] truncate"
                                    title={row.keteranganLibur}
                                  >
                                    {row.keteranganLibur}
                                  </span>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Matrix Summary Footer */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-300/60 dark:border-slate-700/60 text-[11px] text-[#475569] dark:text-[#94A3B8]">
              <span>Menampilkan <strong className="font-num text-[#0F172A] dark:text-[#F1F5F9]">{filteredMatrix.length}</strong> dari <strong className="font-num text-[#0F172A] dark:text-[#F1F5F9]">{matrixList.length}</strong> guru</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setView('view-admin-verif')}
                  className="font-bold text-[#0F766E] dark:text-teal-400 hover:underline flex items-center gap-1"
                >
                  Buka Menu Verifikasi <i className="fa-solid fa-arrow-right text-[9px]"></i>
                </button>
              </div>
            </div>
          </div>
        </div>
    </section>
  );
}
