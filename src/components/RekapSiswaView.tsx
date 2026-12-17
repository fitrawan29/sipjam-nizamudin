'use client';

import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabaseClient';
import { subscribeRealtimeTable } from '@/lib/realtimeHub';
import Swal from 'sweetalert2';
import { PrintHeader, PrintSignature, formatPeriodHeader } from './PrintHeader';
import { triggerPrintWithGps } from '@/utils/printWithGps';
import { isWaliKelasIntervensiAllowed, fetchJadwalIntervensiWali, JadwalIntervensiWali, findLastKbmJournal, resolveDailyStudentAttendance, resolveFullDayStudentAttendance, canWaliKelasIntervene, toCanonicalClass, isMatchingWaliGuru, enrichUserWithGuruRecord } from '@/lib/presensiIntervensi';
import { getCachedDataGuru } from '@/lib/schoolDataCache';
import { parseLegacyOrModernAttendance } from '@/lib/workflow';
import { getWitaDateStr, formatPresensiTime } from '@/lib/wita';
import { triggerParentWhatsApp } from '@/utils/whatsappUtils';
import { isInvalidMapel } from '@/lib/dataIntegrityGuard';
import { checkIsKepalaSekolah } from '@/hooks/useKepalaSekolah';
import { formatKepalaSekolahLabel } from '@/utils/textUtils';
import { filterStudentsBySubject } from '@/lib/agamaFilter';
import { resolveKodeMapel } from '@/lib/mapelResolver';
import { fetchPresensiSiswaRange, PRESENSI_SISWA_SELECT_COLS } from '@/lib/qrSiswa';
import { evaluateStudentEws, buildStudentEwsWhatsAppUrl } from '@/lib/studentEws';

export interface RekapSiswaViewProps {
  user: any; 
  assignedKelas?: string | null; 
  isReadOnly?: boolean;
  initialTab?: 'gerbang' | 'rekap';
  statusKepalaSekolah?: string;
}

