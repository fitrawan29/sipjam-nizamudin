'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { 
  getWitaTimeStr, 
  getWitaDayName, 
  getWitaDateStr, 
  extractWitaDateStr,
  formatPresensiTime,
  parseTimeToMinutes,
  getWitaGreeting
} from '@/lib/wita';
import { supabase } from '@/lib/supabaseClient';
import {
  getCachedDataGuru,
  getCachedJadwalPiket,
  getCachedKalenderToday,
  getCachedPengaturan,
  getCachedPenugasanPiket,
} from '@/lib/schoolDataCache';
import { renderUserAvatar } from '@/lib/avatars';
import { AppUser } from '@/types/user';
import { fetchUserRejectedItemsWithin7Days, RejectedRepairItem, getVerifStatusBadgeMeta, isTeacherRecordMatch, getActiveSistemBloks, resolveEffectiveJamPresensi } from '@/lib/workflow';
import { fetchPersonalAttendanceStats } from '@/lib/personalAttendanceStats';
import { resolveCalendarDayStatus, resolveEffectiveSemesterStatus } from '@/lib/kalenderHoliday';
import { resolveDashboardDayTheme } from '@/lib/dashboardDayTheme';
import { DashboardDayBackdrop, DashboardDayBadge, DashboardDayCharacterScene, DashboardDayIcon } from './DashboardDayAtmosphere';

function getValidMonthBounds(selectedMonth: string): { monthStart: string; monthEnd: string } {
  const [yStr, mStr] = selectedMonth.split('-');
  const year = parseInt(yStr, 10);
  const month = parseInt(mStr, 10);
  if (!year || !month || month < 1 || month > 12) {
    return { monthStart: `${selectedMonth}-01`, monthEnd: `${selectedMonth}-28` };
  }
  const lastDay = new Date(year, month, 0).getDate();
  return {
    monthStart: `${selectedMonth}-01`,
    monthEnd: `${selectedMonth}-${String(lastDay).padStart(2, '0')}`,
  };
}

export interface HomeViewTUProps {
  user: AppUser;
  setView: (view: string) => void;
  menuItems?: any[];
  onOpenAccountSettings?: () => void;
  schoolName?: string;
}

export interface TUDailyState {
  tanggal: string;
  isLibur: boolean;
  keteranganLibur: string | null;
  presensiDatang: any | null;
  presensiPulang: any | null;
  presensiDatangDitolak: any | null;
  presensiPulangDitolak: any | null;
  jurnalKegiatan: any | null;
  jurnalDitolak: any[];
  isPiket?: boolean;
  laporanPiket?: any | null;
  laporanPiketDitolak?: any | null;
  isIzinSakit: boolean;
  isDinasLuar: boolean;
  isAlpa: boolean;
  canPresensiPulang: boolean;
  hariSekolah?: 5 | 6;
  isOutsideEffectiveSemester?: boolean;
  activeKegiatanName?: string | null;
  kalenderKegiatan?: { tipe: string; keterangan: string } | null;
}