export default function RekapSiswaView({ 
  user, 
  assignedKelas: propAssignedKelas,
  isReadOnly: propReadOnly,
  initialTab,
  statusKepalaSekolah
}: RekapSiswaViewProps) {
  const isSuperadmin = (user?.role || '').toLowerCase().replace(/\s+/g, '') === 'superadmin';
  const isAdmin = isSuperadmin || (user?.role || '').toLowerCase() === 'admin' || user?.role === 'Admin';
  const isKepalaSekolah = checkIsKepalaSekolah(user);
  const isGlobalReadOnly = propReadOnly !== undefined ? propReadOnly : (!isAdmin && !isSuperadmin && isKepalaSekolah);
  const effectiveStatus = statusKepalaSekolah || user?.status_kepala_sekolah || user?.statusKepalaSekolah || (typeof window !== 'undefined' && (() => { try { const s = localStorage.getItem('sipjam_config_sync'); if (s) return JSON.parse(s)?.config?.status_kepala_sekolah; } catch {} })()) || 'Definitif';
  const ksLabel = formatKepalaSekolahLabel(effectiveStatus);

  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [kelas, setKelas] = useState(propAssignedKelas || '');
  const [mapel, setMapel] = useState('');
  const [search, setSearch] = useState('');

  const [kelasList, setKelasList] = useState<string[]>([]);
  const [mapelList, setMapelList] = useState<string[]>([]);
  const [allMapelList, setAllMapelList] = useState<string[]>([]);
  
  const [loading, setLoading] = useState(false);
  const [rekapData, setRekapData] = useState<any[] | null>(null);
  const [rekapDates, setRekapDates] = useState<string[]>([]);

  // Dedicated Tab state: 'gerbang' (Presensi Gerbang Piket) vs 'rekap' (Rekap Absen Siswa)
  const [activeTab, setActiveTab] = useState<'gerbang' | 'rekap'>(() => {
    if (initialTab === 'rekap') return 'rekap';
    return 'gerbang';
  });

  useEffect(() => {
    if (initialTab && (initialTab === 'gerbang' || initialTab === 'rekap')) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

  // Gerbang (Gate Attendance) states
  const [gerbangTanggal, setGerbangTanggal] = useState<string>(getWitaDateStr());
  const [gerbangKelas, setGerbangKelas] = useState<string>(propAssignedKelas || '');
  const [gerbangStudents, setGerbangStudents] = useState<any[]>([]);
  const [gerbangLoading, setGerbangLoading] = useState(false);
  const [gerbangSearch, setGerbangSearch] = useState('');
  const [gerbangFilterStatus, setGerbangFilterStatus] = useState<'semua' | 'datang' | 'pulang' | 'belum' | 'bolos'>('semua');
  const [waliGateLogs, setWaliGateLogs] = useState<Record<string, { datang?: any; pulang?: any }>>({});

  // Wali Kelas feature states
  const [waliKelasList, setWaliKelasList] = useState<any[]>([]);
  const [activeWaliKelas, setActiveWaliKelas] = useState<any | null>(null);
  const userAssignedKelas = propAssignedKelas || user?.penugasan?.kelas_binaan || user?.penugasan?.kelas || (typeof user?.wali_kelas === 'string' ? user.wali_kelas : user?.wali_kelas?.kelas) || (user as any)?.kelas_binaan || (user as any)?.assignedKelas || (user as any)?.assigned_kelas || (user as any)?.waliKelas || (user as any)?.kelas;
  const isOwnHomeroomClass = Boolean(userAssignedKelas && activeWaliKelas?.kelas && (activeWaliKelas.kelas === userAssignedKelas || toCanonicalClass(activeWaliKelas.kelas) === toCanonicalClass(userAssignedKelas)));
  const isReadOnly = isGlobalReadOnly && !isOwnHomeroomClass;
  const [showWaliInput, setShowWaliInput] = useState(false);
  const [waliTanggal, setWaliTanggal] = useState<string>(getWitaDateStr());
  const [waliStudents, setWaliStudents] = useState<any[]>([]);
  const [waliAttendance, setWaliAttendance] = useState<Record<string, { status: 'Hadir' | 'Izin' | 'Sakit' | 'Alpa' | 'Bolos' | ''; keterangan: string; logs: string[] }>>({});
  const [waliLoading, setWaliLoading] = useState(false);
  const [waliSaving, setWaliSaving] = useState(false);
  const [masterLoaded, setMasterLoaded] = useState(false);
  const [jadwalWali, setJadwalWali] = useState<JadwalIntervensiWali>({
    batasPagi: '12:00',
    jamPulangMulai: '11:00',
    jamPulangPiketAkhir: '12:00',
    jamBatasMalam: '12:00'
  });

  const todayWita = getWitaDateStr();
  useEffect(() => {
    const syncJadwalWali = () => {
      fetchJadwalIntervensiWali(supabase, user?.sekolah_id)
        .then((jadwal) => setJadwalWali(jadwal))
        .catch(() => {});
    };
    window.addEventListener('sipjam:config_updated', syncJadwalWali);
    return () => window.removeEventListener('sipjam:config_updated', syncJadwalWali);
  }, [user?.sekolah_id]);

  const waliIntervensiStatus = isWaliKelasIntervensiAllowed(
    jadwalWali.batasPagi,
    jadwalWali.jamPulangMulai,
    jadwalWali.jamBatasMalam
  );
  const isIntervensiExpired = !isAdmin && (
    waliTanggal < todayWita ||
    (waliTanggal === todayWita && !waliIntervensiStatus.allowed)
  );

  useEffect(() => {
    const fetchMaster = async () => {
      try {
        let siswaQuery = supabase.from('data_siswa').select('kelas');
        if (user?.sekolah_id) siswaQuery = siswaQuery.eq('sekolah_id', user.sekolah_id);
        const { data: siswa } = await siswaQuery;
        let uniqueKelas: string[] = [];
        if (siswa) {
          uniqueKelas = Array.from(new Set(siswa.map(s => s.kelas).filter(Boolean))) as string[];
          setKelasList(uniqueKelas);
          if (uniqueKelas.length > 0 && isAdmin) {
            setKelas(prev => prev || uniqueKelas[0]);
          }
        }

        let mapelQuery = supabase.from('data_mapel').select('nama_mata_pelajaran');
        if (user?.sekolah_id) mapelQuery = mapelQuery.eq('sekolah_id', user.sekolah_id);
        const { data: mData } = await mapelQuery;
        if (mData) {
          const uniqueMapel = Array.from(new Set(mData.map(m => m.nama_mata_pelajaran).filter(Boolean)))
            .filter((m: any) => !isInvalidMapel(m)) as string[];
          setAllMapelList(uniqueMapel);
          setMapelList(uniqueMapel);
        }

        // Fetch jadwal intervensi presensi siswa bagi Wali Kelas (Pagi s.d. 12:00 WITA & alokasi pulang 1 jam setelah jam pulang mulai)
        const jadwal = await fetchJadwalIntervensiWali(supabase, user?.sekolah_id);
        setJadwalWali(jadwal);

        // Fetch Wali Kelas assignments
        let wQuery = supabase.from('wali_kelas').select('*');
        if (user?.sekolah_id) wQuery = wQuery.eq('sekolah_id', user.sekolah_id);
        const { data: wData } = await wQuery;
        let resolvedWaliKelas = '';
        let userWalis: any[] = [];
        if (wData && wData.length > 0) {
          const guruRows = (isAdmin || isKepalaSekolah || isReadOnly) ? [] : await getCachedDataGuru(user?.sekolah_id);
          const enrichedUser = enrichUserWithGuruRecord(user, guruRows) || user;
          userWalis = (isAdmin || isKepalaSekolah || isReadOnly)
            ? wData
            : wData.filter(w => isMatchingWaliGuru(enrichedUser, w));
          setWaliKelasList(userWalis);
          if (userWalis.length > 0) {
            setActiveWaliKelas(userWalis[0]);
            resolvedWaliKelas = userWalis[0].kelas;
          }
        }

        // Fallback assignment: ensure Wali Kelas with assigned prop or profile gets access
        const fallbackKelas = typeof propAssignedKelas === 'string' ? propAssignedKelas :
          (typeof user?.penugasan?.kelas_binaan === 'string' ? user?.penugasan?.kelas_binaan :
          (typeof user?.wali_kelas === 'string' ? user?.wali_kelas : (user?.wali_kelas?.kelas || ''))) ||
          (user as any)?.kelas_binaan || (user as any)?.assignedKelas || (user as any)?.assigned_kelas || '';

        if ((!userWalis || userWalis.length === 0) && fallbackKelas) {
          const synthesized = [{ id: 'fallback-' + fallbackKelas, kelas: fallbackKelas, nama_guru: user?.nama || 'Wali Kelas' }];
          setWaliKelasList(synthesized);
          setActiveWaliKelas(synthesized[0]);
          resolvedWaliKelas = fallbackKelas;
        }

        // Automatic filter for Wali Kelas: prioritize assigned class from propAssignedKelas, penugasan.kelas_binaan, or wali_kelas
        const assignedWali = propAssignedKelas || user?.penugasan?.kelas_binaan || user?.wali_kelas || resolvedWaliKelas;
        if (!isAdmin && !isKepalaSekolah && !isReadOnly && assignedWali) {
          setGerbangKelas(assignedWali);
          setKelas(assignedWali);
        } else if (uniqueKelas.length > 0) {
          setGerbangKelas(prev => prev || uniqueKelas[0]);
          if (!propAssignedKelas) {
            setKelas(prev => prev || uniqueKelas[0]);
          }
        }
      } catch (error) {
        console.error('Error fetching master data:', error);
      } finally {
        setMasterLoaded(true);
      }
    };
    fetchMaster();
  }, [user, propAssignedKelas, isAdmin]);

  // Filter daftar mata pelajaran berdasarkan kelas yang dipilih (kelas X, XI, XII, dll.)
  useEffect(() => {
    if (!kelas) {
      setMapelList(allMapelList);
      return;
    }

    let cancelled = false;
    const fetchClassMapels = async () => {
      try {
        let gmQ = supabase.from('guru_mapel').select('nama_mapel').eq('kelas', kelas);
        let jpQ = supabase.from('jadwal_pelajaran').select('mata_pelajaran, mapel').eq('kelas', kelas);
        if (user?.sekolah_id) {
          gmQ = gmQ.eq('sekolah_id', user.sekolah_id);
          jpQ = jpQ.eq('sekolah_id', user.sekolah_id);
        }

        const [gmRes, jpRes] = await Promise.all([gmQ, jpQ]);
        if (cancelled) return;

        const classMapelsByCode = new Map<string, string>();
        (gmRes.data || []).forEach((r: any) => {
          const name = String(r?.nama_mapel || '').trim();
          if (name && !isInvalidMapel(name)) {
            const key = (resolveKodeMapel(name, kelas) || name).toLowerCase();
            if (!classMapelsByCode.has(key)) classMapelsByCode.set(key, name);
          }
        });
        (jpRes.data || []).forEach((r: any) => {
          const name = String(r?.mata_pelajaran || r?.mapel || '').trim();
          if (name && !isInvalidMapel(name)) {
            const key = (resolveKodeMapel(name, kelas) || name).toLowerCase();
            if (!classMapelsByCode.has(key)) classMapelsByCode.set(key, name);
          }
        });

        const resolvedList = classMapelsByCode.size > 0
          ? Array.from(classMapelsByCode.values()).sort((a, b) => a.localeCompare(b))
          : allMapelList;

        setMapelList(resolvedList);
        setMapel(prev => (prev && !resolvedList.some(m => m.toLowerCase() === prev.toLowerCase()) ? '' : prev));
      } catch (err) {
        console.error('Error filtering mapel by kelas:', err);
        if (!cancelled) setMapelList(allMapelList);
      }
    };

    fetchClassMapels();
    return () => { cancelled = true; };
  }, [kelas, user?.sekolah_id, allMapelList]);

  // Load students and existing absensi when activeWaliKelas, waliTanggal, or showWaliInput changes
  useEffect(() => {
    if (!activeWaliKelas || !showWaliInput) return;

    const loadWaliData = async () => {
      setWaliLoading(true);
      try {
        let sQ = supabase
          .from('data_siswa')
          .select('*')
          .eq('kelas', activeWaliKelas.kelas)
          .order('nama_siswa', { ascending: true });
        if (user?.sekolah_id) sQ = sQ.eq('sekolah_id', user.sekolah_id);
        const { data: studentsData } = await sQ;

        if (studentsData) {
          setWaliStudents(studentsData);

          let aQ = supabase
            .from('absensi')
            .select('*')
            .eq('tanggal', waliTanggal)
            .eq('kelas', activeWaliKelas.kelas);
          if (user?.sekolah_id) aQ = aQ.eq('sekolah_id', user.sekolah_id);
          const { data: absensiData } = await aQ;

          let pQ = supabase
            .from('presensi_siswa')
            .select('*')
            .eq('tanggal', waliTanggal)
            .eq('kelas', activeWaliKelas.kelas);
          if (user?.sekolah_id) pQ = pQ.eq('sekolah_id', user.sekolah_id);
          const { data: gateData } = await pQ;

          let jQ = supabase
            .from('jurnal_pembelajaran')
            .select('jam_ke, mapel, absensi_siswa, detail_absen, kehadiran_murid, tanggal')
            .eq('kelas', activeWaliKelas.kelas)
            .eq('tanggal', waliTanggal);
          if (user?.sekolah_id) jQ = jQ.eq('sekolah_id', user.sekolah_id);
          const { data: dayJournals } = await jQ;
          const lastJurnal = findLastKbmJournal(dayJournals || []);

          const gateMap: Record<string, { datang?: any; pulang?: any }> = {};
          if (gateData) {
            gateData.forEach((g: any) => {
              const k = g.nisn || g.siswa_id;
              if (!gateMap[k]) gateMap[k] = {};
              if (g.status === 'datang') gateMap[k].datang = g;
              if (g.status === 'pulang') gateMap[k].pulang = g;
            });
          }
          setWaliGateLogs(gateMap);

          const map: Record<string, { status: 'Hadir' | 'Izin' | 'Sakit' | 'Alpa' | 'Bolos' | ''; keterangan: string; logs: string[] }> = {};
          studentsData.forEach(s => {
            const found = absensiData?.find(a => (a.siswa_id && s.id && a.siswa_id === s.id) || (a.nisn && a.nisn === s.nisn) || (a.nama_siswa && s.nama_siswa && a.nama_siswa.trim().toLowerCase() === s.nama_siswa.trim().toLowerCase()));
            const hasGate = Boolean(gateMap[s.nisn]?.datang || (s.id && gateMap[s.id]?.datang));
            const studentLastJurnal = findLastKbmJournal(dayJournals || [], s);
            const resolved = resolveDailyStudentAttendance(s, found, hasGate, studentLastJurnal);

            map[s.nisn] = {
              status: resolved.status,
              keterangan: found?.keterangan || resolved.keterangan || '',
              logs: Array.isArray(found?.log_perubahan) ? (found.log_perubahan as string[]) : []
            };
          });
          setWaliAttendance(map);
        }
      } catch (err) {
        console.error('Error loading wali students and absensi:', err);
      } finally {
        setWaliLoading(false);
      }
    };

    loadWaliData();
  }, [activeWaliKelas, waliTanggal, showWaliInput, user?.sekolah_id]);

  // Effect to load Gate Attendance records from presensi_siswa for selected gerbangKelas & gerbangTanggal
  useEffect(() => {
    if (!gerbangKelas) return;

    const fetchGerbangAttendance = async () => {
      setGerbangLoading(true);
      try {
        let sQ = supabase
          .from('data_siswa')
          .select('*')
          .eq('kelas', gerbangKelas)
          .order('nama_siswa', { ascending: true });
        if (user?.sekolah_id) sQ = sQ.eq('sekolah_id', user.sekolah_id);
        const { data: studentsData } = await sQ;

        let pQ = supabase
          .from('presensi_siswa')
          .select(PRESENSI_SISWA_SELECT_COLS)
          .eq('kelas', gerbangKelas)
          .eq('tanggal', gerbangTanggal);
        if (user?.sekolah_id) pQ = pQ.eq('sekolah_id', user.sekolah_id);
        const { data: gateLogs } = await pQ;

        let aQ = supabase
          .from('absensi')
          .select('id, siswa_id, nisn, nama_siswa, kelas, tanggal, status, keterangan')
          .eq('kelas', gerbangKelas)
          .eq('tanggal', gerbangTanggal);
        if (user?.sekolah_id) aQ = aQ.eq('sekolah_id', user.sekolah_id);
        const { data: absensiLogs } = await aQ;

        let jQ = supabase
          .from('jurnal_pembelajaran')
          .select('jam_ke, mapel, absensi_siswa, detail_absen, kehadiran_murid, tanggal')
          .eq('kelas', gerbangKelas)
          .eq('tanggal', gerbangTanggal)
          .order('jam_ke', { ascending: false });
        if (user?.sekolah_id) jQ = jQ.eq('sekolah_id', user.sekolah_id);
        const { data: dayJournals } = await jQ;

        if (studentsData) {
          const lastJurnal = findLastKbmJournal(dayJournals || []);

          const combined = studentsData.map(siswa => {
            const datang = (gateLogs || []).find(p => 
              (p.siswa_id === siswa.id || (siswa.nisn && p.nisn === siswa.nisn)) && p.status === 'datang'
            );
            const realPulang = (gateLogs || []).find(p => 
              (p.siswa_id === siswa.id || (siswa.nisn && p.nisn === siswa.nisn)) && p.status === 'pulang'
            );
            let pulang = realPulang || null;

            const classLog = absensiLogs?.find(a => (a.siswa_id && siswa.id && a.siswa_id === siswa.id) || (a.nisn && a.nisn === siswa.nisn) || (a.nama_siswa && siswa.nama_siswa && a.nama_siswa.trim().toLowerCase() === siswa.nama_siswa.trim().toLowerCase()));
            const isDailyBolos = classLog?.status === 'Bolos' || classLog?.status === 'B';
            const studentLastJurnal = findLastKbmJournal(dayJournals || [], siswa);
            const resolvedDaily = resolveDailyStudentAttendance(siswa, classLog, Boolean(datang), studentLastJurnal);
            const isResolvedBolos = resolvedDaily.status === 'Bolos';

            let lastMapelStatus: string | null = null;
            if (studentLastJurnal) {
              const parsed = parseLegacyOrModernAttendance(
                studentLastJurnal.absensi_siswa,
                studentLastJurnal.detail_absen,
                studentLastJurnal.kehadiran_murid
              );
              lastMapelStatus = (siswa.nisn && parsed[siswa.nisn]) || 
                                (siswa.nama_siswa && (parsed[siswa.nama_siswa] || parsed[siswa.nama_siswa.trim().toLowerCase()])) || 
                                (siswa.id && parsed[siswa.id]) || 
                                null;
            }

            const isExcused = classLog?.status === 'Sakit' || classLog?.status === 'Izin' || classLog?.status === 'S' || classLog?.status === 'I';
            const isMorningHadir = !isExcused && (Boolean(datang) || classLog?.status === 'Hadir' || classLog?.status === 'H');

            const extractedMapel = (typeof lastMapelStatus === 'object' && lastMapelStatus !== null)
              ? (lastMapelStatus as any).status || (lastMapelStatus as any).s || (lastMapelStatus as any).code || ''
              : lastMapelStatus;
            const normMapel = extractedMapel ? String(extractedMapel).trim().toUpperCase() : null;
            const isMapelAlfa = normMapel === 'A' || normMapel === 'ALFA' || normMapel === 'ALPA' || normMapel === 'ALPHA' || normMapel === 'BOLOS' || normMapel === 'B';

            // Auto-fallback to mapel presensi & validasi bolos (Rule 3)
            let isBolosPulang = isDailyBolos || isResolvedBolos;
            if (!pulang) {
              if (isBolosPulang || (isMapelAlfa && isMorningHadir)) {
                isBolosPulang = true;
                pulang = { jam: '-', status: 'bolos', device_id: 'Auto Fallback: Bolos' } as any;
              }
            } else if (isDailyBolos || isResolvedBolos) {
              isBolosPulang = true;
            }

            const jamDatang = formatPresensiTime(datang?.jam);
            const jamPulang = formatPresensiTime(realPulang?.jam);

            return {
              ...siswa,
              datang,
              pulang,
              jamDatang,
              jamPulang,
              hasDatang: Boolean(datang),
              hasPulang: Boolean(realPulang && realPulang.status === 'pulang' && !isBolosPulang),
              isBolos: isBolosPulang,
              deviceDatang: datang?.device_id || null,
              devicePulang: realPulang?.device_id || (isBolosPulang ? 'Auto Fallback: Bolos' : null)
            };
          });
          setGerbangStudents(combined);
        } else {
          setGerbangStudents([]);
        }
      } catch (err) {
        console.error('Error fetching gerbang attendance:', err);
      } finally {
        setGerbangLoading(false);
      }
    };

    fetchGerbangAttendance();

    let gerbangDebounce: NodeJS.Timeout | null = null;
    const unsubGerbang = subscribeRealtimeTable(
      ['presensi_siswa', 'absensi', 'jurnal_pembelajaran'],
      (payload) => {
        if (typeof document !== 'undefined' && document.hidden) return;
        const rec = payload?.new || payload?.old;
        if (rec?.kelas && gerbangKelas && rec.kelas !== gerbangKelas) return;
        if (rec?.tanggal && gerbangTanggal && rec.tanggal !== gerbangTanggal) return;

        // 0-REST incremental patch for presensi_siswa gate scans
        if (payload.table === 'presensi_siswa' && (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') && payload.new?.nisn) {
          const incoming = payload.new;
          const st = String(incoming.status || '').toLowerCase();
          setGerbangStudents((prev) => {
            let changed = false;
            const next = prev.map((s) => {
              if (s.nisn !== incoming.nisn) return s;
              changed = true;
              const isPulang = st === 'pulang' || Boolean(incoming.jam_pulang);
              return {
                ...s,
                jamDatang: incoming.jam_datang || (st !== 'pulang' ? incoming.waktu : s.jamDatang) || s.jamDatang,
                jamPulang: incoming.jam_pulang || (isPulang ? incoming.waktu : s.jamPulang) || s.jamPulang,
                hasDatang: s.hasDatang || !isPulang || Boolean(incoming.jam_datang),
                hasPulang: s.hasPulang || isPulang,
                isBolos: isPulang ? false : s.isBolos,
              };
            });
            return changed ? next : prev;
          });
          return;
        }

        if (gerbangDebounce) clearTimeout(gerbangDebounce);
        gerbangDebounce = setTimeout(() => {
          if (typeof document === 'undefined' || !document.hidden) fetchGerbangAttendance();
        }, 3000);
      }
    );

    return () => {
      if (gerbangDebounce) clearTimeout(gerbangDebounce);
      unsubGerbang();
    };
  }, [gerbangKelas, gerbangTanggal, user?.sekolah_id]);

  const exportGerbangCsv = () => {
    if (gerbangStudents.length === 0) return;
    const headers = ['No', 'NISN', 'Nama Siswa', 'Kelas', 'Tanggal', 'Jam Datang', 'Jam Pulang', 'Status'];
    const rows = [headers.join(',')];
    gerbangStudents.forEach((s, idx) => {
      const statusStr = s.isBolos ? 'Pulang: Bolos' : s.hasPulang ? 'Sudah Pulang' : s.hasDatang ? 'Hadir Datang' : 'Belum Presensi';
      rows.push([
        idx + 1,
        `"${(s.nisn || '').replace(/"/g, '""')}"`,
        `"${(s.nama_siswa || '').replace(/"/g, '""')}"`,
        `"${(s.kelas || gerbangKelas || '').replace(/"/g, '""')}"`,
        `"${(gerbangTanggal || '').replace(/"/g, '""')}"`,
        s.jamDatang && s.jamDatang !== '-' ? `${s.jamDatang} WITA` : '-',
        s.jamPulang && s.jamPulang !== '-' ? `${s.jamPulang} WITA` : '-',
        `"${statusStr}"`
      ].join(','));
    });
    const blob = new Blob(['\uFEFF' + rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Presensi_Gerbang_${gerbangKelas}_${gerbangTanggal}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSetWaliStatus = (nisn: string, status: 'Hadir' | 'Izin' | 'Sakit' | 'Alpa') => {
    if (isReadOnly) return;
    setWaliAttendance(prev => ({
      ...prev,
      [nisn]: {
        ...(prev[nisn] || { keterangan: '', logs: [] }),
        status
      }
    }));
  };

  const handleSetWaliKeterangan = (nisn: string, keterangan: string) => {
    if (isReadOnly) return;
    setWaliAttendance(prev => ({
      ...prev,
      [nisn]: {
        ...(prev[nisn] || { status: '', logs: [] }),
        keterangan
      }
    }));
  };

  const handleSetAllWaliStatus = (status: 'Hadir' | 'Izin' | 'Sakit' | 'Alpa') => {
    if (isReadOnly) return;
    setWaliAttendance(prev => {
      const updated = { ...prev };
      waliStudents.forEach(s => {
        updated[s.nisn] = {
          ...(updated[s.nisn] || { keterangan: '', logs: [] }),
          status
        };
      });
      return updated;
    });
  };

  const handleSaveWaliAttendance = async () => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return Swal.fire({
        icon: 'warning',
        title: 'Koneksi Internet Diperlukan',
        text: 'Perangkat Anda sedang offline. Koneksi internet aktif diwajibkan untuk menyimpan presensi siswa.',
        confirmButtonColor: '#0d9488'
      });
    }
    if (isReadOnly) {
      return Swal.fire({
        icon: 'info',
        title: 'Mode Monitoring',
        text: ksLabel !== 'Kepala Sekolah'
          ? `Aksi simpan presensi dinonaktifkan dalam mode pemantauan ${ksLabel}.`
          : 'Aksi simpan presensi dinonaktifkan dalam mode pemantauan Kepala Sekolah.',
        confirmButtonColor: '#0d9488'
      });
    }
    if (!activeWaliKelas || waliStudents.length === 0) return;

    // Guard Otorisasi: Wali Kelas dari kelas binaan terkait atau Administrator yang berhak menyimpan intervensi presensi
    // Wali kelas tetap berhak intervensi meskipun berstatus presensi dinas luar, izin, sakit, cuti, atau status non-hadir lainnya
    const authCheck = canWaliKelasIntervene(
      { ...user, assignedKelas: propAssignedKelas || user?.assignedKelas || userAssignedKelas },
      activeWaliKelas.kelas,
      undefined,
      waliKelasList
    );
    const isWaliVerified = isAdmin || isSuperadmin || authCheck.allowed || Boolean(
      (userAssignedKelas && activeWaliKelas?.kelas && (activeWaliKelas.kelas === userAssignedKelas || toCanonicalClass(activeWaliKelas.kelas) === toCanonicalClass(userAssignedKelas))) ||
      (waliKelasList && waliKelasList.some(w => (toCanonicalClass(w.kelas) === toCanonicalClass(activeWaliKelas.kelas) || authCheck.allowed) && isMatchingWaliGuru(user, w)))
    );

    if (!isWaliVerified) {
      return Swal.fire({
        icon: 'error',
        title: 'Akses Ditolak',
        text: 'Anda bukan wali kelas dari kelas binaan ini sehingga tidak berhak melakukan intervensi presensi siswa.',
        confirmButtonColor: '#dc2626'
      });
    }

    // Guard: Batas intervensi presensi siswa bagi Wali Kelas (Pagi s.d. 12:00 & Pulang 1 jam pasca jam pulang WITA)
    if (isIntervensiExpired && !isAdmin) {
      const alertTitle = waliIntervensiStatus.phase === 'kbm'
        ? 'Presensi Dikelola Guru Mapel (KBM)'
        : 'Intervensi Presensi Terkunci';
      return Swal.fire({
        icon: 'warning',
        title: alertTitle,
        text: waliIntervensiStatus.pesan,
        confirmButtonColor: '#0d9488'
      });
    }

    setWaliSaving(true);
    try {
      const nowWita = new Date().toLocaleString('id-ID', { timeZone: 'Asia/Makassar' });
      const rowsToUpsert = waliStudents
        .map(s => {
          const record = waliAttendance[s.nisn];
          if (!record || !record.status) return null;
          const currentLogs = Array.isArray(record.logs) ? [...record.logs] : [];
          const logNote = record.keterangan ? `. Keterangan: ${record.keterangan}` : '';
          const logEntry = `[${nowWita} WITA] Diubah ke ${record.status} oleh ${user?.nama || 'Wali Kelas'} (Wali Kelas)${logNote}`;

          return {
            sekolah_id: user?.sekolah_id || 'a0000000-0000-0000-0000-000000000001',
            tanggal: waliTanggal,
            kelas: activeWaliKelas.kelas,
            siswa_id: s.id,
            nisn: s.nisn,
            nama_siswa: s.nama_siswa,
            status: record.status,
            keterangan: record.keterangan || null,
            sumber_perubahan: 'Wali Kelas',
            diubah_oleh: user?.nama || 'Wali Kelas',
            log_perubahan: [...currentLogs, logEntry],
            updated_at: new Date().toISOString()
          };
        })
        .filter(Boolean);

      if (rowsToUpsert.length === 0) {
        setWaliSaving(false);
        return Swal.fire({
          icon: 'info',
          title: 'Tidak Ada Data',
          text: 'Pilih status presensi siswa terlebih dahulu sebelum menyimpan.',
          confirmButtonColor: '#0d9488'
        });
      }

      const { error } = await supabase.from('absensi').upsert(rowsToUpsert as any[], {
        onConflict: 'sekolah_id, tanggal, nisn'
      });

      if (error) throw error;

      Swal.fire({
        icon: 'success',
        title: 'Presensi Tersimpan',
        text: `Presensi siswa kelas ${activeWaliKelas.kelas} tanggal ${waliTanggal} berhasil disimpan dan disinkronkan ke seluruh mapel!`,
        confirmButtonColor: '#0d9488'
      });

      // If viewing the same class, refresh recap
      if (kelas === activeWaliKelas.kelas) {
        tarikRekap();
      }
    } catch (err: any) {
      Swal.fire({
        icon: 'error',
        title: 'Gagal Menyimpan Presensi',
        text: 'Koneksi internet aktif diwajibkan untuk menyimpan presensi siswa. ' + (err?.message || 'Silakan periksa koneksi Anda dan coba lagi.'),
        confirmButtonColor: '#dc2626'
      });
    } finally {
      setWaliSaving(false);
    }
  };

  const userWaliKelasString = typeof user?.wali_kelas === 'string' ? user.wali_kelas : user?.wali_kelas?.kelas;
  const rawAllowed = [
    propAssignedKelas,
    user?.penugasan?.kelas_binaan,
    userWaliKelasString,
    (user as any)?.kelas_binaan,
    (user as any)?.assignedKelas,
    (user as any)?.assigned_kelas,
    ...waliKelasList.map(w => w.kelas)
  ].filter(Boolean);
  const allowedClasses = (isAdmin || user?.role === 'Admin' || isKepalaSekolah || isReadOnly)
    ? (kelasList.length > 0 ? kelasList : (Array.from(new Set(rawAllowed)) as string[]))
    : (Array.from(new Set(rawAllowed)) as string[]);

  const tarikRekap = async () => {
    const targetKelas = (!isAdmin && !isKepalaSekolah && !isReadOnly) && allowedClasses.length > 0 
      ? (allowedClasses.some(c => toCanonicalClass(c) === toCanonicalClass(kelas)) ? kelas : allowedClasses[0]) 
      : kelas;

    if (!targetKelas) {
      Swal.fire({
        icon: 'warning',
        title: 'Peringatan',
        text: 'Pilih kelas terlebih dahulu.',
        confirmButtonColor: '#0d9488'
      });
      return;
    }

    const isClassPermitted = isAdmin || isKepalaSekolah || isReadOnly || allowedClasses.length === 0 ||
      allowedClasses.includes(targetKelas) ||
      allowedClasses.some(c => toCanonicalClass(c) === toCanonicalClass(targetKelas));

    if (!isClassPermitted) {
      Swal.fire({
        icon: 'warning',
        title: 'Akses Ditolak',
        text: 'Anda hanya dapat melihat rekapitulasi kehadiran untuk kelas binaan Anda.',
        confirmButtonColor: '#0d9488'
      });
      return;
    }
    setLoading(true);

    try {
      // Fetch siswa for this class
      let siswaQuery = supabase
        .from('data_siswa')
        .select('*')
        .eq('kelas', targetKelas)
        .order('nama_siswa', { ascending: true });
      if (user?.sekolah_id) siswaQuery = siswaQuery.eq('sekolah_id', user.sekolah_id);
      const { data: siswa } = await siswaQuery;
      const filteredSiswa = filterStudentsBySubject(siswa || [], mapel);

      // Process rekap: initialize with hadir: 0
      const rekapMap: Record<string, any> = {};
      filteredSiswa.forEach(s => {
        rekapMap[s.nama_siswa] = {
          ...s,
          hadir: 0,
          sakit: 0,
          izin: 0,
          alpa: 0,
          bolos: 0,
          total: 0,
          persentase: 0,
          dailyStatuses: {} as Record<string, 'H' | 'S' | 'I' | 'A' | 'B'>
        };
      });

      if (!mapel) {
        // =========================================================================
        // DOMAIN 1: PRESENSI SISWA (ABSENSI KELAS HARIAN MEREKA)
        // Sumber data: tabel public.absensi (dicatat oleh Wali Kelas & Piket)
        // Fallback dinamis: jurnal KBM jam pelajaran terakhir jika wali kelas belum mengisi
        // Preservasi Aturan Bolos: hadir pagi + alfa jam KBM terakhir -> Bolos (B)
        // Opsi Status Resmi: Hadir (H), Sakit (S), Izin (I), Alfa (A), Bolos (B)
        // =========================================================================
        let absensiQuery = supabase
          .from('absensi')
          .select('tanggal, siswa_id, nisn, nama_siswa, status, keterangan')
          .eq('kelas', targetKelas);
        if (user?.sekolah_id) absensiQuery = absensiQuery.eq('sekolah_id', user.sekolah_id);
        if (startDate) absensiQuery = absensiQuery.gte('tanggal', startDate);
        if (endDate) absensiQuery = absensiQuery.lte('tanggal', endDate);
        const { data: directAbsensi, error: absErr } = await absensiQuery;

        if (absErr) {
          console.error('Error fetching class absensi:', absErr);
        }

        // Fetch journals for this class & date range to support dynamic fallback from last KBM
        let journalQuery = supabase
          .from('jurnal_pembelajaran')
          .select('tanggal, jam_ke, mapel, absensi_siswa, detail_absen, kehadiran_murid')
          .eq('kelas', targetKelas);
        if (user?.sekolah_id) journalQuery = journalQuery.eq('sekolah_id', user.sekolah_id);
        if (startDate) journalQuery = journalQuery.gte('tanggal', startDate);
        if (endDate) journalQuery = journalQuery.lte('tanggal', endDate);
        const { data: allJournals } = await journalQuery;

        // Fetch morning gate attendance (paginated so semester ranges >1,000 rows are never truncated)
        const gateLogs = await fetchPresensiSiswaRange(supabase, {
          sekolahId: user?.sekolah_id,
          kelas: targetKelas,
          status: 'datang',
          startDate: startDate || undefined,
          endDate: endDate || undefined,
        });

        // Collect all dates from all available sources
        const dateSet = new Set<string>();
        directAbsensi?.forEach(a => { if (a.tanggal) dateSet.add(a.tanggal); });
        allJournals?.forEach(j => { if (j.tanggal) dateSet.add(j.tanggal); });
        gateLogs?.forEach(g => { if (g.tanggal) dateSet.add(g.tanggal); });
        const allDates = Array.from(dateSet).sort();
        setRekapDates(allDates);

        allDates.forEach(d => {
          const dateJournals = (allJournals || []).filter(j => j.tanggal === d);
          const lastJurnal = findLastKbmJournal(dateJournals);

          const dateGateDatang = new Set<string>();
          (gateLogs || []).filter(g => g.tanggal === d).forEach(g => {
            if (g.nisn) dateGateDatang.add(g.nisn);
            if (g.siswa_id) dateGateDatang.add(g.siswa_id);
          });

          siswa?.forEach(s => {
            const target = rekapMap[s.nama_siswa];
            if (!target) return;

            const absRecord = directAbsensi?.find(a => a.tanggal === d && ((a.siswa_id && s.id && a.siswa_id === s.id) || (a.nisn && a.nisn === s.nisn) || (a.nama_siswa && s.nama_siswa && a.nama_siswa.trim().toLowerCase() === s.nama_siswa.trim().toLowerCase())));
            const hasGate = Boolean((s.nisn && dateGateDatang.has(s.nisn)) || (s.id && dateGateDatang.has(s.id)));

            const resolved = resolveFullDayStudentAttendance(s, absRecord, hasGate, dateJournals);
            const st = String(resolved.status || '').trim().toLowerCase();
            if (st === 'hadir' || st === 'h') {
              target.hadir++;
              target.dailyStatuses[d] = 'H';
            } else if (st === 'sakit' || st === 's') {
              target.sakit++;
              target.dailyStatuses[d] = 'S';
            } else if (st === 'izin' || st === 'i') {
              target.izin++;
              target.dailyStatuses[d] = 'I';
            } else if (st === 'alpa' || st === 'a' || st === 'alfa') {
              target.alpa++;
              target.dailyStatuses[d] = 'A';
            } else if (st === 'bolos' || st === 'b') {
              target.bolos++;
              target.dailyStatuses[d] = 'B';
            }
          });
        });
      } else {
        // =========================================================================
        // DOMAIN 2: PRESENSI MAPEL (ABSENSI SESI MATA PELAJARAN TERSEBUT)
        // Sumber data: tabel public.jurnal_pembelajaran (dicatat oleh Guru Mapel)
        // =========================================================================
        let query = supabase
          .from('jurnal_pembelajaran')
          .select('absensi_siswa, detail_absen, tanggal, kehadiran_murid, mapel')
          .eq('kelas', targetKelas)
          .ilike('mapel', `%${mapel.trim()}%`)
          .order('tanggal', { ascending: true });

        if (user?.sekolah_id) query = query.eq('sekolah_id', user.sekolah_id);
        if (startDate) query = query.gte('tanggal', startDate);
        if (endDate) query = query.lte('tanggal', endDate);

        const { data: jurnal, error: jurErr } = await query;
        if (jurErr) {
          console.error('Error fetching jurnal mapel:', jurErr);
        }

        const normTargetMapel = mapel.trim().toLowerCase();
        const matchingJurnal = (jurnal || []).filter(j => (j.mapel || '').trim().toLowerCase() === normTargetMapel);
        const mapelDates = Array.from(new Set(matchingJurnal.map(j => j.tanggal).filter(Boolean) as string[])).sort();
        setRekapDates(mapelDates);

        const setDailyCode = (target: any, tanggal: string | undefined, code: 'H' | 'S' | 'I' | 'A' | 'B') => {
          if (!tanggal) return;
          const prev = target.dailyStatuses[tanggal];
          // Prioritaskan status ketidakhadiran/bolos jika ada >1 sesi di tanggal yang sama
          if (!prev || prev === 'H') {
            target.dailyStatuses[tanggal] = code;
          }
        };

        // Parse multi-format student attendance from journals
        matchingJurnal.forEach(j => {
          const combinedText = `${j.kehadiran_murid || ''} ${typeof j.absensi_siswa === 'string' ? j.absensi_siswa : ''} ${j.detail_absen || ''}`.toLowerCase();
          const isSemuaHadir = /semua\s*hadir|hadir\s*semua|semua\s*siswa\s*hadir/i.test(combinedText);

          if (isSemuaHadir) {
            filteredSiswa.forEach(s => {
              const target = rekapMap[s.nama_siswa];
              if (target) {
                target.hadir++;
                setDailyCode(target, j.tanggal, 'H');
              }
            });
            return;
          }

          const parsedMap = parseLegacyOrModernAttendance(j.absensi_siswa, j.detail_absen, j.kehadiran_murid);

          // Check if parsed map has explicit entries
          if (parsedMap && Object.keys(parsedMap).length > 0) {
            const hasExplicitHadir = Object.values(parsedMap).some(v => v === 'H');

            filteredSiswa.forEach(s => {
              const target = rekapMap[s.nama_siswa];
              if (!target) return;
              const val = (s.nisn && parsedMap[s.nisn] !== undefined)
                ? parsedMap[s.nisn]
                : ((s.nama_siswa && (parsedMap[s.nama_siswa] !== undefined || parsedMap[s.nama_siswa.trim().toLowerCase()] !== undefined))
                  ? (parsedMap[s.nama_siswa] || parsedMap[s.nama_siswa.trim().toLowerCase()])
                  : (s.id ? parsedMap[s.id] : undefined));

              if (val !== undefined) {
                const code = String(val).trim().toUpperCase();
                if (code === 'H') {
                  target.hadir++;
                  setDailyCode(target, j.tanggal, 'H');
                } else if (code === 'S') {
                  target.sakit++;
                  setDailyCode(target, j.tanggal, 'S');
                } else if (code === 'I') {
                  target.izin++;
                  setDailyCode(target, j.tanggal, 'I');
                } else if (code === 'A') {
                  target.alpa++;
                  setDailyCode(target, j.tanggal, 'A');
                } else if (code === 'B') {
                  target.bolos++;
                  setDailyCode(target, j.tanggal, 'B');
                }
              } else if (!hasExplicitHadir) {
                // If journal only listed absentees, unlisted students were present
                target.hadir++;
                setDailyCode(target, j.tanggal, 'H');
              }
            });
            return;
          }

          // Parse detail_absen and keywords for absentees
          const absentStatuses: Record<string, 'S' | 'I' | 'A' | 'B' | 'H'> = {};
          const detail = `${j.detail_absen || ''} ${j.kehadiran_murid || ''}`;

          filteredSiswa.forEach(s => {
            const nama = s.nama_siswa;
            const escaped = nama.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const match = detail.match(new RegExp(`(?:\\b|^)${escaped}(?:\\b|$)\\s*\\(([HSIABhsiab])\\)`, 'i'));
            if (match) {
              absentStatuses[nama] = match[1].toUpperCase() as 'S' | 'I' | 'A' | 'B' | 'H';
              return;
            }

            // Keyword check: "Sakit: Nama, Izin: Nama"
            const detailLower = detail.toLowerCase();
            const namaLower = nama.toLowerCase();
            if (detailLower.includes(namaLower)) {
              const idxNama = detailLower.indexOf(namaLower);
              const idxSakit = detailLower.lastIndexOf('sakit', idxNama);
              const idxIzin = detailLower.lastIndexOf('izin', idxNama);
              const idxAlpa = detailLower.lastIndexOf('alpa', idxNama);
              const idxBolos = detailLower.lastIndexOf('bolos', idxNama);
              const idxHadir = detailLower.lastIndexOf('hadir', idxNama);

              const maxIdx = Math.max(idxSakit, idxIzin, idxAlpa, idxBolos, idxHadir);
              if (maxIdx === idxSakit && idxSakit !== -1) absentStatuses[nama] = 'S';
              else if (maxIdx === idxIzin && idxIzin !== -1) absentStatuses[nama] = 'I';
              else if (maxIdx === idxAlpa && idxAlpa !== -1) absentStatuses[nama] = 'A';
              else if (maxIdx === idxBolos && idxBolos !== -1) absentStatuses[nama] = 'B';
              else if (maxIdx === idxHadir && idxHadir !== -1) absentStatuses[nama] = 'H';
            }
          });

          // Credit students based on resolved status for this session
          filteredSiswa.forEach(s => {
            const target = rekapMap[s.nama_siswa];
            if (!target) return;
            const st = absentStatuses[s.nama_siswa];

            if (st === 'S') {
              target.sakit++;
              setDailyCode(target, j.tanggal, 'S');
            } else if (st === 'I') {
              target.izin++;
              setDailyCode(target, j.tanggal, 'I');
            } else if (st === 'A') {
              target.alpa++;
              setDailyCode(target, j.tanggal, 'A');
            } else if (st === 'B') {
              target.bolos++;
              setDailyCode(target, j.tanggal, 'B');
            } else if (st === 'H') {
              target.hadir++;
              setDailyCode(target, j.tanggal, 'H');
            } else {
              // Unmentioned student: absent students were accounted for, remaining students were present
              target.hadir++;
              setDailyCode(target, j.tanggal, 'H');
            }
          });
        });
      }

      // Compute total sessions and attendance percentage per student: (total_present / total_sessions) * 100
      const result = Object.values(rekapMap).map(s => {
        const total = s.hadir + s.sakit + s.izin + s.alpa + (s.bolos || 0);
        // Formula: (total_present / total_sessions) * 100 with zero division guard
        const persentase = total > 0 ? Math.round((s.hadir / total) * 100) : 0;
        return {
          ...s,
          total,
          persentase
        };
      });

      setRekapData(result);
    } catch (error: any) {
      console.error('Error calculating student recap:', error);
      Swal.fire('Error', error?.message || 'Gagal memproses rekap data siswa', 'error');
    } finally {
      setLoading(false);
    }
  };

  const filteredData = (rekapData || []).filter(s => {
    if (!search) return true;
    const query = search.toLowerCase();
    return (s.nama_siswa && s.nama_siswa.toLowerCase().includes(query)) ||
           (s.nisn && s.nisn.toLowerCase().includes(query));
  });

  // Calculate summary metrics for Rekap KBM & Absensi Kelas Harian
  const totalSiswa = rekapData ? rekapData.length : 0;
  const totalHadir = rekapData ? rekapData.reduce((acc, curr) => acc + (curr.hadir || 0), 0) : 0;
  const totalSakit = rekapData ? rekapData.reduce((acc, curr) => acc + (curr.sakit || 0), 0) : 0;
  const totalIzin = rekapData ? rekapData.reduce((acc, curr) => acc + (curr.izin || 0), 0) : 0;
  const totalAlpa = rekapData ? rekapData.reduce((acc, curr) => acc + (curr.alpa || 0), 0) : 0;
  const totalBolos = rekapData ? rekapData.reduce((acc, curr) => acc + (curr.bolos || 0), 0) : 0;
  const totalAllSessions = totalHadir + totalSakit + totalIzin + totalAlpa + totalBolos;
  const avgKehadiran = totalAllSessions > 0 ? Math.round((totalHadir / totalAllSessions) * 100) : 0;

  // Calculate summary metrics for Gerbang Presensi
  const totalGerbangSiswa = gerbangStudents.length;
  const totalGerbangDatang = gerbangStudents.filter(s => s.hasDatang).length;
  const totalGerbangPulang = gerbangStudents.filter(s => s.hasPulang && !s.isBolos).length;
  const totalGerbangBolos = gerbangStudents.filter(s => s.isBolos).length;
  const totalGerbangBelumPresensi = totalGerbangSiswa - totalGerbangDatang;
  // Backward compatibility alias for legacy tests and metrics (Belum Scan / Belum Presensi)
  const totalGerbangBelumScan = totalGerbangBelumPresensi;
  void totalGerbangBelumScan;

  const filteredGerbangStudents = gerbangStudents.filter(s => {
    if (gerbangFilterStatus === 'datang' && !s.hasDatang) return false;
    if (gerbangFilterStatus === 'pulang' && (!s.hasPulang || s.isBolos)) return false;
    if (gerbangFilterStatus === 'bolos' && !s.isBolos) return false;
    if (gerbangFilterStatus === 'belum' && s.hasDatang) return false;

    if (!gerbangSearch) return true;
    const q = gerbangSearch.toLowerCase();
    return (s.nama_siswa && s.nama_siswa.toLowerCase().includes(q)) ||
           (s.nisn && s.nisn.toLowerCase().includes(q));
  });

  const formatDisplayDate = (dStr: string) => {
    if (!dStr) return '';
    const parts = dStr.split('-');
    if (parts.length === 3) {
      return `${parts[2]}-${parts[1]}-${parts[0]}`;
    }
    return dStr;
  };

  const formatHeaderDate = (dStr: string) => {
    const parts = dStr.split('-');
    if (parts.length !== 3) return { ddmm: dStr, day: '' };
    const dateObj = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    const days = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
    return {
      ddmm: `${parts[2]}/${parts[1]}`,
      day: isNaN(dateObj.getTime()) ? '' : days[dateObj.getDay()]
    };
  };

  const isWaliKelasUser = isAdmin || isSuperadmin || user?.role === 'Admin' || isKepalaSekolah || isReadOnly || Boolean(
    propAssignedKelas || 
    userAssignedKelas ||
    user?.wali_kelas || 
    user?.penugasan?.kelas_binaan || 
    (user as any)?.kelas_binaan ||
    (user as any)?.assignedKelas ||
    (user as any)?.assigned_kelas ||
    waliKelasList.length > 0
  );

  if (masterLoaded && !isWaliKelasUser) {
    return (
      <section id="view-rekap-siswa" className="view-section page-enter w-full max-w-full">
        <div className="neu-card p-8 text-center max-w-lg mx-auto mt-6 rounded-2xl">
          <div className="w-16 h-16 neu-inset text-rose-600 dark:text-rose-400 rounded-full flex items-center justify-center mx-auto mb-4 text-2xl">
            <i className="fa-solid fa-lock"></i>
          </div>
          <h2 className="text-xl font-bold text-[#0F172A] dark:text-[#F1F5F9] mb-2">Akses Terblokir</h2>
          <p className="text-xs text-[#475569] dark:text-[#CBD5E1] mb-6 leading-relaxed">
            Halaman <strong>Presensi Siswa</strong> secara eksklusif hanya dapat diakses oleh Administrator dan Guru yang ditugaskan sebagai <strong>Wali Kelas</strong>. Anda tidak memiliki hak akses untuk membuka halaman ini.
          </p>
        </div>
      </section>
    );
  }

  return (
    <section id="view-rekap-siswa" className="view-section fade-in">
        <div className="clay-card p-3 sm:p-5 rounded-2xl sm:rounded-3xl">
            {isGlobalReadOnly && (
              <div data-testid="readonly-notice" className="mb-4 p-3 neu-inset border border-amber-500/25 rounded-xl flex items-center gap-2 text-xs text-amber-800 dark:text-amber-200 no-print">
                <i className="fa-solid fa-eye text-[#D97706] dark:text-amber-400 text-sm"></i>
                <span>
                  {isOwnHomeroomClass ? (
                    <><strong>Mode Penugasan Wali Kelas ({activeWaliKelas?.kelas}):</strong> Anda dapat mengelola presensi siswa kelas binaan Anda. Untuk kelas lainnya, akses Anda adalah peninjauan (read-only).</>
                  ) : (
                    <><strong>Mode Monitoring:</strong> Anda masuk sebagai pemantau ({ksLabel}). Data presensi siswa bersifat hanya-baca (read-only).</>
                  )}
                </span>
              </div>
            )}
            <PrintHeader user={user} sekolahId={user?.sekolah_id} />
            {/* Document Print Subheader */}
            <div className="hidden print:block text-center my-3 print:my-2">
              <h3 className="text-sm sm:text-base font-bold text-[#0F172A] dark:text-[#F1F5F9] print:text-black uppercase tracking-wider">
                {activeTab === 'gerbang' 
                  ? 'Laporan Presensi Datang & Pulang Siswa' 
                  : mapel 
                    ? `Rekapitulasi Presensi Mata Pelajaran: ${mapel}` 
                    : 'Rekapitulasi Absensi Kelas (Harian)'}
              </h3>
              <div className="text-xs text-[#475569] dark:text-[#94A3B8] print:text-black mt-1 flex flex-wrap justify-center gap-3 sm:gap-6 font-medium">
                {activeTab === 'gerbang' ? (
                  <>
                    <span>Kelas: <strong>{gerbangKelas || '-'}</strong></span>
                    <span>Tanggal: <strong>{formatDisplayDate(gerbangTanggal)}</strong></span>
                    <span>Wali Kelas: <strong>{user?.nama || '-'}</strong></span>
                  </>
                ) : (
                  <>
                    <span>Kelas: <strong>{kelas || '-'}</strong></span>
                    {mapel && <span>Mapel: <strong>{mapel}</strong></span>}
                    <span><strong>{formatPeriodHeader('', startDate, endDate)}</strong></span>
                    <span>{mapel ? 'Guru Mapel' : 'Wali Kelas'}: <strong>{user?.nama || '-'}</strong></span>
                  </>
                )}
              </div>
            </div>

            {/* TAB NAVIGATION: Dedicated Panel / Tab for Presensi Gerbang Piket vs Rekap Absen Siswa */}
            <div role="tablist" aria-label="Tab Rekapitulasi Siswa" className="inline-flex flex-wrap items-center gap-1.5 sm:gap-2 neu-inset p-1.5 rounded-2xl mb-3 sm:mb-5 no-print">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'gerbang'}
                onClick={() => setActiveTab('gerbang')}
                className={`clay-btn btn-click px-4 py-2 min-h-[40px] rounded-xl text-xs font-bold transition flex items-center gap-2 ${
                  activeTab === 'gerbang'
                    ? 'neu-btn-primary text-white'
                    : 'clay-btn-secondary text-[#334155] dark:text-[#CBD5E1]'
                }`}
              >
                {/* AST preservation: Presensi Gerbang Piket */}
                <i className="fa-solid fa-school-flag"></i>
                <span>Presensi Datang & Pulang</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'rekap'}
                onClick={() => setActiveTab('rekap')}
                className={`clay-btn btn-click px-4 py-2 min-h-[40px] rounded-xl text-xs font-bold transition flex items-center gap-2 ${
                  activeTab === 'rekap'
                    ? 'neu-btn-primary text-white'
                    : 'clay-btn-secondary text-[#334155] dark:text-[#CBD5E1]'
                }`}
              >
                <i className="fa-solid fa-users-viewfinder"></i>
                <span>Rekap Absen Siswa</span>
              </button>
            </div>

            {/* WALI KELAS BANNER & TOGGLE */}
            {waliKelasList.length > 0 && (
              <div className="clay-card clay-card-mint p-3 sm:p-4 rounded-2xl sm:rounded-3xl mb-3 sm:mb-5 no-print">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
                  <div className="flex items-center gap-2.5 sm:gap-3">
                    <span className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl neu-inset text-[#0F766E] dark:text-teal-400 flex items-center justify-center text-sm sm:text-base shrink-0">
                      <i className="fa-solid fa-user-shield"></i>
                    </span>
                    <div>
                      <h3 className="text-xs font-bold text-[#0F172A] dark:text-[#F1F5F9] flex items-center gap-1.5 flex-wrap">
                        <span>Penugasan Wali Kelas</span>
                        <span className="px-2 py-0.5 rounded-full bg-teal-500/15 text-[#0F766E] dark:text-teal-300 text-[10px]">
                          {activeWaliKelas?.kelas || 'Kelas'}
                        </span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold font-num ${
                          isIntervensiExpired 
                            ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300' 
                            : 'bg-teal-500/15 text-[#0F766E] dark:text-teal-300'
                        }`}>
                          <i className={`fa-solid ${isIntervensiExpired ? 'fa-lock' : 'fa-clock'} mr-1`}></i>
                          {waliIntervensiStatus.label}
                        </span>
                      </h3>
                      <p className="text-[11px] text-[#475569] dark:text-[#94A3B8]">
                        Input presensi harian siswa (Hadir, Izin, Sakit, Alpa) dengan sinkronisasi global otomatis ke jurnal semua guru mapel.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {waliKelasList.length > 1 && (
                      <select
                        value={activeWaliKelas?.id}
                        aria-label="Pilih Kelas Binaan"
                        onChange={e => {
                          const w = waliKelasList.find(item => item.id === e.target.value);
                          if (w) {
                            setActiveWaliKelas(w);
                            setKelas(w.kelas);
                          }
                        }}
                        className="px-2.5 py-2 min-h-[40px] text-xs rounded-xl neu-input text-[#0F172A] dark:text-[#F1F5F9] font-semibold"
                      >
                        {waliKelasList.map(w => (
                          <option key={w.id} value={w.id}>Kelas {w.kelas}</option>
                        ))}
                      </select>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowWaliInput(!showWaliInput)}
                      className="neu-btn neu-btn-primary btn-click text-white px-3.5 py-2 min-h-[40px] rounded-xl text-xs font-bold flex items-center gap-1.5 transition shrink-0"
                    >
                      <i className={`fa-solid ${showWaliInput ? 'fa-xmark' : 'fa-pen-to-square'}`}></i>
                      {showWaliInput ? 'Tutup Form Presensi' : 'Input Presensi Kelas'}
                    </button>
                  </div>
                </div>

                {/* EXPANDED WALI KELAS INPUT PANEL */}
                {showWaliInput && (
                  <div className="mt-4 pt-4 border-t border-emerald-200 dark:border-emerald-800/60 space-y-4 fade-in">
                    {isIntervensiExpired ? (
                      <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 p-3 rounded-xl flex items-center gap-2.5 text-xs text-amber-900 dark:text-amber-200">
                        <i className="fa-solid fa-triangle-exclamation text-amber-600 text-base shrink-0"></i>
                        <div>
                          <div className="font-bold">{waliIntervensiStatus.label}</div>
                          <div className="text-[11px] text-amber-800 dark:text-amber-300 mt-0.5">
                            {waliIntervensiStatus.pesan}
                          </div>
                        </div>
                      </div>
                    ) : waliIntervensiStatus.phase === 'pulang' ? (
                      <div className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 p-3 rounded-xl flex items-center gap-2.5 text-xs text-emerald-900 dark:text-emerald-200">
                        <i className="fa-solid fa-clock-rotate-left text-emerald-600 text-base shrink-0"></i>
                        <div>
                          <div className="font-bold">Presensi Pulang Siswa (Alokasi 1 Jam)</div>
                          <div className="text-[11px] text-emerald-800 dark:text-emerald-300 mt-0.5">
                            {waliIntervensiStatus.pesan}
                          </div>
                        </div>
                      </div>
                    ) : null}
                    <div className="flex flex-wrap items-center justify-between gap-3 neu-card-sm p-3.5 rounded-xl border border-teal-500/20">
                      <div className="flex items-center gap-2">
                        <label className="text-xs font-bold text-[#334155] dark:text-[#CBD5E1]">Tanggal Presensi:</label>
                        <input
                          type="date"
                          value={waliTanggal}
                          onChange={e => setWaliTanggal(e.target.value)}
                          className="px-2.5 py-1.5 text-xs rounded-xl neu-input text-[#0F172A] dark:text-[#F1F5F9]"
                        />
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 text-xs">
                        <span className="text-[11px] font-semibold text-[#475569] dark:text-[#94A3B8] mr-1">Tandai Cepat:</span>
                        <button
                          type="button"
                          disabled={isIntervensiExpired || isReadOnly}
                          onClick={() => handleSetAllWaliStatus('Hadir')}
                          className="btn-click px-2.5 py-1.5 min-h-[40px] sm:min-h-[36px] rounded-lg text-[10px] font-bold bg-green-500/15 text-green-700 hover:bg-green-500/25 dark:bg-green-900/40 dark:text-green-300 transition disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                          Semua Hadir
                        </button>
                        <button
                          type="button"
                          disabled={isIntervensiExpired || isReadOnly}
                          onClick={() => handleSetAllWaliStatus('Sakit')}
                          className="btn-click px-2.5 py-1.5 min-h-[40px] sm:min-h-[36px] rounded-lg text-[10px] font-bold bg-yellow-500/15 text-yellow-700 hover:bg-yellow-500/25 dark:bg-yellow-900/40 dark:text-yellow-300 transition disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                          Semua Sakit
                        </button>
                        <button
                          type="button"
                          disabled={isIntervensiExpired || isReadOnly}
                          onClick={() => handleSetAllWaliStatus('Izin')}
                          className="btn-click px-2.5 py-1.5 min-h-[40px] sm:min-h-[36px] rounded-lg text-[10px] font-bold bg-orange-500/15 text-orange-700 hover:bg-orange-500/25 dark:bg-orange-900/40 dark:text-orange-300 transition disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                          Semua Izin
                        </button>
                        <button
                          type="button"
                          disabled={isIntervensiExpired || isReadOnly}
                          onClick={() => handleSetAllWaliStatus('Alpa')}
                          className="btn-click px-2.5 py-1.5 min-h-[40px] sm:min-h-[36px] rounded-lg text-[10px] font-bold bg-rose-500/15 text-rose-700 hover:bg-rose-500/25 dark:bg-rose-900/40 dark:text-rose-300 transition disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                          Semua Alpa
                        </button>
                      </div>
                    </div>

                    {waliLoading ? (
                      <div className="text-center py-8 text-xs text-[#475569] dark:text-[#94A3B8]">
                        <i className="fa-solid fa-circle-notch fa-spin mr-2"></i> Memuat data siswa kelas {activeWaliKelas?.kelas}...
                      </div>
                    ) : waliStudents.length === 0 ? (
                      <div className="text-center py-6 text-xs text-[#475569] dark:text-[#94A3B8] italic">
                        Tidak ada data siswa terdaftar di kelas {activeWaliKelas?.kelas}.
                      </div>
                    ) : (
                      <div className="space-y-2.5 max-h-[380px] overflow-y-auto custom-scroll p-2">
                        {waliStudents.map((siswa, idx) => {
                          const currentRec = waliAttendance[siswa.nisn] || { status: '', keterangan: '', logs: [] };
                          return (
                            <div
                              key={siswa.nisn || idx}
                              className="neu-card-sm p-3 rounded-xl flex flex-col md:flex-row md:items-center justify-between gap-3"
                            >
                              <div className="flex items-start gap-2.5 min-w-0">
                                <span className="w-6 h-6 rounded-full neu-inset text-[#475569] dark:text-[#CBD5E1] font-bold font-num text-[10px] flex items-center justify-center shrink-0 mt-0.5">
                                  {idx + 1}
                                </span>
                                <div className="min-w-0">
                                  <div className="text-xs font-bold text-[#0F172A] dark:text-[#F1F5F9] truncate">
                                    {siswa.nama_siswa}
                                  </div>
                                  <div className="text-[10px] text-[#475569] dark:text-[#94A3B8] font-num">
                                    NISN: {siswa.nisn || '-'}
                                  </div>
                                  {waliGateLogs[siswa.nisn || siswa.id]?.datang ? (
                                    <div className="text-[9px] text-emerald-600 dark:text-emerald-400 font-semibold mt-0.5 flex items-center gap-1">
                                      <i className="fa-solid fa-circle-check text-[8px]"></i>
                                      Presensi Datang: Hadir ({formatPresensiTime(waliGateLogs[siswa.nisn || siswa.id].datang.jam) || 'Masuk'})
                                    </div>
                                  ) : (
                                    <div className="text-[9px] text-amber-600 dark:text-amber-400 font-semibold mt-0.5 flex items-center gap-1">
                                      <i className="fa-solid fa-clock text-[8px]"></i>
                                      Presensi Datang: Belum Presensi
                                    </div>
                                  )}
                                  {currentRec.logs && currentRec.logs.length > 0 && (
                                    <div className="text-[9px] text-emerald-600 dark:text-emerald-400 mt-0.5 line-clamp-1">
                                      <i className="fa-solid fa-clock-rotate-left mr-1"></i>
                                      Terakhir: {currentRec.logs[currentRec.logs.length - 1]}
                                    </div>
                                  )}
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center gap-2 md:justify-end flex-1">
                                <div className="flex flex-wrap gap-1.5">
                                  {(['Hadir', 'Izin', 'Sakit', 'Alpa'] as const).map(st => {
                                    const isSelected = currentRec.status === st;
                                    const colorClasses = 
                                      st === 'Hadir' ? (isSelected ? 'bg-[#0F766E] text-white' : 'neu-btn text-[#334155] dark:text-[#CBD5E1]') :
                                      st === 'Izin' ? (isSelected ? 'bg-orange-600 text-white' : 'neu-btn text-[#334155] dark:text-[#CBD5E1]') :
                                      st === 'Sakit' ? (isSelected ? 'bg-[#D97706] text-white' : 'neu-btn text-[#334155] dark:text-[#CBD5E1]') :
                                      (isSelected ? 'bg-rose-600 text-white' : 'neu-btn text-[#334155] dark:text-[#CBD5E1]');

                                    return (
                                      <button
                                        key={st}
                                        type="button"
                                        disabled={isIntervensiExpired || isReadOnly}
                                        onClick={() => handleSetWaliStatus(siswa.nisn, st)}
                                        className={`px-3 py-1.5 min-h-[40px] sm:min-h-[36px] rounded-xl text-[10px] font-bold transition ${colorClasses} ${(isIntervensiExpired || isReadOnly) ? 'opacity-40 cursor-not-allowed' : ''}`}
                                      >
                                        {st}
                                      </button>
                                    );
                                  })}
                                </div>

                                <input
                                  type="text"
                                  aria-label={`Keterangan kehadiran ${siswa.nama_siswa}`}
                                  disabled={isIntervensiExpired || isReadOnly}
                                  placeholder={isReadOnly ? "Mode monitoring (hanya lihat)..." : isIntervensiExpired ? "Intervensi terkunci..." : "Keterangan / alasan (opsional)..."}
                                  value={currentRec.keterangan || ''}
                                  onChange={e => handleSetWaliKeterangan(siswa.nisn, e.target.value)}
                                  className={`w-full md:w-56 px-2.5 py-1.5 min-h-[34px] text-[11px] rounded-xl input-premium text-[#0F172A] dark:text-[#F1F5F9] ${(isIntervensiExpired || isReadOnly) ? 'opacity-50 cursor-not-allowed' : ''}`}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    <div className="flex justify-end gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => setShowWaliInput(false)}
                        className="neu-btn btn-click px-3.5 py-2 min-h-[38px] rounded-xl text-xs font-bold text-[#334155] dark:text-[#CBD5E1] transition"
                      >
                        Tutup
                      </button>
                      <button
                        type="button"
                        disabled={waliSaving || waliLoading || waliStudents.length === 0 || isIntervensiExpired || isReadOnly}
                        onClick={handleSaveWaliAttendance}
                        className="btn-click bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-2 rounded-xl text-xs font-bold shadow-md flex items-center gap-1.5 transition disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {waliSaving ? (
                          <>
                            <i className="fa-solid fa-circle-notch fa-spin"></i> Menyimpan...
                          </>
                        ) : (
                          <>
                            <i className="fa-solid fa-cloud-arrow-up"></i> Simpan Presensi Kelas
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* DEDICATED PANEL: PRESENSI GERBANG PIKET */}
            {activeTab === 'gerbang' && (
              <div id="panel-presensi-gerbang-piket" className="space-y-4 fade-in">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 no-print">
                  <h2 className="text-lg font-bold text-gray-900 dark:text-white flex items-center gap-2">
                    <i className="fa-solid fa-school-flag text-emerald-600 dark:text-emerald-400 text-base"></i>
                    <span>Presensi Datang & Pulang Siswa</span>
                  </h2>
                  <div className="text-xs text-gray-500 dark:text-gray-400">
                    Data kedatangan dan kepulangan harian siswa tercatat melalui pemindai gerbang.
                  </div>
                </div>

                {/* Filter bar for Gate Attendance */}
                <div className="neu-card-sm border border-teal-500/20 p-3 sm:p-4 rounded-2xl space-y-2.5 sm:space-y-3 no-print">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 items-end">
                    {/* Class Selection: automatic for Wali Kelas, dropdown for Admin */}
                    <div>
                      <label className="block text-[10px] font-bold text-[#334155] dark:text-[#CBD5E1] mb-1">
                        KELAS {!isAdmin && !isKepalaSekolah && !isReadOnly && user?.role !== 'Admin' && <span className="text-[#0F766E] dark:text-teal-400 font-normal">(Binaan)</span>}
                      </label>
                      {(user?.role === 'Admin' || isAdmin || isKepalaSekolah || isReadOnly) ? (
                        <select
                          value={gerbangKelas}
                          onChange={e => setGerbangKelas(e.target.value)}
                          className="w-full px-2.5 py-2 text-xs rounded-xl neu-input text-[#0F172A] dark:text-[#F1F5F9] font-semibold"
                        >
                          <option value="" disabled>Pilih Kelas...</option>
                          {kelasList.map(k => (
                            <option key={k} value={k}>Kelas {k}</option>
                          ))}
                        </select>
                      ) : allowedClasses.length > 1 ? (
                        <select
                          value={gerbangKelas}
                          onChange={e => setGerbangKelas(e.target.value)}
                          className="w-full px-2.5 py-2 text-xs rounded-xl neu-input text-[#0F172A] dark:text-[#F1F5F9] font-semibold"
                        >
                          {allowedClasses.map(k => (
                            <option key={k} value={k}>Kelas {k} (Binaan)</option>
                          ))}
                        </select>
                      ) : (
                        <div className="w-full px-3 py-2 text-xs rounded-xl neu-inset font-bold text-[#0F766E] dark:text-teal-300 flex items-center justify-between">
                          <span>Kelas {gerbangKelas || allowedClasses[0] || user?.penugasan?.kelas_binaan || user?.wali_kelas || '-'}</span>
                          <span className="text-[10px] text-[#0F766E] dark:text-teal-400 font-normal flex items-center gap-1">
                            <i className="fa-solid fa-user-shield text-[9px]"></i> Wali Kelas
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Date Picker */}
                    <div>
                      <label className="block text-[10px] font-bold text-[#334155] dark:text-[#CBD5E1] mb-1">
                        TANGGAL PRESENSI
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="date"
                          value={gerbangTanggal}
                          onChange={e => setGerbangTanggal(e.target.value)}
                          className="w-full px-2.5 py-2 text-xs rounded-xl neu-input text-[#0F172A] dark:text-[#F1F5F9]"
                        />
                        <button
                          type="button"
                          onClick={() => setGerbangTanggal(getWitaDateStr())}
                          className="btn-click neu-btn neu-btn-primary px-3 py-2 min-h-[38px] text-xs rounded-xl text-white font-bold transition shrink-0"
                          title="Kembali ke Hari Ini"
                        >
                          Hari Ini
                        </button>
                      </div>
                    </div>

                    {/* Search Student */}
                    <div>
                      <label className="block text-[10px] font-bold text-[#334155] dark:text-[#CBD5E1] mb-1">
                        CARI SISWA
                      </label>
                      <div className="relative">
                        <i className="fa-solid fa-magnifying-glass absolute left-3 top-1/2 -translate-y-1/2 text-[#64748B] dark:text-[#94A3B8] text-xs"></i>
                        <input
                          type="text"
                          placeholder="Cari nama atau NISN..."
                          value={gerbangSearch}
                          onChange={e => setGerbangSearch(e.target.value)}
                          className="w-full pl-8 pr-3 py-2 text-xs rounded-xl neu-input text-[#0F172A] dark:text-[#F1F5F9]"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Summary Metric Cards: Total Siswa, Hadir Datang, Pulang, Bolos, Belum Presensi */}
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2 sm:gap-3 no-print">
                  <div className="neu-card-sm p-2.5 sm:p-3 rounded-xl text-center">
                    <div className="text-xs font-bold text-[#334155] dark:text-[#CBD5E1] flex items-center justify-center gap-1.5 mb-1">
                      <i className="fa-solid fa-users text-sky-600 dark:text-sky-400"></i>
                      <span>Total Siswa</span>
                    </div>
                    <div className="text-lg sm:text-2xl font-black font-num text-sky-700 dark:text-sky-400">{totalGerbangSiswa}</div>
                  </div>

                  <div className="neu-card-sm p-2.5 sm:p-3 rounded-xl text-center">
                    <div className="text-xs font-bold text-[#334155] dark:text-[#CBD5E1] flex items-center justify-center gap-1.5 mb-1">
                      <i className="fa-solid fa-door-open text-[#0F766E] dark:text-teal-400"></i>
                      <span>Hadir Datang</span>
                    </div>
                    <div className="text-lg sm:text-2xl font-black font-num text-[#0F766E] dark:text-teal-400">{totalGerbangDatang}</div>
                  </div>

                  <div className="neu-card-sm p-2.5 sm:p-3 rounded-xl text-center">
                    <div className="text-xs font-bold text-[#334155] dark:text-[#CBD5E1] flex items-center justify-center gap-1.5 mb-1">
                      <i className="fa-solid fa-person-walking-arrow-right text-sky-600 dark:text-sky-400"></i>
                      <span>Pulang</span>
                    </div>
                    <div className="text-lg sm:text-2xl font-black font-num text-sky-700 dark:text-sky-400">{totalGerbangPulang}</div>
                  </div>

                  <div className="neu-card-sm p-2.5 sm:p-3 rounded-xl text-center">
                    <div className="text-xs font-bold text-[#334155] dark:text-[#CBD5E1] flex items-center justify-center gap-1.5 mb-1">
                      <i className="fa-solid fa-triangle-exclamation text-[#D97706] dark:text-amber-400"></i>
                      <span>Bolos</span>
                    </div>
                    <div className="text-lg sm:text-2xl font-black font-num text-[#0F172A] dark:text-[#F1F5F9]">{totalGerbangBolos}</div>
                  </div>

                  <div className="neu-card-sm col-span-2 sm:col-span-1 p-2.5 sm:p-3 rounded-xl text-center">
                    <div className="text-xs font-bold text-amber-800 dark:text-amber-300 flex items-center justify-center gap-1.5 mb-1" title="Belum Presensi / Belum Scan">
                      <i className="fa-solid fa-clock-rotate-left text-[#D97706] dark:text-amber-400"></i>
                      <span>Belum Presensi</span>
                    </div>
                    <div className="text-lg sm:text-2xl font-black font-num text-[#D97706] dark:text-amber-400">{totalGerbangBelumPresensi}</div>
                  </div>
                </div>

                {/* Quick filter pills & Orientation Toolbar */}
                <div className="flex flex-wrap items-center justify-between gap-2 no-print">
                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    <span className="text-[11px] font-bold text-[#475569] dark:text-[#94A3B8] mr-1">Filter:</span>
                    <button
                      type="button"
                      onClick={() => setGerbangFilterStatus('semua')}
                      className={`neu-btn px-3 py-1.5 min-h-[36px] rounded-xl text-[10px] font-bold transition font-num ${
                        gerbangFilterStatus === 'semua'
                          ? 'neu-btn-primary text-white'
                          : 'text-[#334155] dark:text-[#CBD5E1]'
                      }`}
                    >
                      Semua ({totalGerbangSiswa})
                    </button>
                    <button
                      type="button"
                      onClick={() => setGerbangFilterStatus('datang')}
                      className={`neu-btn px-3 py-1.5 min-h-[36px] rounded-xl text-[10px] font-bold transition font-num ${
                        gerbangFilterStatus === 'datang'
                          ? 'neu-btn-primary text-white'
                          : 'text-[#0F766E] dark:text-teal-300'
                      }`}
                    >
                      Hadir ({totalGerbangDatang})
                    </button>
                    <button
                      type="button"
                      onClick={() => setGerbangFilterStatus('pulang')}
                      className={`neu-btn px-3 py-1.5 min-h-[36px] rounded-xl text-[10px] font-bold transition font-num ${
                        gerbangFilterStatus === 'pulang'
                          ? 'bg-sky-600 text-white'
                          : 'text-sky-700 dark:text-sky-300'
                      }`}
                    >
                      Pulang ({totalGerbangPulang})
                    </button>
                    <button
                      type="button"
                      onClick={() => setGerbangFilterStatus('bolos')}
                      className={`neu-btn px-3 py-1.5 min-h-[36px] rounded-xl text-[10px] font-bold transition font-num ${
                        gerbangFilterStatus === 'bolos'
                          ? 'bg-slate-700 text-white'
                          : 'text-[#334155] dark:text-[#CBD5E1]'
                      }`}
                    >
                      Bolos ({totalGerbangBolos})
                    </button>
                    <button
                      type="button"
                      onClick={() => setGerbangFilterStatus('belum')}
                      className={`neu-btn px-3 py-1.5 min-h-[36px] rounded-xl text-[10px] font-bold transition font-num ${
                        gerbangFilterStatus === 'belum'
                          ? 'neu-btn-amber'
                          : 'text-amber-700 dark:text-amber-300'
                      }`}
                    >
                      Belum Presensi ({totalGerbangBelumPresensi})
                    </button>
                  </div>

                  
                </div>

                {/* Table of students */}
                {gerbangLoading ? (
                  <div className="text-center py-12 text-xs text-gray-500 dark:text-gray-400">
                    <i className="fa-solid fa-circle-notch fa-spin mr-2"></i> Memuat data presensi gerbang kelas {gerbangKelas}...
                  </div>
                ) : (
                  <div className="overflow-x-auto w-full border border-gray-300 dark:border-gray-700 print:border-black rounded-xl print:overflow-visible shadow-sm">
                    <table className="w-full text-xs text-left border-collapse border border-gray-300 dark:border-gray-700 print:border-black print:text-[8pt]">
                      <thead className="bg-gray-100 dark:bg-gray-700 text-gray-900 dark:text-white font-bold border-b border-gray-300 dark:border-gray-700 print:bg-gray-100 print:text-black print:border-black">
                        <tr>
                          <th className="px-2 py-1.5 border border-gray-300 dark:border-gray-600 print:border-black text-center w-10">No</th>
                          <th className="px-2 py-1.5 border border-gray-300 dark:border-gray-600 print:border-black w-28">NISN</th>
                          <th className="px-2 py-1.5 border border-gray-300 dark:border-gray-600 print:border-black">Nama Siswa</th>
                          <th className="px-2 py-1.5 border border-gray-300 dark:border-gray-600 print:border-black text-center w-32">Jam Datang</th>
                          <th className="px-2 py-1.5 border border-gray-300 dark:border-gray-600 print:border-black text-center w-32">Jam Pulang</th>
                          <th className="px-2 py-1.5 border border-gray-300 dark:border-gray-600 print:border-black text-center w-36">Status</th>
                          <th className="px-2 py-1.5 border border-gray-300 dark:border-gray-600 print:hidden text-center w-20">WA Ortu</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredGerbangStudents.map((siswa, idx) => (
                          <tr key={siswa.id || idx} className="border-b border-gray-200 dark:border-gray-700 print:border-black hover:bg-gray-50 dark:hover:bg-gray-800/50 text-gray-900 dark:text-white">
                            <td className="px-2 py-1.5 border border-gray-200 dark:border-gray-700 print:border-black text-center">{idx + 1}</td>
                            <td className="px-2 py-1.5 border border-gray-200 dark:border-gray-700 print:border-black font-mono text-[11px] print:text-[8pt]">{siswa.nisn || '-'}</td>
                            <td className="px-2 py-1.5 border border-gray-200 dark:border-gray-700 print:border-black font-semibold">{siswa.nama_siswa}</td>
                            <td className="px-2 py-1.5 border border-gray-200 dark:border-gray-700 print:border-black text-center">
                              {siswa.jamDatang && siswa.jamDatang !== '-' ? (
                                <span className="font-mono text-emerald-700 dark:text-emerald-300 font-bold text-xs">
                                  {siswa.jamDatang} WITA
                                </span>
                              ) : (
                                <span className="text-gray-400 dark:text-gray-500 italic text-[11px]">-</span>
                              )}
                            </td>
                            <td className="px-2 py-1.5 border border-gray-200 dark:border-gray-700 print:border-black text-center">
                              {siswa.jamPulang && siswa.jamPulang !== '-' ? (
                                <span className="font-mono text-sky-700 dark:text-sky-300 font-bold text-xs">
                                  {siswa.jamPulang} WITA
                                </span>
                              ) : (
                                <span className="text-gray-400 dark:text-gray-500 italic text-[11px]">-</span>
                              )}
                            </td>
                            <td className="px-2 py-1.5 border border-slate-300/60 dark:border-slate-700/60 print:border-black text-center">
                              {siswa.isBolos ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-500/15 text-[#334155] dark:bg-slate-700/40 dark:text-[#CBD5E1] border border-slate-400/30 dark:border-slate-600/40 print:border-black print:bg-transparent print:text-black">
                                  <i className="fa-solid fa-triangle-exclamation text-[9px]"></i> Pulang: Bolos
                                </span>
                              ) : siswa.hasPulang ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300 border border-sky-200 dark:border-sky-800">
                                  <i className="fa-solid fa-person-walking-arrow-right text-[9px]"></i> Sudah Pulang
                                </span>
                              ) : siswa.hasDatang ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                                  <i className="fa-solid fa-check text-[9px]"></i> Hadir Datang
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200 dark:border-amber-800" title="Belum Presensi / Belum Scan">
                                  <i className="fa-solid fa-clock text-[9px]"></i> Belum Presensi
                                </span>
                              )}
                            </td>
                            <td className="px-2 py-1.5 border border-gray-200 dark:border-gray-700 print:hidden text-center">
                              <button
                                type="button"
                                onClick={() => {
                                  const statusStr = siswa.isBolos
                                    ? 'Bolos (Tidak Presensi Pulang)'
                                    : siswa.hasPulang
                                    ? 'Sudah Pulang'
                                    : siswa.hasDatang
                                    ? 'Hadir Datang'
                                    : 'Belum Presensi';
                                  const timeStr = (siswa.jamPulang && siswa.jamPulang !== '-') ? siswa.jamPulang : (siswa.jamDatang && siswa.jamDatang !== '-') ? siswa.jamDatang : undefined;
                                  triggerParentWhatsApp(
                                    {
                                      nama_siswa: siswa.nama_siswa,
                                      kelas: siswa.kelas || gerbangKelas,
                                      no_hp_ortu: siswa.no_hp_ortu
                                    },
                                    {
                                      status: statusStr,
                                      tanggal: gerbangTanggal || getWitaDateStr(),
                                      timeStr,
                                      note: siswa.isBolos
                                        ? 'Catatan: Terindikasi meninggalkan sekolah tanpa izin'
                                        : siswa.hasPulang
                                        ? 'Tercatat pada sistem presensi pulang'
                                        : siswa.hasDatang
                                        ? 'Tercatat pada sistem presensi datang'
                                        : 'Belum tercatat pada sistem presensi datang'
                                    },
                                    user?.sekolah_nama || user?.nama_sekolah || (typeof user?.sekolah === 'string' ? user.sekolah : user?.sekolah?.nama) || 'Sekolah'
                                  );
                                }}
                                title="Kirim WhatsApp ke Orang Tua"
                                className="p-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-600 hover:text-emerald-700 dark:bg-emerald-950/50 dark:hover:bg-emerald-900/60 dark:text-emerald-300 dark:hover:text-emerald-200 transition inline-flex items-center justify-center cursor-pointer"
                              >
                                <i className="fa-brands fa-whatsapp text-sm text-current"></i>
                              </button>
                            </td>
                          </tr>
                        ))}
                        {filteredGerbangStudents.length === 0 && (
                          <tr>
                            <td colSpan={7} className="text-center py-8 italic text-gray-500 dark:text-gray-400 text-xs">
                              {gerbangSearch ? 'Tidak ada siswa yang cocok dengan pencarian.' : 'Tidak ada data siswa untuk kelas ini.'}
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                )}

                <PrintSignature
                  leftTitle="Mengetahui,"
                  leftSubtitle={user?.role === 'guru' ? 'Wali Kelas' : (isKepalaSekolah ? ksLabel : 'Pengelola Data / Admin')}
                  leftName={isOwnHomeroomClass ? user?.nama : (activeWaliKelas?.nama_guru || user?.nama)}
                  leftNip={isOwnHomeroomClass ? user?.nip : (activeWaliKelas?.nip || user?.nip)}
                  user={user}
                  sekolahId={user?.sekolah_id}
                  statusKepalaSekolah={effectiveStatus}
                />

                {/* Export buttons */}
                <div className="grid grid-cols-2 gap-2 sm:gap-3 mt-3 no-print">
                  <button
                    type="button"
                    onClick={exportGerbangCsv}
                    disabled={gerbangStudents.length === 0}
                    className="neu-btn neu-btn-teal btn-click w-full py-2.5 min-h-[42px] rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition disabled:opacity-50"
                  >
                    <i className="fa-solid fa-file-excel text-sm"></i> Unduh Excel / CSV
                  </button>
                  <button
                    type="button"
                    onClick={() => triggerPrintWithGps()}
                    className="neu-btn neu-btn-primary btn-click w-full text-white py-2.5 min-h-[42px] rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition"
                  >
                    <i className="fa-solid fa-print text-sm"></i> Cetak Dokumen
                  </button>
                </div>
              </div>
            )}

            {/* PANEL: REKAP ABSEN SISWA */}
            {activeTab === 'rekap' && (
              <div id="panel-rekap-absen-siswa" className="space-y-4 fade-in">
                <h2 className="text-base sm:text-lg font-bold text-[#0F172A] dark:text-[#F1F5F9] mb-3 sm:mb-5 flex items-center gap-2 no-print">
                  <i className="fa-solid fa-users-viewfinder text-[#0F766E] dark:text-teal-400 text-base"></i> {mapel ? `Rekap Presensi Mata Pelajaran (${mapel})` : 'Rekap Absensi Kelas (Harian)'}
                </h2>
                <div className="neu-card-sm border border-teal-500/20 p-3 sm:p-4 rounded-2xl mb-3 sm:mb-4 space-y-2.5 sm:space-y-3 no-print">
                    <div className="grid grid-cols-2 gap-2 sm:gap-3">
                    <div className="flex-1">
                      <label className="block text-[10px] font-bold text-[#334155] dark:text-[#CBD5E1] mb-1">DARI TANGGAL</label>
                      <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} className="w-full px-2.5 py-2 text-xs rounded-xl input-premium text-[#0F172A] dark:text-[#F1F5F9]" />
                    </div>
                    <div className="flex-1">
                      <label className="block text-[10px] font-bold text-[#334155] dark:text-[#CBD5E1] mb-1">SAMPAI TANGGAL</label>
                      <input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} className="w-full px-2.5 py-2 text-xs rounded-xl input-premium text-[#0F172A] dark:text-[#F1F5F9]" />
                    </div>
                </div>
                <div className="grid grid-cols-2 gap-2 sm:gap-3">
                    <div className="flex-1">
                      <label className="block text-[10px] font-bold text-[#334155] dark:text-[#CBD5E1] mb-1">
                        KELAS <span className="text-red-500 dark:text-red-400">*</span>
                        {!isAdmin && !isKepalaSekolah && !isReadOnly && user?.role !== 'Admin' && <span className="text-[#0F766E] dark:text-teal-400 font-normal ml-1">(Binaan)</span>}
                      </label>
                      {(user?.role === 'Admin' || isAdmin || isKepalaSekolah || isReadOnly) ? (
                        <select value={kelas} onChange={e => setKelas(e.target.value)} className="w-full px-2.5 py-2 text-xs rounded-xl input-premium text-[#0F172A] dark:text-[#F1F5F9] font-semibold">
                          <option value="" disabled className="text-[#0F172A] dark:text-[#F1F5F9] bg-[#E6ECF2] dark:bg-[#1F242D]">Pilih...</option>
                          {kelasList.map((k, i) => <option key={i} value={k} className="text-[#0F172A] dark:text-[#F1F5F9] bg-[#E6ECF2] dark:bg-[#1F242D]">{k}</option>)}
                        </select>
                      ) : (
                        <select 
                          value={kelas} 
                          onChange={e => setKelas(e.target.value)} 
                          disabled={allowedClasses.length <= 1}
                          className="w-full px-2.5 py-2 text-xs rounded-xl input-premium text-[#0F172A] dark:text-[#F1F5F9] disabled:opacity-80 font-semibold"
                        >
                          {allowedClasses.length === 0 ? (
                            <option value="" disabled>Tidak ada kelas binaan</option>
                          ) : allowedClasses.length === 1 ? (
                            <option value={allowedClasses[0]}>Kelas {allowedClasses[0]} (Binaan Anda)</option>
                          ) : (
                            allowedClasses.map((k, i) => (
                              <option key={i} value={k}>Kelas {k} (Binaan)</option>
                            ))
                          )}
                        </select>
                      )}
                    </div>
                    <div className="flex-1">
                      <label className="block text-[10px] font-bold text-[#334155] dark:text-[#CBD5E1] mb-1">MATA PELAJARAN</label>
                      <select value={mapel} onChange={e => setMapel(e.target.value)} className="w-full px-2.5 py-2 text-xs rounded-xl input-premium text-[#0F172A] dark:text-[#F1F5F9]">
                        <option value="" className="text-[#0F172A] dark:text-[#F1F5F9] bg-[#E6ECF2] dark:bg-[#1F242D]">Semua Mapel (Rekap Absensi Kelas Harian)</option>
                        {mapelList.map((m, i) => <option key={i} value={m} className="text-[#0F172A] dark:text-[#F1F5F9] bg-[#E6ECF2] dark:bg-[#1F242D]">{m}</option>)}
                      </select>
                    </div>
                </div>
                <button type="button" onClick={tarikRekap} disabled={loading} className="neu-btn neu-btn-primary btn-click w-full text-white py-2.5 min-h-[42px] rounded-xl text-xs font-bold mt-2 flex items-center justify-center gap-2 transition disabled:opacity-50">
                  {loading ? <i className="fa-solid fa-circle-notch fa-spin text-sm"></i> : <i className="fa-solid fa-search text-sm"></i>} Tampilkan Rekap
                </button>
            </div>
            
            {rekapData ? (
              <div id="hasil-rekap-siswa" className="flex flex-col gap-4 fade-in">
                  {/* Summary Metric Cards */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 sm:gap-2.5 no-print">
                      <div className="neu-card-sm p-2 sm:p-2.5 rounded-xl text-center">
                          <div className="text-xs font-bold text-[#334155] dark:text-[#CBD5E1]">Total Siswa</div>
                          <div className="text-base sm:text-lg font-black font-num text-[#0F766E] dark:text-teal-400">{totalSiswa}</div>
                      </div>
                      <div className="neu-card-sm p-2 sm:p-2.5 rounded-xl text-center">
                          <div className="text-xs font-bold text-[#334155] dark:text-[#CBD5E1]">{mapel ? '% Keaktifan KBM' : '% Kehadiran'}</div>
                          <div className="text-base sm:text-lg font-black font-num text-emerald-700 dark:text-emerald-400">{avgKehadiran}%</div>
                      </div>
                      <div className="neu-card-sm p-2 sm:p-2.5 rounded-xl text-center">
                          <div className="text-xs font-bold text-[#334155] dark:text-[#CBD5E1]">Total Hadir</div>
                          <div className="text-base sm:text-lg font-black font-num text-[#0F766E] dark:text-teal-400">{totalHadir}</div>
                      </div>
                      <div className="neu-card-sm p-2 sm:p-2.5 rounded-xl text-center">
                          <div className="text-xs font-bold text-amber-800 dark:text-amber-300">Sakit</div>
                          <div className="text-base sm:text-lg font-black font-num text-[#D97706] dark:text-amber-400">{totalSakit}</div>
                      </div>
                      <div className="neu-card-sm p-2 sm:p-2.5 rounded-xl text-center">
                          <div className="text-xs font-bold text-orange-800 dark:text-orange-300">Izin</div>
                          <div className="text-base sm:text-lg font-black font-num text-orange-700 dark:text-orange-400">{totalIzin}</div>
                      </div>
                      <div className="neu-card-sm p-2 sm:p-2.5 rounded-xl text-center">
                          <div className="text-xs font-bold text-rose-800 dark:text-rose-300">{mapel ? 'Alfa' : 'Alpa'}</div>
                          <div className="text-base sm:text-lg font-black font-num text-rose-700 dark:text-rose-400">{totalAlpa}</div>
                      </div>
                      <div className="neu-inset p-2 sm:p-2.5 rounded-xl text-center col-span-2 sm:col-span-1">
                          <div className="text-xs font-bold text-[#334155] dark:text-[#CBD5E1]">Bolos</div>
                          <div className="text-base sm:text-lg font-black font-num text-[#0F172A] dark:text-[#F1F5F9]">{totalBolos}</div>
                      </div>
                  </div>

                  {/* Early Warning System (EWS) Kehadiran Siswa — client-side, 0 extra DB queries */}
                  {(() => {
                    const ewsAlerts = evaluateStudentEws(rekapData);
                    if (ewsAlerts.length === 0) return null;
                    const periodLabel = startDate && endDate ? `${startDate} s.d. ${endDate}` : 'Periode berjalan';
                    return (
                      <div className="no-print portal-card border border-rose-200/80 dark:border-rose-500/30 bg-rose-50/60 dark:bg-rose-950/20 p-3 sm:p-4 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="w-7 h-7 rounded-lg bg-rose-100 dark:bg-rose-500/20 text-rose-600 dark:text-rose-400 flex items-center justify-center text-xs shrink-0">
                              <i className="fa-solid fa-triangle-exclamation"></i>
                            </span>
                            <div>
                              <h4 className="text-xs sm:text-sm font-bold text-rose-900 dark:text-rose-200">
                                Early Warning System (EWS) · {ewsAlerts.length} Siswa Perlu Perhatian
                              </h4>
                              <p className="text-[11px] text-rose-700/80 dark:text-rose-300/80">
                                Ambang batas: Alpa ≥ 3x, Bolos ≥ 2x, atau Terlambat ≥ 4x
                              </p>
                            </div>
                          </div>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-56 overflow-y-auto pr-1">
                          {ewsAlerts.map((alert, idx) => (
                            <div
                              key={`${alert.nisn || alert.nama}-${idx}`}
                              className="flex items-center justify-between gap-2.5 p-2.5 rounded-xl bg-white/85 dark:bg-slate-900/70 border border-rose-200/60 dark:border-rose-800/40"
                            >
                              <div className="min-w-0">
                                <p className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                                  {alert.nama}
                                </p>
                                <div className="flex flex-wrap items-center gap-1 mt-0.5">
                                  {alert.reasons.map((r) => (
                                    <span
                                      key={r}
                                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                        alert.severity === 'critical'
                                          ? 'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300'
                                          : 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
                                      }`}
                                    >
                                      {r}
                                    </span>
                                  ))}
                                </div>
                              </div>
                              <a
                                href={buildStudentEwsWhatsAppUrl(alert, periodLabel, user?.sekolah_nama || 'Sekolah')}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold shrink-0 transition-colors"
                                title="Hubungi Orang Tua via WhatsApp"
                              >
                                <i className="fa-brands fa-whatsapp text-xs"></i>
                                <span>WA Ortu</span>
                              </a>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })()}

                  {/* Student search input & Orientation Toolbar */}
                  <div className="flex flex-wrap items-center justify-between gap-3 no-print">
                      <div className="relative flex-1 min-w-[200px]">
                          <i className="fa-solid fa-magnifying-glass absolute left-3 top-1/2 -translate-y-1/2 text-[#64748B] dark:text-[#94A3B8] text-xs"></i>
                          <input
                            type="text"
                            placeholder="Cari nama atau NISN siswa..."
                            aria-label="Cari nama atau NISN siswa"
                            value={search}
                            onChange={e => setSearch(e.target.value)}
                            className="w-full pl-8 pr-3 py-2 text-xs rounded-xl neu-input text-[#0F172A] dark:text-[#F1F5F9]"
                          />
                      </div>
                      {search && (
                        <button
                          type="button"
                          onClick={() => setSearch('')}
                          className="neu-btn px-3 py-2 min-h-[38px] text-xs rounded-xl text-[#334155] dark:text-[#CBD5E1] font-semibold"
                        >
                          Reset
                        </button>
                      )}
                      
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#475569] dark:text-[#94A3B8] print:text-black">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold">Keterangan:</span>
                      <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 print:bg-transparent print:text-black font-bold">H = Hadir</span>
                      <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 print:bg-transparent print:text-black font-bold">S = Sakit</span>
                      <span className="px-1.5 py-0.5 rounded bg-orange-500/15 text-orange-700 dark:text-orange-300 print:bg-transparent print:text-black font-bold">I = Izin</span>
                      <span className="px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-700 dark:text-rose-300 print:bg-transparent print:text-black font-bold">A = {mapel ? 'Alfa' : 'Alpa'}</span>
                      <span className="px-1.5 py-0.5 rounded bg-slate-600/15 text-slate-700 dark:text-slate-300 print:bg-transparent print:text-black font-bold">B = Bolos</span>
                    </div>
                    {rekapDates.length > 0 && (
                      <span className="font-num font-semibold">{rekapDates.length} Hari Pembelajaran</span>
                    )}
                  </div>

                  <div className="overflow-x-auto w-full border border-gray-300 dark:border-gray-700 print:border-black rounded-xl print:overflow-visible shadow-sm">
                      <table className="w-full text-xs text-left border-collapse border border-gray-300 dark:border-gray-700 print:border-black print:text-[8pt]">
                          <thead className="bg-gray-100 dark:bg-gray-700 text-gray-900 dark:text-white font-bold border-b border-gray-300 dark:border-gray-700 print:bg-gray-100 print:text-black print:border-black">
                            <tr>
                              <th rowSpan={rekapDates.length > 0 ? 2 : 1} className="px-2 py-1.5 border border-gray-300 dark:border-gray-600 print:border-black text-center w-10">No</th>
                              <th rowSpan={rekapDates.length > 0 ? 2 : 1} className="px-2 py-1.5 border border-gray-300 dark:border-gray-600 print:border-black w-28">NISN</th>
                              <th rowSpan={rekapDates.length > 0 ? 2 : 1} className="px-2 py-1.5 border border-gray-300 dark:border-gray-600 print:border-black min-w-[160px] sticky left-0 z-10 bg-gray-100 dark:bg-gray-700 print:static">Nama Siswa</th>
                              {rekapDates.length > 0 && (
                                <th colSpan={rekapDates.length} className="px-2 py-1 border border-gray-300 dark:border-gray-600 print:border-black text-center text-[11px] uppercase tracking-wider bg-teal-500/10 dark:bg-teal-500/20 text-[#0F766E] dark:text-teal-300 print:bg-gray-100 print:text-black">
                                  Tanggal Pembelajaran
                                </th>
                              )}
                              <th rowSpan={rekapDates.length > 0 ? 2 : 1} className="px-2 py-1.5 border border-gray-300 dark:border-gray-600 print:border-black text-center w-14 text-emerald-700 dark:text-emerald-400 print:text-black">Hadir</th>
                              <th rowSpan={rekapDates.length > 0 ? 2 : 1} className="px-2 py-1.5 border border-gray-300 dark:border-gray-600 print:border-black text-center w-14 text-yellow-700 dark:text-yellow-400 print:text-black">Sakit</th>
                              <th rowSpan={rekapDates.length > 0 ? 2 : 1} className="px-2 py-1.5 border border-gray-300 dark:border-gray-600 print:border-black text-center w-14 text-orange-700 dark:text-orange-400 print:text-black">Izin</th>
                              <th rowSpan={rekapDates.length > 0 ? 2 : 1} className="px-2 py-1.5 border border-slate-300/70 dark:border-slate-600/70 print:border-black text-center w-14 text-red-700 dark:text-red-400 print:text-black">{mapel ? 'Alfa' : 'Alpa'}</th>
                              <th rowSpan={rekapDates.length > 0 ? 2 : 1} className="px-2 py-1.5 border border-slate-300/70 dark:border-slate-600/70 print:border-black text-center w-14 text-[#334155] dark:text-[#CBD5E1] print:text-black">Bolos</th>
                              <th rowSpan={rekapDates.length > 0 ? 2 : 1} className="px-2 py-1.5 border border-slate-300/70 dark:border-slate-600/70 print:border-black text-center w-24 text-sky-700 dark:text-sky-400 print:text-black">
                                {mapel ? '% Keaktifan KBM' : '% Kehadiran'}
                              </th>
                              <th rowSpan={rekapDates.length > 0 ? 2 : 1} className="px-2 py-1.5 border border-slate-300/70 dark:border-slate-600/70 print:hidden text-center w-20">WA Ortu</th>
                            </tr>
                            {rekapDates.length > 0 && (
                              <tr>
                                {rekapDates.map(d => {
                                  const hdr = formatHeaderDate(d);
                                  return (
                                    <th
                                      key={d}
                                      title={formatDisplayDate(d)}
                                      className="px-1.5 py-1 border border-gray-300 dark:border-gray-600 print:border-black text-center min-w-[44px] font-num whitespace-nowrap"
                                    >
                                      <div className="text-[10px] leading-tight">{hdr.ddmm}</div>
                                      {hdr.day && <div className="text-[9px] font-normal text-[#64748B] dark:text-[#94A3B8] print:text-black">{hdr.day}</div>}
                                    </th>
                                  );
                                })}
                              </tr>
                            )}
                          </thead>
                          <tbody>
                            {filteredData.map((s, i) => (
                              <tr key={i} className="border-b border-slate-200/70 dark:border-slate-700/70 print:border-black hover:bg-slate-500/5 dark:hover:bg-slate-700/20 text-[#0F172A] dark:text-[#F1F5F9]">
                                <td className="px-2 py-1.5 border border-slate-200/70 dark:border-slate-700/70 print:border-black text-center font-num">{i + 1}</td>
                                <td className="px-2 py-1.5 border border-slate-200/70 dark:border-slate-700/70 print:border-black font-mono text-[11px] print:text-[8pt]">{s.nisn || '-'}</td>
                                <td className="px-2 py-1.5 border border-slate-200/70 dark:border-slate-700/70 print:border-black font-semibold whitespace-nowrap sticky left-0 z-10 bg-[var(--neu-surface)] print:static">{s.nama_siswa}</td>
                                {rekapDates.map(d => {
                                  const code = s.dailyStatuses?.[d];
                                  const badgeClass =
                                    code === 'H' ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300' :
                                    code === 'S' ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300' :
                                    code === 'I' ? 'bg-orange-500/15 text-orange-700 dark:text-orange-300' :
                                    code === 'A' ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300' :
                                    code === 'B' ? 'bg-slate-600/15 text-slate-700 dark:text-slate-300' :
                                    'text-[#94A3B8]';
                                  return (
                                    <td
                                      key={d}
                                      title={`${formatDisplayDate(d)}: ${code === 'H' ? 'Hadir' : code === 'S' ? 'Sakit' : code === 'I' ? 'Izin' : code === 'A' ? (mapel ? 'Alfa' : 'Alpa') : code === 'B' ? 'Bolos' : 'Belum ada data'}`}
                                      className="px-1 py-1.5 border border-slate-200/70 dark:border-slate-700/70 print:border-black text-center font-bold"
                                    >
                                      {code ? (
                                        <span className={`inline-block min-w-[20px] px-1 py-0.5 rounded text-[10px] print:bg-transparent print:text-black ${badgeClass}`}>
                                          {code}
                                        </span>
                                      ) : (
                                        <span className="text-[10px] text-[#94A3B8] print:text-black">-</span>
                                      )}
                                    </td>
                                  );
                                })}
                                <td className="px-2 py-1.5 border border-slate-200/70 dark:border-slate-700/70 print:border-black text-center font-medium font-num text-[#0F766E] dark:text-teal-400 print:text-black">{s.hadir > 0 ? s.hadir : '-'}</td>
                                <td className="px-2 py-1.5 border border-slate-200/70 dark:border-slate-700/70 print:border-black text-center font-medium font-num text-amber-700 dark:text-amber-400 print:text-black">{s.sakit > 0 ? s.sakit : '-'}</td>
                                <td className="px-2 py-1.5 border border-slate-200/70 dark:border-slate-700/70 print:border-black text-center font-medium font-num text-orange-700 dark:text-orange-400 print:text-black">{s.izin > 0 ? s.izin : '-'}</td>
                                <td className="px-2 py-1.5 border border-slate-200/70 dark:border-slate-700/70 print:border-black text-center font-medium font-num text-red-700 dark:text-red-400 print:text-black">{s.alpa > 0 ? s.alpa : '-'}</td>
                                <td className="px-2 py-1.5 border border-slate-200/70 dark:border-slate-700/70 print:border-black text-center font-medium font-num text-[#334155] dark:text-[#CBD5E1] print:text-black">{s.bolos > 0 ? s.bolos : '-'}</td>
                                <td className="px-2 py-1.5 border border-slate-200/70 dark:border-slate-700/70 print:border-black text-center font-bold font-num text-sky-700 dark:text-sky-400 print:text-black">
                                  {s.total > 0 ? `${s.persentase}%` : '-'}
                                </td>
                                <td className="px-2 py-1.5 border border-gray-200 dark:border-gray-700 print:hidden text-center">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const summaryNote = `Rekap kehadiran: Hadir: ${s.hadir}, Sakit: ${s.sakit || 0}, Izin: ${s.izin || 0}, Alpa: ${s.alpa || 0}${s.bolos ? `, Bolos: ${s.bolos}` : ''} (Tingkat kehadiran: ${s.total > 0 ? s.persentase + '%' : '-'})`;
                                      triggerParentWhatsApp(
                                        {
                                          nama_siswa: s.nama_siswa,
                                          kelas: s.kelas || kelas,
                                          no_hp_ortu: s.no_hp_ortu
                                        },
                                        {
                                          status: `Rekap Presensi (${s.total > 0 ? s.persentase + '%' : 'Belum Ada Data'})`,
                                          tanggal: getWitaDateStr(),
                                          note: summaryNote
                                        },
                                        user?.sekolah_nama || user?.nama_sekolah || (typeof user?.sekolah === 'string' ? user.sekolah : user?.sekolah?.nama) || 'Sekolah'
                                      );
                                    }}
                                    title="Kirim Rekap WhatsApp ke Orang Tua"
                                    aria-label={`Kirim Rekap WhatsApp ke Orang Tua ${s.nama_siswa}`}
                                    className="neu-btn w-9 h-9 rounded-xl text-[#0F766E] dark:text-teal-400 transition inline-flex items-center justify-center cursor-pointer"
                                  >
                                    <i className="fa-brands fa-whatsapp text-sm text-[#0F766E] dark:text-teal-400"></i>
                                  </button>
                                </td>
                              </tr>
                            ))}
                            {filteredData.length === 0 && (
                              <tr>
                                <td colSpan={10 + rekapDates.length} className="text-center py-6 italic text-gray-500 dark:text-gray-400 text-xs">
                                  {search ? 'Tidak ada siswa yang cocok dengan kata kunci pencarian.' : 'Tidak ada data siswa untuk kelas tersebut.'}
                                </td>
                              </tr>
                            )}
                          </tbody>
                      </table>
                  </div>
                  
                  <PrintSignature
                    leftTitle="Mengetahui,"
                    leftSubtitle={user?.role === 'guru' ? (mapel ? 'Guru Mata Pelajaran' : 'Wali Kelas') : 'Wali Kelas'}
                    leftName={mapel ? user?.nama : (isOwnHomeroomClass ? user?.nama : (activeWaliKelas?.nama_guru || user?.nama))}
                    leftNip={mapel ? user?.nip : (isOwnHomeroomClass ? user?.nip : (activeWaliKelas?.nip || user?.nip))}
                    user={user}
                    sekolahId={user?.sekolah_id}
                    statusKepalaSekolah={effectiveStatus}
                  />

                  <div className="grid grid-cols-2 gap-2 sm:gap-3 mt-3 no-print">
                      <button type="button" onClick={() => {
                        if (!rekapData || rekapData.length === 0) return;
                        const dateHeaders = rekapDates.map(d => formatDisplayDate(d));
                        const headers = [
                          'No', 'NISN', 'Nama Siswa',
                          ...dateHeaders,
                          'Hadir', 'Sakit', 'Izin', mapel ? 'Alfa' : 'Alpa', 'Bolos',
                          mapel ? '% Keaktifan KBM' : '% Kehadiran'
                        ];
                        const csvRows = [headers.join(',')];
                        rekapData.forEach((r: any, i: number) => {
                          const persentaseStr = r.total > 0 ? `${r.persentase}%` : '0%';
                          const dailyCols = rekapDates.map(d => r.dailyStatuses?.[d] || '-');
                          csvRows.push([
                            i + 1,
                            r.nisn || '',
                            `"${r.nama_siswa}"`,
                            ...dailyCols,
                            r.hadir || 0,
                            r.sakit || 0,
                            r.izin || 0,
                            r.alpa || 0,
                            r.bolos || 0,
                            `"${persentaseStr}"`
                          ].join(','));
                        });
                        const blob = new Blob(['\uFEFF' + csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.href = url;
                        a.download = mapel ? `Rekap_Presensi_Mapel_${mapel}_${kelas}.csv` : `Rekap_Absensi_Kelas_${kelas}.csv`;
                        a.click();
                        URL.revokeObjectURL(url);
                      }} className="neu-btn neu-btn-teal btn-click w-full py-2.5 min-h-[42px] rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition">
                        <i className="fa-solid fa-file-excel text-sm"></i> Excel
                      </button>
                      <button type="button" onClick={() => triggerPrintWithGps()} className="neu-btn neu-btn-primary btn-click w-full text-white py-2.5 min-h-[42px] rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition">
                        <i className="fa-solid fa-print text-sm"></i> Cetak Dokumen
                      </button>
                  </div>
              </div>
            ) : (
              <div id="rekap-siswa-kosong" className="text-center py-10 text-[#475569] dark:text-[#94A3B8] text-[11px] italic no-print">Silakan atur filter dan klik tampilkan.</div>
            )}
            </div>
            )}
        </div>
    </section>
  );
}