export default function HomeViewTU({
  user,
  setView,
  menuItems: _menuItems = [],
  onOpenAccountSettings,
  schoolName: propSchoolName,
}: HomeViewTUProps) {
  const [timeStr, setTimeStr] = useState<string>(() => getWitaTimeStr());
  const hariIni = getWitaDayName();
  const dateParts = getWitaDateStr().split('-'); // [YYYY, MM, DD]
  const dashboardDateStr = `${hariIni}, ${dateParts[2]}-${dateParts[1]}-${dateParts[0]}`;

  // Live WITA clock ticking
  useEffect(() => {
    const timer = setInterval(() => {
      setTimeStr(getWitaTimeStr());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // School name resolution with local storage and database fallback
  const [schoolName, setSchoolName] = useState<string>(() => {
    if (propSchoolName) return propSchoolName;
    if (typeof window !== 'undefined') {
      try {
        const syncRaw = localStorage.getItem('sipjam_config_sync');
        if (syncRaw) {
          const parsed = JSON.parse(syncRaw);
          if (parsed?.config?.kop_sekolah) return parsed.config.kop_sekolah;
          if (parsed?.config?.NAMA_SEKOLAH) return parsed.config.NAMA_SEKOLAH;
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

  useEffect(() => {
    const fetchSchoolName = async () => {
      const sId = user?.sekolah_id || 'a0000000-0000-0000-0000-000000000001';
      try {
        const data = await getCachedPengaturan(sId);
        if (data && data.length > 0) {
          const kop =
            data.find((r: any) => String(r?.key || '').toLowerCase() === 'kop_sekolah')?.value ||
            data.find((r: any) => String(r?.key || '').toLowerCase() === 'nama_sekolah')?.value;
          if (kop?.trim()) {
            setSchoolName(kop.trim());
            return;
          }
        }
        const { data: sData } = await supabase
          .from('sekolah')
          .select('nama')
          .eq('id', sId)
          .maybeSingle();
        if (sData?.nama?.trim()) {
          setSchoolName(sData.nama.trim());
        }
      } catch (_) {}
    };
    fetchSchoolName();
  }, [user?.sekolah_id]);

  // Operational State & Stats
  const [dailyState, setDailyState] = useState<TUDailyState | null>(null);
  const [loadingState, setLoadingState] = useState(false);
  const [rejected7Days, setRejected7Days] = useState<RejectedRepairItem[]>([]);
  const [attendanceStats, setAttendanceStats] = useState({
    hadir: 0,
    dinasLuar: 0,
    izin: 0,
    sakit: 0,
    alpa: 0,
  });
  const [selectedMonth, setSelectedMonth] = useState(() => getWitaDateStr().substring(0, 7));
  const [totalWajib, setTotalWajib] = useState<number>(0);
  const [monthlyJurnalCount, setMonthlyJurnalCount] = useState<number>(0);
  const hasLoadedOnceRef = useRef(false);
  const [akumulasiTelat, setAkumulasiTelat] = useState({ detik: 0, alpa: 0 });
  const [telatConfig, setTelatConfig] = useState({ aktif: true, batasJam: 4, penaltiHari: 1 });
  const [configSyncTick, setConfigSyncTick] = useState(0);
  const [jamPresensi, setJamPresensi] = useState({
    pulangMulai: '11:00',
    pulangJumat: '11:00',
    pulangAkhir: '22:00',
    effectivePulangMulai: '11:00',
  });

  // Multi-format WITA month matcher
  const matchWitaMonth = (ts: string | null | undefined, targetMonth: string): boolean => {
    if (!ts) return false;
    if (ts.startsWith(targetMonth)) return true;
    const slashMatch = ts.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
    if (slashMatch) {
      const month = String(slashMatch[1]).padStart(2, '0');
      const year = slashMatch[3];
      return `${year}-${month}` === targetMonth;
    }
    try {
      const d = new Date(ts);
      if (!isNaN(d.getTime())) {
        return getWitaDateStr(d).startsWith(targetMonth);
      }
    } catch (_) {}
    return false;
  };

  // Main daily workflow & attendance stats fetcher
  const loadTuData = useCallback(async () => {
    if (!user?.nama) return;
    const cleanName = (user.nama || '').split(',')[0].trim();
    const todayStr = getWitaDateStr();
    if (!hasLoadedOnceRef.current) {
      setLoadingState(true);
    }

    try {
      // 1. Check Holiday from kalender_pendidikan & weekend rules
      let isLibur = false;
      let keteranganLibur: string | null = null;

      if (hariIni === 'Minggu') {
        isLibur = true;
        keteranganLibur = 'Hari Minggu (Libur Akhir Pekan)';
      }

      // Check school 5-day setting & holiday calendar (shared cache)
      const cfgRows = await getCachedPengaturan(user?.sekolah_id);

      let hariSekolah = 6;
      let isOutsideEffectiveSemester = false;
      let activeKegiatanName: string | null = null;
      let kalenderKegiatan: { tipe: string; keterangan: string } | null = null;
      let aktifTelat = true;
      let batasJamTelat = 4;
      let penaltiHariTelat = 1;

      if (cfgRows && cfgRows.length > 0) {
        const hs = cfgRows.find((r: any) => r.key === 'hari_sekolah')?.value;
        if (hs) hariSekolah = parseInt(hs, 10) || 6;

        const wm = (cfgRows.find((r: any) => (r.key || '').toLowerCase() === 'waktu_efektif_mulai')?.value || '').trim();
        const wa = (cfgRows.find((r: any) => (r.key || '').toLowerCase() === 'waktu_efektif_akhir')?.value || '').trim();
        if ((wm && todayStr < wm) || (wa && todayStr > wa)) {
          isOutsideEffectiveSemester = true;
        }

        const akt = cfgRows.find((r: any) => r.key === 'akumulasi_telat_aktif')?.value;
        if (akt !== undefined && akt !== null && akt !== '') {
          aktifTelat = String(akt) !== 'false';
        }
        const bj = cfgRows.find((r: any) => r.key === 'batas_jam_penalti_telat')?.value;
        if (Number(bj) > 0) batasJamTelat = Number(bj);

        const ph = cfgRows.find((r: any) => r.key === 'jumlah_hari_penalti_telat')?.value;
        if (Number(ph) > 0) penaltiHariTelat = Math.floor(Number(ph));

        let jdm = '06:45';
        let jdb = '07:15';
        let jda = '08:00';
        let jpm = '11:00';
        let jpj = '11:00';
        let jpa = '22:00';
        const jdmRow = cfgRows.find((r: any) => r.key === 'jam_datang_mulai')?.value;
        if (jdmRow) jdm = jdmRow;
        const jdbRow = cfgRows.find((r: any) => r.key === 'jam_datang_batas')?.value;
        if (jdbRow) jdb = jdbRow;
        const jdaRow = cfgRows.find((r: any) => r.key === 'jam_datang_akhir')?.value;
        if (jdaRow) jda = jdaRow;
        const jpmRow = cfgRows.find((r: any) => r.key === 'jam_pulang_mulai')?.value;
        if (jpmRow) jpm = jpmRow;
        const jpjRow = cfgRows.find((r: any) => r.key === 'jam_pulang_jumat')?.value;
        if (jpjRow) jpj = jpjRow;
        const jpaRow = cfgRows.find((r: any) => r.key === 'jam_pulang_akhir')?.value;
        if (jpaRow) jpa = jpaRow;
        const isJumat = getWitaDayName() === 'Jumat';
        const eff = isJumat ? (jpj || jpm) : jpm;

        const activeBloks = await getActiveSistemBloks(todayStr, user?.sekolah_id);
        if (activeBloks && activeBloks.length > 0 && activeBloks[0]?.nama_kegiatan) {
          activeKegiatanName = activeBloks[0].nama_kegiatan;
        }
        const { jamPresensi: resolvedJam } = resolveEffectiveJamPresensi(
          {
            datangMulai: jdm,
            datangBatas: jdb,
            datangAkhir: jda,
            pulangMulai: jpm,
            pulangJumat: jpj,
            pulangAkhir: jpa,
            effectivePulangMulai: eff,
          },
          activeBloks,
          { id: user.id, user_id: user.id, nama: user.nama, username: user.username },
          [],
          isJumat
        );
        setJamPresensi({
          pulangMulai: resolvedJam.pulangMulai,
          pulangJumat: resolvedJam.pulangJumat,
          pulangAkhir: resolvedJam.pulangAkhir,
          effectivePulangMulai: resolvedJam.effectivePulangMulai,
        });
      }

      setTelatConfig({ aktif: aktifTelat, batasJam: batasJamTelat, penaltiHari: penaltiHariTelat });

      if (hariSekolah === 5 && hariIni === 'Sabtu') {
        isLibur = true;
        keteranganLibur = 'Hari Sabtu (Libur 5 Hari Kerja)';
      }

      let isExplicitMasukFromCal = false;
      if (!isLibur) {
        const cal = await getCachedKalenderToday(todayStr, user?.sekolah_id);
        if (cal && cal.length > 0) {
          const calStatus = resolveCalendarDayStatus(cal, todayStr, user?.sekolah_id);
          isExplicitMasukFromCal = Boolean(calStatus.isExplicitMasuk);
          if (calStatus.isHoliday) {
            isLibur = true;
            keteranganLibur = calStatus.keterangan || 'Hari Libur Kalender Pendidikan';
          } else if (calStatus.kegiatan) {
            kalenderKegiatan = calStatus.kegiatan;
          }
        }
      }

      if (isLibur) {
        activeKegiatanName = null;
        kalenderKegiatan = null;
      } else {
        const hasExplicitActivity = Boolean(kalenderKegiatan || activeKegiatanName || isExplicitMasukFromCal);
        const effSem = resolveEffectiveSemesterStatus(cfgRows, todayStr, hasExplicitActivity);
        if (hasExplicitActivity) {
          isOutsideEffectiveSemester = false;
        } else if (effSem.isOutsideEffectiveSemester || isOutsideEffectiveSemester) {
          isOutsideEffectiveSemester = true;
          isLibur = true;
          keteranganLibur = effSem.keterangan || 'Waktu Efektif Semester Telah Berakhir';
          activeKegiatanName = null;
          kalenderKegiatan = null;
        }
      }

      // 1.5 Resolve data_guru profile & identity filters for TU (shared cache)
      const guruRows = await getCachedDataGuru(user?.sekolah_id);
      const matchedGuru = (guruRows || []).find((g: any) =>
        isTeacherRecordMatch({ nama_guru: user.nama, user_id: user.id, username: user.username }, g, user)
      ) || null;
      const teacherProfile = matchedGuru || {
        id: user.id,
        user_id: user.id,
        nama_guru: user.nama,
        username: user.username,
      };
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

      // 2. Fetch Presensi TU from presensi_guru (recent 30 days / limit 40 + narrow columns)
      const presensiCols = 'id, timestamp, nama_guru, user_id, tipe_absen, jenis_presensi, detail_izin, status_verifikasi, tanggal_mulai, tanggal_selesai, is_auto_checkout, sekolah_id';
      let presensiQuery = supabase
        .from('presensi_guru')
        .select(presensiCols)
        .order('timestamp', { ascending: false })
        .limit(40);

      if (user?.sekolah_id) {
        presensiQuery = presensiQuery.eq('sekolah_id', user.sekolah_id);
      }

      if (identFilters.length > 0) {
        presensiQuery = presensiQuery.or(identFilters.join(','));
      } else if (cleanName) {
        presensiQuery = presensiQuery.ilike('nama_guru', `%${cleanName}%`);
      }

      let { data: presensiList, error: presensiErr } = await presensiQuery;
      if (presensiErr && cleanName) {
        let fbPresensiQ = supabase
          .from('presensi_guru')
          .select('*')
          .order('timestamp', { ascending: false })
          .limit(100)
          .ilike('nama_guru', `%${cleanName}%`);
        if (user?.sekolah_id) fbPresensiQ = fbPresensiQ.eq('sekolah_id', user.sekolah_id);
        const fbRes = await fbPresensiQ;
        presensiList = fbRes.data;
      }
      presensiList = (presensiList || []).filter((p: any) =>
        isTeacherRecordMatch(p, teacherProfile, user)
      );

      // Extract today's records
      const todayPresensi = (presensiList || []).filter((p: any) => {
        const ts = p.timestamp || '';
        if (extractWitaDateStr(ts) === todayStr) return true;
        if (ts.startsWith(todayStr)) return true;
        const slashMatch = ts.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
        if (slashMatch) {
          const m = slashMatch[1].padStart(2, '0');
          const d = slashMatch[2].padStart(2, '0');
          const y = slashMatch[3];
          if (`${y}-${m}-${d}` === todayStr) return true;
        }
        if (ts.includes('T') && ts.substring(0, 10) === todayStr) return true;
        return false;
      });

      const acceptedToday = todayPresensi.filter((p: any) => p.status_verifikasi !== 'Ditolak');
      const rejectedToday = todayPresensi.filter((p: any) => p.status_verifikasi === 'Ditolak');

      const presensiDatang = acceptedToday.find((p: any) => p.tipe_absen === 'Datang') || null;
      const presensiPulang = acceptedToday.find((p: any) => p.tipe_absen === 'Pulang') || null;
      const presensiDatangDitolak = rejectedToday.find((p: any) => p.tipe_absen === 'Datang') || null;
      const presensiPulangDitolak = rejectedToday.find((p: any) => p.tipe_absen === 'Pulang') || null;

      // Multi-day leave check
      const multiDayLeave = (presensiList || []).find((p: any) => {
        if (p.status_verifikasi === 'Ditolak') return false;
        const isLeave = (p.jenis_presensi === 'Izin' || p.jenis_presensi === 'Sakit' || p.detail_izin === 'Sakit' || (Boolean(p.detail_izin) && p.detail_izin.includes('Izin')));
        if (!isLeave) return false;
        if (p.tanggal_mulai && p.tanggal_selesai) {
          return todayStr >= p.tanggal_mulai && todayStr <= p.tanggal_selesai;
        }
        const match = p.detail_izin?.match(/(\d{4}-\d{2}-\d{2})\s*s\/d\s*(\d{4}-\d{2}-\d{2})/);
        if (match) {
          return todayStr >= match[1] && todayStr <= match[2];
        }
        return false;
      });

      const effectivePresensiDatang = presensiDatang || multiDayLeave || null;
      const jp = effectivePresensiDatang?.jenis_presensi || '';
      const isIzinSakit = jp === 'Izin' || jp === 'Sakit' || Boolean(multiDayLeave);
      const isDinasLuar = jp === 'Dinas Luar';
      const isAlpa = jp === 'Alpa' || effectivePresensiDatang?.status_verifikasi === 'Alpa';

      // 3. Fetch Jurnal Kegiatan from jurnal_pembelajaran
      let jurnalQuery = supabase
        .from('jurnal_pembelajaran')
        .select('*')
        .eq('tanggal', todayStr);

      if (user?.sekolah_id) {
        jurnalQuery = jurnalQuery.eq('sekolah_id', user.sekolah_id);
      }

      if (identFilters.length > 0) {
        jurnalQuery = jurnalQuery.or(identFilters.join(','));
      } else if (cleanName) {
        jurnalQuery = jurnalQuery.ilike('nama_guru', `%${cleanName}%`);
      }

      let { data: jurnalTodayList, error: jurnalErr } = await jurnalQuery;
      if (jurnalErr && cleanName) {
        let fbJurnalQ = supabase
          .from('jurnal_pembelajaran')
          .select('*')
          .eq('tanggal', todayStr)
          .ilike('nama_guru', `%${cleanName}%`);
        if (user?.sekolah_id) fbJurnalQ = fbJurnalQ.eq('sekolah_id', user.sekolah_id);
        const fbRes = await fbJurnalQ;
        jurnalTodayList = fbRes.data;
      }
      const matchedTodayJurnal = (jurnalTodayList || []).filter((j: any) =>
        isTeacherRecordMatch(j, teacherProfile, user)
      );

      const acceptedJurnal = matchedTodayJurnal.filter(
        (j: any) => j.status_verifikasi !== 'Ditolak' && j.status_verifikasi !== 'Tidak Masuk Kelas'
      );
      const rejectedJurnal = matchedTodayJurnal.filter((j: any) => j.status_verifikasi === 'Ditolak');

      // TU logs Jurnal Kegiatan (keterangan === 'Jurnal Kegiatan' or mapel === 'Jurnal Kegiatan', or any valid journal by this TU user)
      const jurnalKegiatan = acceptedJurnal.find((j: any) =>
        j.keterangan === 'Jurnal Kegiatan' || j.mapel === 'Jurnal Kegiatan'
      ) || acceptedJurnal[0] || null;

      // 3.5 Check Piket duty today (penugasan_piket and jadwal_piket fallback)
      let isPiket = false;
      let laporanPiket: any = null;
      let laporanPiketDitolak: any = null;

      try {
        const penugasanList = await getCachedPenugasanPiket(hariIni, user?.sekolah_id);

        const cleanStr = (s: string) => (s || '').toLowerCase().replace(/[^a-z0-9]/g, ' ').trim();
        const uClean = cleanStr(cleanName);

        const isTuPiketMatch = (p: any): boolean => {
          if (p.guru_id && user?.id && String(p.guru_id) === String(user.id)) return true;
          if (p.guru_nip && user?.username && String(p.guru_nip).trim() === String(user.username).trim()) return true;
          const pName = cleanStr(p.guru_nama);
          if (!pName || !uClean) return false;
          if (pName === uClean) return true;
          if ((uClean.length >= 3 && pName.includes(uClean)) || (pName.length >= 3 && uClean.includes(pName))) return true;
          const t1 = pName.split(/\s+/).filter(w => w.length > 2);
          const t2 = uClean.split(/\s+/).filter(w => w.length > 2);
          if (t1.length > 0 && t2.length > 0 && t1[0] === t2[0]) return true;
          return false;
        };

        if (penugasanList && penugasanList.length > 0) {
          isPiket = penugasanList.some(isTuPiketMatch);
        }

        // Fallback: jadwal_piket (shared cache)
        if (!isPiket) {
          const jpiket = await getCachedJadwalPiket(hariIni, user?.sekolah_id);
          if (jpiket && jpiket.length > 0) {
            const piketHariIni = jpiket[0];
            if (piketHariIni.daftar_guru) {
              const daftarArr = piketHariIni.daftar_guru.split(',').map((n: string) => n.trim().toLowerCase());
              isPiket = daftarArr.some((n: string) => n === cleanName || cleanName.includes(n) || n.includes(cleanName));
            }
          }
        }

        // If assigned piket, fetch laporan_piket
        if (isPiket) {
          let lpQuery = supabase
            .from('laporan_piket')
            .select('*')
            .eq('tanggal', todayStr);
          if (user?.sekolah_id) lpQuery = lpQuery.eq('sekolah_id', user.sekolah_id);
          if (user?.id) {
            lpQuery = lpQuery.or(`user_id.eq.${user.id},guru_pelapor.ilike."%${cleanName}%"`);
          } else {
            lpQuery = lpQuery.ilike('guru_pelapor', `%${cleanName}%`);
          }
          const { data: lpList } = await lpQuery;
          if (lpList && lpList.length > 0) {
            laporanPiketDitolak = lpList.find((lp: any) => lp.status_verifikasi === 'Ditolak') || null;
            laporanPiket = lpList.find((lp: any) => lp.status_verifikasi !== 'Ditolak') || null;
          }
        }
      } catch (piketErr) {
        console.warn('[HomeViewTU] Error checking piket duty:', piketErr);
      }

      // Determine canPresensiPulang: requires Datang, Jurnal Kegiatan, and (if on duty) Laporan Piket
      const isPiketDone = !isPiket || (Boolean(laporanPiket) && !laporanPiketDitolak);
      const canPresensiPulang = Boolean(effectivePresensiDatang) && !isIzinSakit && !isAlpa && !isLibur && Boolean(jurnalKegiatan) && isPiketDone;

      setDailyState({
        tanggal: todayStr,
        isLibur,
        keteranganLibur,
        presensiDatang: effectivePresensiDatang,
        presensiPulang,
        presensiDatangDitolak,
        presensiPulangDitolak,
        jurnalKegiatan,
        jurnalDitolak: rejectedJurnal,
        isPiket,
        laporanPiket,
        laporanPiketDitolak,
        isIzinSakit,
        isDinasLuar,
        isAlpa,
        canPresensiPulang,
        hariSekolah: hariSekolah === 5 ? 5 : 6,
        isOutsideEffectiveSemester,
        activeKegiatanName,
        kalenderKegiatan,
      });

      // 4. Compute Monthly Attendance Stats & Accumulated Tardiness (via shared engine, no 100-row cutoff, respects midnight auto-alpa & prior elapsed workdays)
      const personalResult = await fetchPersonalAttendanceStats({
        user,
        selectedMonth,
        isTu: true,
      });
      setAttendanceStats(personalResult.stats);
      setTotalWajib(personalResult.totalWajib || 0);
      setTelatConfig(personalResult.telatConfig);
      setAkumulasiTelat(personalResult.akumulasiTelat);

      // 5. Fetch Monthly Jurnal Count for TU using valid calendar month bounds
      const { monthStart, monthEnd } = getValidMonthBounds(selectedMonth);
      let monthlyJurnalQ = supabase
        .from('jurnal_pembelajaran')
        .select('id, nama_guru, user_id, tanggal, status_verifikasi, sekolah_id')
        .gte('tanggal', monthStart)
        .lte('tanggal', monthEnd);

      if (user?.sekolah_id) {
        monthlyJurnalQ = monthlyJurnalQ.eq('sekolah_id', user.sekolah_id);
      }
      if (identFilters.length > 0) {
        monthlyJurnalQ = monthlyJurnalQ.or(identFilters.join(','));
      } else if (cleanName) {
        monthlyJurnalQ = monthlyJurnalQ.ilike('nama_guru', `%${cleanName}%`);
      }

      let { data: monthlyJurnalRows, error: monthlyJurnalErr } = await monthlyJurnalQ;
      if (monthlyJurnalErr || !Array.isArray(monthlyJurnalRows) || monthlyJurnalRows.length === 0) {
        let fbMonthlyQ = supabase
          .from('jurnal_pembelajaran')
          .select('*')
          .gte('tanggal', monthStart)
          .lte('tanggal', monthEnd);
        if (user?.sekolah_id) fbMonthlyQ = fbMonthlyQ.eq('sekolah_id', user.sekolah_id);
        const fbRes = await fbMonthlyQ;
        if (Array.isArray(fbRes.data)) {
          monthlyJurnalRows = fbRes.data;
        }
      }
      const validMonthlyJurnal = (monthlyJurnalRows || []).filter(
        (j: any) =>
          j.status_verifikasi !== 'Ditolak' &&
          j.status_verifikasi !== 'Tidak Masuk Kelas' &&
          isTeacherRecordMatch(j, teacherProfile, user)
      );
      setMonthlyJurnalCount(validMonthlyJurnal.length);

    } catch (err) {
      console.error('Failed to load Tata Usaha dashboard data:', err);
    } finally {
      hasLoadedOnceRef.current = true;
      setLoadingState(false);
    }
      fetchUserRejectedItemsWithin7Days(supabase, user, { isTu: true })
        .then(setRejected7Days)
        .catch(() => {});
  }, [user?.nama, user?.id, user?.sekolah_id, selectedMonth, hariIni]);

  // Initial and reactive sync
  useEffect(() => {
    loadTuData();
  }, [loadTuData, configSyncTick]);

  // Realtime subscription & storage event listeners
  useEffect(() => {
    if (!user?.nama) return;

    let tuRealtimeTimer: NodeJS.Timeout | null = null;
    const scheduleTuRefresh = () => {
      if (tuRealtimeTimer) clearTimeout(tuRealtimeTimer);
      tuRealtimeTimer = setTimeout(() => {
        loadTuData();
      }, 600);
    };

    const tuMyName = (user?.nama || '').split(',')[0].trim().toLowerCase();
    const isTuPayloadMatch = (payload: any): boolean => {
      const rec = payload?.new || payload?.old;
      if (!rec) return true;
      if (user?.id && (rec.user_id === user.id || rec.guru_id === user.id)) return true;
      const recName = String(rec.nama_guru || rec.guru_pelapor || '').split(',')[0].trim().toLowerCase();
      if (!recName) return true;
      return Boolean(tuMyName && (recName === tuMyName || recName.includes(tuMyName) || tuMyName.includes(recName)));
    };

    const rtFilter = user?.sekolah_id ? { filter: `sekolah_id=eq.${user.sekolah_id}` } : {};
    const channelName = `realtime-tu-state-${user?.id || user?.nama || 'anon'}`;
    const channel = supabase
      .channel(channelName)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'presensi_guru', ...rtFilter }, (p: any) => {
        if (isTuPayloadMatch(p)) scheduleTuRefresh();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'jurnal_pembelajaran', ...rtFilter }, (p: any) => {
        if (isTuPayloadMatch(p)) scheduleTuRefresh();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'laporan_piket', ...rtFilter }, (p: any) => {
        if (isTuPayloadMatch(p)) scheduleTuRefresh();
      })
      .subscribe();

    const handleWindowConfigSync = (e?: any) => {
      if (e?.detail?.config?.kop_sekolah) {
        setSchoolName(e.detail.config.kop_sekolah);
      }
      if (e?.detail?.config || e?.detail?.fromRealtime) {
        loadTuData();
      }
    };

    const handleStorageSync = (e: StorageEvent) => {
      if (e.key === 'sipjam_config_sync') {
        loadTuData();
      }
    };

    let lastResumeSync = Date.now();
    const handleResumeOrOnline = (e?: Event) => {
      const now = Date.now();
      const isOnline = e?.type === 'online';
      if (isOnline || (now - lastResumeSync > 120000)) {
        lastResumeSync = now;
        loadTuData();
      }
    };

    const handleVisibility = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        handleResumeOrOnline();
      }
    };

    window.addEventListener('sipjam:config_updated', handleWindowConfigSync);
    window.addEventListener('storage', handleStorageSync);
    window.addEventListener('focus', handleResumeOrOnline);
    window.addEventListener('online', handleResumeOrOnline);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      if (tuRealtimeTimer) clearTimeout(tuRealtimeTimer);
      try {
        (supabase as any).realtime?._remove?.(channel);
        channel.unsubscribe();
      } catch (_) {
        supabase.removeChannel(channel);
      }
      window.removeEventListener('sipjam:config_updated', handleWindowConfigSync);
      window.removeEventListener('storage', handleStorageSync);
      window.removeEventListener('focus', handleResumeOrOnline);
      window.removeEventListener('online', handleResumeOrOnline);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [user?.nama, user?.id, loadTuData]);

  // Build Workflow Steps for Tata Usaha
  const getWorkflowSteps = () => {
    if (!dailyState) return [];
    const steps: { label: string; status: 'done' | 'active' | 'locked' | 'skipped'; detail: string; icon: string; targetView?: string; verifStatus?: string | null }[] = [];

    // Step 1: Presensi Datang
    if (dailyState.isLibur) {
      steps.push({
        label: 'Hari Libur',
        status: 'skipped',
        detail: dailyState.keteranganLibur || 'Libur Resmi',
        icon: 'fa-calendar-xmark'
      });
      return steps;
    }

    if (dailyState.presensiDatangDitolak) {
      steps.push({
        label: 'Presensi Datang',
        status: 'active',
        detail: '⚠️ Ditolak Admin — Silakan isi ulang',
        icon: 'fa-right-to-bracket',
        targetView: 'view-guru-presensi',
        verifStatus: 'Ditolak'
      });
      return steps;
    } else if (dailyState.presensiDatang) {
      const jp = dailyState.presensiDatang.jenis_presensi;
      const ts = dailyState.presensiDatang.timestamp || '';
      const timeOnly = formatPresensiTime(ts) || (ts.includes(' ') ? ts.split(' ')[1]?.substring(0, 5) : '');
      if (jp === 'Alpa' || dailyState.isAlpa) {
        steps.push({
          label: 'Presensi Datang',
          status: 'skipped',
          detail: 'Tercatat Alpa (Tidak Melakukan Presensi)',
          icon: 'fa-user-xmark',
          verifStatus: 'Alpa'
        });
        return steps;
      }
      steps.push({
        label: 'Presensi Datang',
        status: 'done',
        detail: `${jp} · ${timeOnly} WITA`,
        icon: 'fa-right-to-bracket',
        verifStatus: dailyState.presensiDatang.status_verifikasi || 'Menunggu'
      });
    } else {
      steps.push({
        label: 'Presensi Datang',
        status: 'active',
        detail: 'Belum presensi hari ini',
        icon: 'fa-right-to-bracket',
        targetView: 'view-guru-presensi'
      });
      return steps;
    }

    if (dailyState.isIzinSakit) {
      const statusLabel = dailyState.presensiDatang?.detail_izin || dailyState.presensiDatang?.jenis_presensi || 'Izin/Sakit';
      steps.push({
        label: 'Izin/Sakit',
        status: 'skipped',
        detail: `Status: ${statusLabel}`,
        icon: 'fa-bed'
      });
      return steps;
    }

    // Step 2: Laporan Piket (jika ditugaskan piket hari ini)
    if (dailyState.isPiket) {
      if (dailyState.laporanPiketDitolak) {
        steps.push({
          label: 'Laporan Piket',
          status: 'active',
          detail: '⚠️ Ditolak Admin — Silakan hubungi Admin/Koordinator Piket',
          icon: 'fa-shield-halved',
          verifStatus: 'Ditolak'
        });
      } else if (dailyState.laporanPiket) {
        steps.push({
          label: 'Laporan Piket',
          status: 'done',
          detail: 'Laporan piket selesai dilaporkan',
          icon: 'fa-shield-halved',
          verifStatus: dailyState.laporanPiket.status_verifikasi || 'Menunggu'
        });
      } else {
        steps.push({
          label: 'Laporan Piket',
          status: 'active',
          detail: 'Belum mengisi laporan piket hari ini',
          icon: 'fa-shield-halved'
        });
      }
    }

    // Step 3: Jurnal Kegiatan TU
    const hasJurnalDitolak = (dailyState.jurnalDitolak?.length ?? 0) > 0;
    if (hasJurnalDitolak) {
      steps.push({
        label: 'Jurnal Kegiatan',
        status: 'active',
        detail: `⚠️ Ditolak Admin — Silakan isi ulang (${dailyState.jurnalDitolak.length} entri)`,
        icon: 'fa-book-journal-whills',
        targetView: 'view-guru-jurnal',
        verifStatus: 'Ditolak'
      });
    } else if (dailyState.jurnalKegiatan) {
      const judul = dailyState.jurnalKegiatan.materi || dailyState.jurnalKegiatan.kegiatan || 'Jurnal Kegiatan Selesai';
      steps.push({
        label: 'Jurnal Kegiatan',
        status: 'done',
        detail: `Selesai diisi: ${judul}`,
        icon: 'fa-book-journal-whills',
        verifStatus: dailyState.jurnalKegiatan.status_verifikasi || 'Menunggu'
      });
    } else {
      const isWaitingPiket = dailyState.isPiket && !dailyState.laporanPiket;
      steps.push({
        label: 'Jurnal Kegiatan',
        status: isWaitingPiket ? 'locked' : 'active',
        detail: isWaitingPiket ? 'Selesaikan laporan piket dahulu' : 'Belum mengisi jurnal kegiatan administrasi hari ini',
        icon: 'fa-book-journal-whills',
        targetView: isWaitingPiket ? undefined : 'view-guru-jurnal'
      });
    }

    // Step 4: Presensi Pulang
    if (dailyState.presensiPulangDitolak) {
      steps.push({
        label: 'Presensi Pulang',
        status: 'active',
        detail: '⚠️ Ditolak Admin — Silakan isi ulang',
        icon: 'fa-right-from-bracket',
        targetView: 'view-guru-presensi',
        verifStatus: 'Ditolak'
      });
    } else if (dailyState.presensiPulang) {
      const ts = dailyState.presensiPulang.timestamp || '';
      const timeOnly = formatPresensiTime(ts) || (ts.includes(' ') ? ts.split(' ')[1]?.substring(0, 5) : (ts.includes('T') ? ts.split('T')[1]?.substring(0, 5) : ''));
      const isPulangCepat = dailyState.presensiPulang.status_verifikasi === 'Pulang Cepat' || dailyState.presensiPulang.jenis_presensi === 'Pulang Cepat';
      const isAuto = dailyState.presensiPulang.is_auto_checkout || dailyState.presensiPulang.status_verifikasi === 'Lupa Checkout';
      if (isPulangCepat) {
        steps.push({
          label: 'Presensi Pulang',
          status: 'active',
          detail: `⚠️ Pulang Cepat · ${timeOnly} WITA`,
          icon: 'fa-person-walking-dashed-line-arrow-right',
          targetView: 'view-guru-presensi',
          verifStatus: dailyState.presensiPulang.status_verifikasi
        });
      } else {
        steps.push({
          label: 'Presensi Pulang',
          status: 'done',
          detail: isAuto ? `Lupa Checkout · ${timeOnly} WITA` : `Pulang · ${timeOnly} WITA`,
          icon: isAuto ? 'fa-clock-rotate-left' : 'fa-right-from-bracket',
          verifStatus: dailyState.presensiPulang.status_verifikasi || 'Menunggu'
        });
      }
    } else if (dailyState.canPresensiPulang) {
      const currentMinutes = parseTimeToMinutes(getWitaTimeStr());
      const pulangMulaiMinutes = parseTimeToMinutes(jamPresensi.effectivePulangMulai);
      const pulangAkhirMinutes = parseTimeToMinutes(jamPresensi.pulangAkhir);
      const isBeforePulang = currentMinutes < pulangMulaiMinutes;
      const isAfterPulang = currentMinutes > pulangAkhirMinutes;

      if (isBeforePulang) {
        steps.push({
          label: 'Presensi Pulang',
          status: 'locked',
          detail: `Tugas administrasi selesai · Dibuka pukul ${jamPresensi.effectivePulangMulai} WITA`,
          icon: 'fa-right-from-bracket',
        });
      } else if (isAfterPulang) {
        steps.push({
          label: 'Presensi Pulang',
          status: 'locked',
          detail: `Presensi pulang telah ditutup (${jamPresensi.pulangAkhir} WITA)`,
          icon: 'fa-right-from-bracket',
        });
      } else {
        steps.push({
          label: 'Presensi Pulang',
          status: 'active',
          detail: 'Tugas administrasi dan piket selesai, silakan absen pulang',
          icon: 'fa-right-from-bracket',
          targetView: 'view-guru-presensi'
        });
      }
    } else {
      const missingParts: string[] = [];
      if (dailyState.isPiket && !dailyState.laporanPiket) missingParts.push('laporan piket');
      if (!dailyState.jurnalKegiatan) missingParts.push('jurnal kegiatan');
      steps.push({
        label: 'Presensi Pulang',
        status: 'locked',
        detail: `Selesaikan ${missingParts.join(' dan ') || 'tugas harian'} terlebih dahulu`,
        icon: 'fa-right-from-bracket'
      });
    }

    return steps;
  };

  const steps = getWorkflowSteps();

  const getNextAction = () => {
    if (!dailyState) return null;
    if (dailyState.isLibur) {
      return { text: `Hari ini libur: ${dailyState.keteranganLibur || 'Tidak ada jam kerja'}`, color: 'text-sky-700 dark:text-sky-400' };
    }
    if (dailyState.isIzinSakit) {
      return { text: `Anda sedang ${dailyState.presensiDatang?.detail_izin || dailyState.presensiDatang?.jenis_presensi || 'Izin/Sakit'}. Tidak perlu mengisi tugas presensi/jurnal.`, color: 'text-sky-700 dark:text-sky-400' };
    }
    if (dailyState.isAlpa && dailyState.presensiDatang) {
      return { text: '⚠️ Anda tercatat Alpa hari ini (tidak melakukan presensi datang).', color: 'text-rose-600 dark:text-rose-400' };
    }
    if (dailyState.presensiDatangDitolak) {
      return { text: '⚠️ Presensi Datang Anda ditolak admin. Silakan kirim ulang di menu Presensi TU.', color: 'text-rose-600 dark:text-rose-400' };
    }
    if (!dailyState.presensiDatang) {
      return { text: 'Silakan lakukan Presensi Datang terlebih dahulu.', color: 'text-amber-700 dark:text-amber-400' };
    }
    if (dailyState.isPiket && dailyState.laporanPiketDitolak) {
      return { text: '⚠️ Laporan Piket Anda ditolak admin. Silakan periksa di menu Piket.', color: 'text-rose-600 dark:text-rose-400' };
    }
    if (dailyState.isPiket && !dailyState.laporanPiket) {
      return { text: 'Presensi datang berhasil. Anda memiliki tugas piket hari ini, silakan isi Laporan Piket.', color: 'text-amber-700 dark:text-amber-400' };
    }
    if ((dailyState.jurnalDitolak?.length ?? 0) > 0) {
      return { text: `⚠️ ${dailyState.jurnalDitolak.length} entri Jurnal Kegiatan ditolak admin. Silakan periksa di menu Jurnal Kegiatan.`, color: 'text-rose-600 dark:text-rose-400' };
    }
    if (dailyState.presensiPulangDitolak) {
      return { text: '⚠️ Presensi Pulang Anda ditolak admin. Silakan kirim ulang di menu Presensi TU.', color: 'text-rose-600 dark:text-rose-400' };
    }
    if (dailyState.presensiPulang && (dailyState.presensiPulang.status_verifikasi === 'Pulang Cepat' || dailyState.presensiPulang.jenis_presensi === 'Pulang Cepat')) {
      return { text: '⚠️ Anda tercatat Pulang Cepat hari ini karena tidak melakukan presensi pulang.', color: 'text-amber-700 dark:text-amber-300' };
    }
    if (!dailyState.jurnalKegiatan) {
      return { text: 'Presensi datang berhasil. Silakan isi Jurnal Kegiatan administrasi hari ini.', color: 'text-amber-700 dark:text-amber-400' };
    }
    if (dailyState.canPresensiPulang && !dailyState.presensiPulang) {
      const currentMinutes = parseTimeToMinutes(getWitaTimeStr());
      const pulangMulaiMinutes = parseTimeToMinutes(jamPresensi.effectivePulangMulai);
      const pulangAkhirMinutes = parseTimeToMinutes(jamPresensi.pulangAkhir);
      const isBeforePulang = currentMinutes < pulangMulaiMinutes;
      const isAfterPulang = currentMinutes > pulangAkhirMinutes;

      if (isBeforePulang) {
        return { text: `Jurnal kegiatan dan piket telah lengkap! Presensi Pulang dibuka pukul ${jamPresensi.effectivePulangMulai} WITA.`, color: 'text-[#0F766E] dark:text-teal-400' };
      }
      if (isAfterPulang) {
        return { text: `Waktu Presensi Pulang hari ini telah berakhir (ditutup pukul ${jamPresensi.pulangAkhir} WITA).`, color: 'text-amber-700 dark:text-amber-400' };
      }
      return { text: 'Jurnal kegiatan dan piket telah lengkap! Silakan lakukan Presensi Pulang sebelum meninggalkan sekolah.', color: 'text-[#0F766E] dark:text-teal-400' };
    }
    if (dailyState.presensiPulang) {
      return { text: 'Seluruh tugas administrasi dan presensi hari ini telah selesai. Terima kasih atas dedikasi Anda!', color: 'text-[#0F766E] dark:text-teal-400' };
    }
    return null;
  };

  const nextAction = getNextAction();

  const primaryTuCta = !dailyState?.presensiDatang || dailyState?.presensiDatangDitolak
    ? { label: 'Presensi datang', view: 'view-guru-presensi' }
    : !dailyState?.jurnalKegiatan
    ? { label: 'Isi jurnal kegiatan', view: 'view-guru-jurnal' }
    : { label: 'Presensi pulang', view: 'view-guru-presensi' };

  const dayTheme = resolveDashboardDayTheme({
    dayName: hariIni,
    hariSekolah: dailyState?.hariSekolah,
    isLibur: dailyState?.isLibur,
    keteranganLibur: dailyState?.keteranganLibur,
    isOutsideEffectiveSemester: dailyState?.isOutsideEffectiveSemester,
    activeKegiatanName: dailyState?.activeKegiatanName || null,
    kalenderKegiatan: dailyState?.kalenderKegiatan || null,
    timeStr,
    hasCheckedOut: Boolean(dailyState?.presensiPulang && !dailyState?.presensiPulangDitolak),
    isPulangWindow: Boolean(dailyState?.canPresensiPulang),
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
                <p className="text-[11px] sm:text-xs font-medium text-blue-100/90 truncate">
                  SIPJAM &middot; Tata Usaha &middot; {schoolName || 'Ruang kerja Anda'}
                </p>
                <DashboardDayBadge theme={dayTheme} />
              </div>
              <h1 className="text-base sm:text-2xl font-extrabold text-white tracking-tight leading-snug mt-0.5 truncate">
                {getWitaGreeting(timeStr)}, {user?.nama || 'Staf Tata Usaha'}
              </h1>
              <p className="text-[11px] sm:text-[13px] text-blue-100/90 mt-0.5 sm:mt-1 leading-snug sm:leading-relaxed line-clamp-2 sm:line-clamp-none">
                {nextAction?.text || `${dashboardDateStr}. Pantau presensi dan jurnal kegiatan administrasi Anda.`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            <DashboardDayCharacterScene theme={dayTheme} />
            <button
              type="button"
              onClick={() => setView(primaryTuCta.view)}
              className="bg-white hover:bg-blue-50 text-[#1D4ED8] font-bold text-[11px] sm:text-[13px] px-3 py-2 sm:px-4 sm:py-2.5 min-h-[36px] sm:min-h-[42px] rounded-xl shadow-xs inline-flex items-center gap-1.5 sm:gap-2 transition-colors cursor-pointer"
            >
              <span>{primaryTuCta.label}</span>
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

        {/* Daily Progress Strip */}
        {!loadingState && steps.length > 0 && (() => {
          const doneCount = steps.filter((s) => s.status === 'done' || s.status === 'skipped').length;
          const pct = Math.round((doneCount / steps.length) * 100);
          return (
            <div className="relative z-10 mt-3 pt-2.5 sm:mt-4 sm:pt-3.5 border-t border-white/15">
              <div className="flex items-center justify-between text-[10px] sm:text-[11px] mb-1 sm:mb-1.5 text-blue-100">
                <span className="font-medium flex items-center gap-1.5">
                  <i className="fa-solid fa-bullseye text-[10px] sm:text-xs"></i>
                  Progres Tugas Hari Ini
                </span>
                <span className="font-bold font-mono font-num text-white">
                  {doneCount}/{steps.length} ({pct}%)
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-white/20 overflow-hidden">
                <div
                  className="h-full rounded-full bg-white transition-all duration-500"
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          );
        })()}
      </div>

      {/* Monthly Summary Strip for TU */}
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        <div className="portal-card p-2.5 sm:p-3.5 flex flex-col items-center text-center">
          <span className="text-[10px] sm:text-[11px] font-semibold text-slate-500 dark:text-slate-400 truncate max-w-full">Presensi TU</span>
          <span className="text-sm sm:text-lg font-extrabold font-num text-slate-900 dark:text-slate-100 mt-0.5 leading-tight">
            {attendanceStats.hadir}{' '}
            <span className="text-[10px] sm:text-xs text-slate-400 font-semibold">
              {totalWajib > 0 ? `/ ${totalWajib}` : 'Hr'}
            </span>
          </span>
          <span className="text-[9px] sm:text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-full mt-0.5">
            {dailyState?.presensiPulang
              ? 'Pulang ✓'
              : dailyState?.presensiDatang
              ? `${formatPresensiTime(dailyState.presensiDatang.timestamp) || 'Hadir'}`
              : dailyState?.isLibur
              ? 'Libur'
              : 'Belum'}
          </span>
        </div>
        <div className="portal-card p-2.5 sm:p-3.5 flex flex-col items-center text-center">
          <span className="text-[10px] sm:text-[11px] font-semibold text-slate-500 dark:text-slate-400 truncate max-w-full">Jurnal</span>
          <span className="text-sm sm:text-lg font-extrabold font-num text-slate-900 dark:text-slate-100 mt-0.5 leading-tight">
            {monthlyJurnalCount} <span className="text-[10px] sm:text-xs text-slate-400 font-semibold">Lap</span>
          </span>
          <span className="text-[9px] sm:text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-full mt-0.5">
            {dailyState?.jurnalKegiatan ? 'Terisi ✓' : dailyState?.isLibur ? 'Libur' : 'Belum'}
          </span>
        </div>
        <div className="portal-card p-2.5 sm:p-3.5 flex flex-col items-center text-center">
          <span className="text-[10px] sm:text-[11px] font-semibold text-slate-500 dark:text-slate-400 truncate max-w-full">Status Kerja</span>
          <span className="text-sm sm:text-lg font-extrabold font-num text-slate-900 dark:text-slate-100 mt-0.5 leading-tight">
            {attendanceStats.alpa === 0 ? 'Tertib' : `${attendanceStats.alpa} Alpa`}
          </span>
          <span className="text-[9px] sm:text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-full mt-0.5">Disiplin TU</span>
        </div>
      </div>

      {/* Section 1: Ikhtisar Presensi Pribadi (Unified White KPI Strip) */}
      <div className="space-y-2 sm:space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
            <h3 className="text-xs sm:text-base font-bold text-slate-900 dark:text-slate-100 tracking-tight">
              Ikhtisar presensi
            </h3>
            <span className="text-[10px] sm:text-[11px] font-semibold px-2 sm:px-2.5 py-0.5 rounded-full bg-blue-50 dark:bg-blue-500/15 text-[#2563EB] dark:text-blue-400 font-num">
              Wajib Hadir: {totalWajib} Hari
            </span>
          </div>
          <input 
            type="month" 
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            aria-label="Pilih Bulan Statistik Presensi"
            className="neu-input text-[11px] sm:text-xs font-semibold text-slate-800 dark:text-slate-100 px-2.5 sm:px-3 py-1 sm:py-1.5 min-h-[34px] sm:min-h-[38px] rounded-xl cursor-pointer shrink-0 w-auto min-w-[120px] sm:min-w-[130px] max-w-full"
            title="Pilih Bulan"
          />
        </div>

        <div className="portal-card overflow-hidden">
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-px bg-slate-100 dark:bg-slate-800">
            {/* Hadir (H) */}
            <div className="p-2.5 sm:p-4 flex items-start gap-2 sm:gap-3 bg-[var(--neu-surface)]">
              <div className="w-7 h-7 sm:w-9 sm:h-9 rounded-lg sm:rounded-xl bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center text-xs sm:text-sm shrink-0 mt-0.5">
                <i className="fa-solid fa-user-check"></i>
              </div>
              <div className="min-w-0">
                <p className="text-[11px] sm:text-xs font-medium text-slate-500 dark:text-slate-400 truncate">Hadir (H)</p>
                <p className="text-lg sm:text-2xl font-extrabold font-num text-slate-900 dark:text-slate-100 leading-tight mt-0.5 sm:mt-1">{attendanceStats.hadir}</p>
                <p className="text-[10px] sm:text-[11px] text-slate-400 dark:text-slate-500 mt-0.5 sm:mt-1 truncate">Kehadiran kantor</p>
              </div>
            </div>

            {/* Dinas Luar (DL) */}
            <div className="p-2.5 sm:p-4 flex items-start gap-2 sm:gap-3 bg-[var(--neu-surface)]">
              <div className="w-7 h-7 sm:w-9 sm:h-9 rounded-lg sm:rounded-xl bg-blue-50 dark:bg-blue-500/15 text-[#2563EB] dark:text-blue-400 flex items-center justify-center text-xs sm:text-sm shrink-0 mt-0.5">
                <i className="fa-solid fa-briefcase"></i>
              </div>
              <div className="min-w-0">
                <p className="text-[11px] sm:text-xs font-medium text-slate-500 dark:text-slate-400 truncate">Dinas Luar</p>
                <p className="text-lg sm:text-2xl font-extrabold font-num text-slate-900 dark:text-slate-100 leading-tight mt-0.5 sm:mt-1">{attendanceStats.dinasLuar}</p>
                <p className="text-[10px] sm:text-[11px] text-slate-400 dark:text-slate-500 mt-0.5 sm:mt-1 truncate">Tugas kedinasan</p>
              </div>
            </div>

            {/* Izin (I) */}
            <div className="p-2.5 sm:p-4 flex items-start gap-2 sm:gap-3 bg-[var(--neu-surface)]">
              <div className="w-7 h-7 sm:w-9 sm:h-9 rounded-lg sm:rounded-xl bg-sky-50 dark:bg-sky-500/15 text-sky-600 dark:text-sky-400 flex items-center justify-center text-xs sm:text-sm shrink-0 mt-0.5">
                <i className="fa-solid fa-envelope-open-text"></i>
              </div>
              <div className="min-w-0">
                <p className="text-[11px] sm:text-xs font-medium text-slate-500 dark:text-slate-400 truncate">Izin (I)</p>
                <p className="text-lg sm:text-2xl font-extrabold font-num text-slate-900 dark:text-slate-100 leading-tight mt-0.5 sm:mt-1">{attendanceStats.izin}</p>
                <p className="text-[10px] sm:text-[11px] text-slate-400 dark:text-slate-500 mt-0.5 sm:mt-1 truncate">Izin resmi</p>
              </div>
            </div>

            {/* Sakit (S) */}
            <div className="p-2.5 sm:p-4 flex items-start gap-2 sm:gap-3 bg-[var(--neu-surface)]">
              <div className="w-7 h-7 sm:w-9 sm:h-9 rounded-lg sm:rounded-xl bg-amber-50 dark:bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center text-xs sm:text-sm shrink-0 mt-0.5">
                <i className="fa-solid fa-heart-pulse"></i>
              </div>
              <div className="min-w-0">
                <p className="text-[11px] sm:text-xs font-medium text-slate-500 dark:text-slate-400 truncate">Sakit (S)</p>
                <p className="text-lg sm:text-2xl font-extrabold font-num text-slate-900 dark:text-slate-100 leading-tight mt-0.5 sm:mt-1">{attendanceStats.sakit}</p>
                <p className="text-[10px] sm:text-[11px] text-slate-400 dark:text-slate-500 mt-0.5 sm:mt-1 truncate">Dengan surat</p>
              </div>
            </div>

            {/* Alpa (A) */}
            <div className="p-2.5 sm:p-4 flex items-start gap-2 sm:gap-3 col-span-2 lg:col-span-1 bg-[var(--neu-surface)]">
              <div className="w-7 h-7 sm:w-9 sm:h-9 rounded-lg sm:rounded-xl bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center text-xs sm:text-sm shrink-0 mt-0.5">
                <i className="fa-solid fa-user-xmark"></i>
              </div>
              <div className="min-w-0">
                <p className="text-[11px] sm:text-xs font-medium text-slate-500 dark:text-slate-400 truncate">Alpa (A)</p>
                <p className="text-lg sm:text-2xl font-extrabold font-num text-slate-900 dark:text-slate-100 leading-tight mt-0.5 sm:mt-1">{attendanceStats.alpa}</p>
                <p className="text-[10px] sm:text-[11px] text-slate-400 dark:text-slate-500 mt-0.5 sm:mt-1 truncate">Tanpa keterangan</p>
              </div>
            </div>
          </div>

          {/* Akumulasi Keterlambatan Info */}
          <div className="px-3 py-2 sm:px-4 sm:py-3 bg-slate-50/80 dark:bg-slate-800/50 border-t border-slate-100 dark:border-slate-800 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 sm:gap-2.5">
              <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 flex items-center justify-center text-[#2563EB] dark:text-blue-400 shrink-0">
                <i className="fa-solid fa-stopwatch text-[10px] sm:text-xs"></i>
              </div>
            <div>
              <p className="text-[10px] font-bold text-[#334155] dark:text-[#F1F5F9]">
                Akumulasi Keterlambatan Bulan Ini{' '}
                <span className="font-normal text-[#475569] dark:text-[#94A3B8]">
                  ({telatConfig.aktif ? `Penalti: ${telatConfig.batasJam} Jam = ${telatConfig.penaltiHari} Hari Alpa` : 'Penalti Alpa Nonaktif'})
                </span>
              </p>
              <p className="text-xs font-black font-num text-[#0F172A] dark:text-[#F1F5F9]">
                {Math.floor(akumulasiTelat.detik / 3600)} Jam {Math.floor((akumulasiTelat.detik % 3600) / 60)} Menit {akumulasiTelat.detik % 60} Detik
              </p>
            </div>
          </div>
          {akumulasiTelat.alpa > 0 && (
            <div className="text-right">
              <p className="text-[11px] font-bold text-rose-600 dark:text-rose-400 uppercase">Potongan Alpa</p>
              <p className="text-sm font-black font-num text-rose-600 dark:text-rose-400">{akumulasiTelat.alpa} Hari</p>
            </div>
          )}
        </div>
        </div>
      </div>

      {/* Penolakan Admin & Masa Perbaikan 7 Hari */}
      {rejected7Days.length > 0 && (
        <div className="clay-card p-3 sm:p-5 rounded-2xl sm:rounded-3xl border border-rose-500/30 space-y-2.5 sm:space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs sm:text-sm font-bold text-rose-700 dark:text-rose-300 flex items-center gap-2">
              <i className="fa-solid fa-triangle-exclamation text-rose-600 dark:text-rose-400"></i>
              <span>Perlu Perbaikan ({rejected7Days.length} Ditolak Admin)</span>
            </h3>
            <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-rose-500/15 text-rose-700 dark:text-rose-300">
              Batas 7 Hari Berjalan
            </span>
          </div>
          <p className="text-[11px] text-[#475569] dark:text-[#CBD5E1]">
            Anda memiliki kesempatan melakukan perbaikan selama <strong>7 hari berjalan</strong> setelah penolakan oleh Admin.
          </p>
          <div className="space-y-2">
            {rejected7Days.map((item) => (
              <div key={item.id} className="neu-inset p-3 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-700 dark:text-rose-300">
                      {item.category}
                    </span>
                    <span className="text-[10px] font-num font-semibold text-[#475569] dark:text-[#94A3B8]">
                      {item.tanggal}
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-800 dark:text-amber-300">
                      {item.remainingDays === 0 ? 'Hari terakhir perbaikan' : `Sisa ${item.remainingDays} hari (s/d ${item.deadlineDate})`}
                    </span>
                  </div>
                  <p className="text-xs font-bold text-[#0F172A] dark:text-[#F1F5F9] truncate">{item.detail}</p>
                  <p className="text-[11px] text-rose-700 dark:text-rose-300 italic">&ldquo;{item.alasan}&rdquo;</p>
                </div>
                <button
                  type="button"
                  onClick={() => setView(item.targetView)}
                  className="neu-btn neu-btn-rose btn-click text-[11px] font-bold px-3.5 py-2 min-h-[44px] rounded-xl shrink-0 flex items-center gap-1.5 self-start sm:self-center"
                >
                  <i className="fa-solid fa-pen-to-square text-[10px]"></i> Perbaiki
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Section 2: Status Tugas Hari Ini (Workflow Status Tracker) */}
      <div className="portal-card p-3 sm:p-5">
        <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 mb-2 sm:mb-3 flex items-center gap-2">
          <i className="fa-solid fa-list-check text-[#2563EB] dark:text-blue-400"></i> Status Tugas Hari Ini
        </h3>

        {loadingState ? (
          <div className="flex items-center justify-center py-6 text-slate-500 dark:text-slate-400">
            <i className="fa-solid fa-circle-notch fa-spin text-lg mr-2 text-[#2563EB] dark:text-blue-400"></i>
            <span className="text-xs">Memeriksa status tugas administrasi...</span>
          </div>
        ) : steps.length === 0 ? (
          <div className="text-center py-4 text-[#475569] dark:text-[#94A3B8] text-xs italic">
            Tidak ada data status hari ini.
          </div>
        ) : (
          <div className="space-y-1">
            {steps.map((step, idx) => {
              const isClickable = step.status === 'active' && Boolean(step.targetView);

              return (
                <div 
                  key={idx} 
                  className={`flex items-start gap-2.5 sm:gap-3 relative rounded-xl sm:rounded-2xl p-2 sm:p-2.5 transition-all ${
                    isClickable 
                      ? 'cursor-pointer hover:scale-[1.01] active:scale-[0.99] neu-card-sm ring-1 ring-amber-500/45' 
                      : 'border border-transparent'
                  }`}
                  onClick={() => {
                    if (isClickable && step.targetView) {
                      setView(step.targetView);
                    }
                  }}
                >
                  {idx < steps.length - 1 && (
                    <div className={`absolute left-[19px] sm:left-[21px] top-[32px] sm:top-[36px] w-0.5 h-[calc(100%-8px)] ${
                      step.status === 'done' ? 'bg-emerald-500/50 dark:bg-emerald-400/40' : 'bg-slate-300/80 dark:bg-slate-700'
                    }`} />
                  )}
                  
                  <div className={`w-6 h-6 sm:w-7 sm:h-7 rounded-full neu-inset flex items-center justify-center shrink-0 text-[10px] sm:text-xs z-10 mt-0.5 ${
                    step.status === 'done' ? 'text-emerald-700 dark:text-emerald-400' :
                    step.status === 'active' ? 'text-amber-600 dark:text-amber-400 ring-2 ring-amber-500/50' :
                    step.status === 'skipped' ? 'text-sky-600 dark:text-sky-400' :
                    'text-[#475569] dark:text-[#94A3B8]'
                  }`}>
                    {step.status === 'done' ? <i className="fa-solid fa-check" /> :
                     step.status === 'active' ? <i className={`fa-solid ${step.icon}`} /> :
                     step.status === 'skipped' ? <i className="fa-solid fa-minus" /> :
                     <i className="fa-solid fa-lock text-[11px]" />}
                  </div>

                  <div className="flex-grow min-w-0 pb-1">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                        <p className={`text-[11px] font-bold ${
                          step.status === 'done' ? 'text-emerald-700 dark:text-emerald-400' :
                          step.status === 'active' ? 'text-amber-800 dark:text-amber-300' :
                          step.status === 'skipped' ? 'text-sky-700 dark:text-sky-400' :
                          'text-[#475569] dark:text-[#94A3B8]'
                        }`}>
                          {step.label}
                        </p>
                        {step.verifStatus && (() => {
                          const meta = getVerifStatusBadgeMeta(step.verifStatus);
                          return (
                            <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full shrink-0 ${meta.badgeClass}`}>
                              {meta.label}
                            </span>
                          );
                        })()}
                      </div>

                      {isClickable && step.targetView && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setView(step.targetView!);
                          }}
                          className="neu-btn neu-btn-amber btn-click text-[10px] font-bold px-3 py-1.5 min-h-[36px] rounded-xl flex items-center gap-1 shrink-0 transition"
                        >
                          Buka <i className="fa-solid fa-arrow-right text-[11px]"></i>
                        </button>
                      )}
                    </div>
                    <p className={`text-[10px] mt-0.5 ${
                      step.status === 'done' ? 'text-emerald-700 dark:text-emerald-400' :
                      step.status === 'active' ? 'text-amber-700 dark:text-amber-300' :
                      step.status === 'skipped' ? 'text-sky-600 dark:text-sky-400' :
                      'text-[#475569] dark:text-[#94A3B8]'
                    }`}>
                      {step.detail}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {nextAction && (
          <div className={`mt-2 pt-3 border-t border-slate-300/60 dark:border-slate-700/60 flex items-start gap-2 ${nextAction.color}`}>
            <i className="fa-solid fa-circle-info text-xs mt-0.5 shrink-0"></i>
            <p className="text-[11px] font-semibold leading-snug">{nextAction.text}</p>
          </div>
        )}
      </div>

      {/* Section 3: Aktivitas & Layanan Administrasi Tata Usaha */}
      <div className="clay-card p-3 sm:p-5 rounded-2xl sm:rounded-3xl">
        <div className="flex items-center justify-between gap-2 mb-2.5 sm:mb-3">
          <div className="flex items-center gap-2 sm:gap-2.5">
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg sm:rounded-xl neu-inset text-[#0F766E] dark:text-teal-400 flex items-center justify-center text-xs sm:text-sm">
              <i className="fa-solid fa-briefcase"></i>
            </div>
            <div>
              <h3 className="text-xs sm:text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9] leading-none">
                Layanan & Aktivitas Administrasi Hari Ini
              </h3>
              <p className="text-[10px] text-[#475569] dark:text-[#94A3B8] mt-0.5 sm:mt-1">
                {dashboardDateStr}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {dailyState?.jurnalKegiatan ? (
              <span className="bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 text-[10px] font-bold px-2 sm:px-2.5 py-0.5 rounded-full flex items-center gap-1">
                <i className="fa-solid fa-circle-check text-[10px] sm:text-[11px]"></i> Jurnal Terisi
              </span>
            ) : (
              <span className="bg-amber-500/15 text-amber-800 dark:text-amber-300 text-[10px] font-bold px-2 sm:px-2.5 py-0.5 rounded-full flex items-center gap-1">
                <i className="fa-solid fa-clock text-[10px] sm:text-[11px]"></i> Menunggu
              </span>
            )}
          </div>
        </div>

        {/* Today's Jurnal Kegiatan Status Card */}
        <div className="p-3 sm:p-4 rounded-xl sm:rounded-2xl neu-inset mb-3 sm:mb-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
            <div className="flex items-start gap-2.5 sm:gap-3">
              <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl bg-[#0F766E] text-white flex items-center justify-center text-sm sm:text-lg shrink-0 mt-0.5">
                <i className="fa-solid fa-book-journal-whills"></i>
              </div>
              <div>
                <h4 className="text-xs sm:text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                  Jurnal Kegiatan Administrasi
                </h4>
                <p className="text-[11px] text-[#475569] dark:text-[#CBD5E1] mt-0.5 leading-snug sm:leading-relaxed">
                  {dailyState?.jurnalKegiatan
                    ? `Sudah dicatat: "${dailyState.jurnalKegiatan.materi || dailyState.jurnalKegiatan.kegiatan || 'Aktivitas administrasi harian'}"`
                    : 'Dokumentasikan pekerjaan administrasi, persuratan, verifikasi data, atau layanan sekolah hari ini.'}
                </p>
                {dailyState?.jurnalKegiatan?.jam_ke && (
                  <p className="text-[10px] text-[#0F766E] dark:text-teal-400 font-mono mt-1">
                    <i className="fa-solid fa-clock mr-1"></i> Jam: {dailyState.jurnalKegiatan.jam_ke}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {dailyState?.jurnalKegiatan ? (
                <button
                  type="button"
                  onClick={() => setView('view-guru-jurnal')}
                  className="neu-btn neu-btn-primary btn-click px-3.5 py-2 sm:px-4 sm:py-2.5 min-h-[38px] sm:min-h-[44px] rounded-xl text-xs font-bold flex items-center gap-1.5 transition"
                >
                  <i className="fa-solid fa-eye"></i> Tinjau Jurnal
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setView('view-guru-jurnal')}
                  className="neu-btn neu-btn-primary btn-click px-3.5 py-2 sm:px-4 sm:py-2.5 min-h-[38px] sm:min-h-[44px] rounded-xl text-xs font-bold flex items-center gap-1.5 transition"
                >
                  <i className="fa-solid fa-pen-to-square"></i> Isi Jurnal Sekarang
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Quick Access to Tata Usaha Operational Modules */}
        <h4 className="text-[10px] sm:text-[11px] font-bold text-[#475569] dark:text-[#CBD5E1] uppercase tracking-wider mb-2 sm:mb-2.5 flex items-center gap-1.5">
          <i className="fa-solid fa-shapes text-[#0F766E] dark:text-teal-400 text-[10px]"></i> Modul Operasional Tata Usaha
        </h4>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-2 sm:gap-3">
          {/* Module 1: Presensi TU */}
          <button
            type="button"
            onClick={() => setView('view-guru-presensi')}
            className="p-2.5 sm:p-3.5 rounded-xl sm:rounded-2xl neu-card-sm text-left cursor-pointer transition hover:-translate-y-0.5 flex flex-col justify-between gap-1.5 sm:gap-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] dark:focus-visible:ring-teal-400"
          >
            <div className="flex items-center gap-2 sm:gap-2.5">
              <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg sm:rounded-xl neu-inset text-[#0F766E] dark:text-teal-300 flex items-center justify-center text-xs sm:text-sm shrink-0">
                <i className="fa-solid fa-clock"></i>
              </div>
              <div className="min-w-0">
                <h5 className="text-[11px] sm:text-xs font-bold text-[#0F172A] dark:text-[#F1F5F9] truncate">Presensi TU</h5>
                <p className="text-[10px] sm:text-[11px] text-[#475569] dark:text-[#94A3B8] truncate">Datang, pulang & riwayat</p>
              </div>
            </div>
            <div className="hidden sm:flex text-[11px] font-bold text-[#0F766E] dark:text-teal-400 items-center justify-end gap-1 pt-1 border-t border-slate-300/50 dark:border-slate-700/50 w-full">
              Buka Presensi <i className="fa-solid fa-arrow-right text-[7px]"></i>
            </div>
          </button>

          {/* Module 2: Jurnal Kegiatan */}
          <button
            type="button"
            onClick={() => setView('view-guru-jurnal')}
            className="p-2.5 sm:p-3.5 rounded-xl sm:rounded-2xl neu-card-sm text-left cursor-pointer transition hover:-translate-y-0.5 flex flex-col justify-between gap-1.5 sm:gap-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] dark:focus-visible:ring-teal-400"
          >
            <div className="flex items-center gap-2 sm:gap-2.5">
              <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg sm:rounded-xl neu-inset text-sky-700 dark:text-sky-300 flex items-center justify-center text-xs sm:text-sm shrink-0">
                <i className="fa-solid fa-book-open"></i>
              </div>
              <div className="min-w-0">
                <h5 className="text-[11px] sm:text-xs font-bold text-[#0F172A] dark:text-[#F1F5F9] truncate">Jurnal Kegiatan</h5>
                <p className="text-[10px] sm:text-[11px] text-[#475569] dark:text-[#94A3B8] truncate">Laporan aktivitas TU</p>
              </div>
            </div>
            <div className="hidden sm:flex text-[11px] font-bold text-sky-700 dark:text-sky-400 items-center justify-end gap-1 pt-1 border-t border-slate-300/50 dark:border-slate-700/50 w-full">
              Buka Jurnal <i className="fa-solid fa-arrow-right text-[7px]"></i>
            </div>
          </button>

          {/* Module 3: Asesmen */}
          <button
            type="button"
            onClick={() => setView('view-gradebook')}
            className="p-2.5 sm:p-3.5 rounded-xl sm:rounded-2xl neu-card-sm text-left cursor-pointer transition hover:-translate-y-0.5 flex flex-col justify-between gap-1.5 sm:gap-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] dark:focus-visible:ring-teal-400"
          >
            <div className="flex items-center gap-2 sm:gap-2.5">
              <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg sm:rounded-xl neu-inset text-teal-700 dark:text-teal-300 flex items-center justify-center text-xs sm:text-sm shrink-0">
                <i className="fa-solid fa-graduation-cap"></i>
              </div>
              <div className="min-w-0">
                <h5 className="text-[11px] sm:text-xs font-bold text-[#0F172A] dark:text-[#F1F5F9] truncate">Asesmen</h5>
                <p className="text-[10px] sm:text-[11px] text-[#475569] dark:text-[#94A3B8] truncate">Rekap nilai & CP (Tinjau)</p>
              </div>
            </div>
            <div className="hidden sm:flex text-[11px] font-bold text-teal-700 dark:text-teal-400 items-center justify-end gap-1 pt-1 border-t border-slate-300/50 dark:border-slate-700/50 w-full">
              Tinjau Nilai <i className="fa-solid fa-arrow-right text-[7px]"></i>
            </div>
          </button>

          {/* Module 4: Rapor Siswa */}
          <button
            type="button"
            onClick={() => setView('view-rapor')}
            className="p-2.5 sm:p-3.5 rounded-xl sm:rounded-2xl neu-card-sm text-left cursor-pointer transition hover:-translate-y-0.5 flex flex-col justify-between gap-1.5 sm:gap-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] dark:focus-visible:ring-teal-400"
          >
            <div className="flex items-center gap-2 sm:gap-2.5">
              <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg sm:rounded-xl neu-inset text-sky-700 dark:text-sky-300 flex items-center justify-center text-xs sm:text-sm shrink-0">
                <i className="fa-solid fa-file-lines"></i>
              </div>
              <div className="min-w-0">
                <h5 className="text-[11px] sm:text-xs font-bold text-[#0F172A] dark:text-[#F1F5F9] truncate">Rapor Siswa</h5>
                <p className="text-[10px] sm:text-[11px] text-[#475569] dark:text-[#94A3B8] truncate">Cetak & kelengkapan rapor</p>
              </div>
            </div>
            <div className="hidden sm:flex text-[11px] font-bold text-sky-700 dark:text-sky-400 items-center justify-end gap-1 pt-1 border-t border-slate-300/50 dark:border-slate-700/50 w-full">
              Buka Rapor <i className="fa-solid fa-arrow-right text-[7px]"></i>
            </div>
          </button>

          {/* Module 5: Informasi Sekolah */}
          <button
            type="button"
            onClick={() => setView('view-informasi')}
            className="p-2.5 sm:p-3.5 rounded-xl sm:rounded-2xl neu-card-sm text-left cursor-pointer transition hover:-translate-y-0.5 flex flex-col justify-between gap-1.5 sm:gap-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] dark:focus-visible:ring-teal-400"
          >
            <div className="flex items-center gap-2 sm:gap-2.5">
              <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg sm:rounded-xl neu-inset text-amber-700 dark:text-amber-300 flex items-center justify-center text-xs sm:text-sm shrink-0">
                <i className="fa-solid fa-bullhorn"></i>
              </div>
              <div className="min-w-0">
                <h5 className="text-[11px] sm:text-xs font-bold text-[#0F172A] dark:text-[#F1F5F9] truncate">Informasi Sekolah</h5>
                <p className="text-[10px] sm:text-[11px] text-[#475569] dark:text-[#94A3B8] truncate">Siaran & pengumuman</p>
              </div>
            </div>
            <div className="hidden sm:flex text-[11px] font-bold text-amber-700 dark:text-amber-400 items-center justify-end gap-1 pt-1 border-t border-slate-300/50 dark:border-slate-700/50 w-full">
              Buka Info <i className="fa-solid fa-arrow-right text-[7px]"></i>
            </div>
          </button>

          {/* Module 6: Pengaturan Akun */}
          <button
            type="button"
            onClick={() => {
              if (onOpenAccountSettings) onOpenAccountSettings();
              else setView('view-pengaturan-akun');
            }}
            className="p-2.5 sm:p-3.5 rounded-xl sm:rounded-2xl neu-card-sm text-left cursor-pointer transition hover:-translate-y-0.5 flex flex-col justify-between gap-1.5 sm:gap-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] dark:focus-visible:ring-teal-400"
          >
            <div className="flex items-center gap-2 sm:gap-2.5">
              <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg sm:rounded-xl neu-inset text-[#334155] dark:text-[#CBD5E1] flex items-center justify-center text-xs sm:text-sm shrink-0">
                <i className="fa-solid fa-user-gear"></i>
              </div>
              <div className="min-w-0">
                <h5 className="text-[11px] sm:text-xs font-bold text-[#0F172A] dark:text-[#F1F5F9] truncate">Pengaturan Akun</h5>
                <p className="text-[10px] sm:text-[11px] text-[#475569] dark:text-[#94A3B8] truncate">Profil & kata sandi</p>
              </div>
            </div>
            <div className="hidden sm:flex text-[11px] font-bold text-[#334155] dark:text-[#CBD5E1] items-center justify-end gap-1 pt-1 border-t border-slate-300/50 dark:border-slate-700/50 w-full">
              Kelola Akun <i className="fa-solid fa-arrow-right text-[7px]"></i>
            </div>
          </button>
        </div>
      </div>
    </section>
  );
}
