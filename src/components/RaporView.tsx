'use client';

import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { supabase, isSchemaCacheOrMissingTableError } from '@/lib/supabaseClient';
import { isOptionalEntityUnavailable, markOptionalEntityUnavailable, getCachedDataGuru } from '@/lib/schoolDataCache';
import Swal from 'sweetalert2';
import { showToast } from '@/lib/toast';
import { PrintHeader, PrintSignature, formatIndonesianPrintDate } from './PrintHeader';
import { triggerPrintWithGps } from '@/utils/printWithGps';
import { generateKurikulumMerdekaDeskripsi, DEFAULT_STATUS_POINTS, AttendanceStatusPoints } from './GradebookView';
import { TujuanPembelajaran, AsesmenKolom, CapaianPembelajaran } from '@/types/database';
import { isInvalidMapel } from '@/lib/dataIntegrityGuard';
import { isStudentEligibleForSubject } from '@/lib/agamaFilter';
import { getSemesterDateRange, parseLegacyOrModernAttendance } from '@/lib/workflow';
import { formatKepalaSekolahLabel, formatRaporSubjectName } from '@/utils/textUtils';
import {
  MasterMapelMeta,
  resolveKodeMapel,
  resolveNamaResmiMapel,
  isSameMapelScope,
} from '@/lib/mapelResolver';
import { finalizeRaporSubjectScores } from '@/lib/raporKelas10Aggregator';
import {
  downloadRaporXlsx,
  downloadRaporDocx,
  downloadRaporBulkZip,
  RaporExportPayload,
  EkstrakurikulerItem,
  RaporBulkFormat,
  RaporBulkProgress,
} from '@/utils/raporExport';
import { checkIsKepalaSekolah } from '@/hooks/useKepalaSekolah';
import { isMatchingWaliGuru, enrichUserWithGuruRecord, findLastKbmJournal, resolveDailyStudentAttendance } from '@/lib/presensiIntervensi';
import { fetchPresensiSiswaRange } from '@/lib/qrSiswa';
import { buildRaporQrPayload, generateStudentQrDataUrl } from '@/lib/qrSiswa';
import {
  RaporSampulPage,
  RaporIdentitasPage,
  RaporIdentitasData,
  RaporSchoolProfile,
  resolveKurikulumMerdekaFase,
} from './RaporKurikulumMerdeka';

const ROMAN_TO_NUM: Record<string, string> = {
  xii: '12', xi: '11', x: '10', ix: '9', viii: '8', vii: '7',
  vi: '6', v: '5', iv: '4', iii: '3', ii: '2', i: '1'
};
const normK = (k?: string | null) =>
  (k || '')
    .toLowerCase()
    .replace(/^(kelas|tingkat|ruang|kls)[.\s_-]*/i, '')
    .replace(/[\s\-_.]/g, '')
    .replace(/^(xii|xi|x|ix|viii|vii|vi|v|iv|iii|ii|i)/i, m => ROMAN_TO_NUM[m] || m);

const normTa = (ta?: string | null) => (ta || '').replace(/\s+/g, '').replace(/-/g, '/').trim();
const normSem = (sem?: string | null) => {
  const s = (sem || '').trim().toLowerCase();
  if (s === '1' || s === 'ganjil' || s.includes('ganjil')) return 'ganjil';
  if (s === '2' || s === 'genap' || s.includes('genap')) return 'genap';
  return s;
};
const normNisn = (n?: string | null) => (n || '').trim().replace(/^0+/, '');
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const getTodayWitaIso = (): string => {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Makassar',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date());
    const y = parts.find(p => p.type === 'year')?.value;
    const m = parts.find(p => p.type === 'month')?.value;
    const d = parts.find(p => p.type === 'day')?.value;
    if (y && m && d) return `${y}-${m}-${d}`;
  } catch {
    // fallback below
  }
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
};
const resolveStudentNisn = (row: any, studentList: StudentItem[]): string | null => {
  const rawNisn = (row?.nisn || '').trim();
  if (rawNisn) {
    const exact = studentList.find(s => (s.nisn || '').trim() === rawNisn);
    if (exact) return exact.nisn;
    const stripped = normNisn(rawNisn);
    if (stripped) {
      const byNormNisn = studentList.find(s => normNisn(s.nisn) === stripped);
      if (byNormNisn) return byNormNisn.nisn;
    }
  }
  if (row?.siswa_id) {
    const byId = studentList.find(s => s.id && s.id === row.siswa_id);
    if (byId) return byId.nisn;
  }
  const rawNama = (row?.nama_siswa || '').trim().toLowerCase();
  if (rawNama) {
    const byName = studentList.find(s => (s.nama_siswa || '').trim().toLowerCase() === rawNama);
    if (byName) return byName.nisn;
  }
  return rawNisn || null;
};

interface RaporViewProps {
  user: any;
  assignedKelas: string | null;
  statusKepalaSekolah?: string;
  isKepalaSekolah?: boolean;
  isActive?: boolean;
}

interface StudentItem {
  id: string;
  nisn: string;
  nama_siswa: string;
  kelas: string;
  gender?: string | null;
  agama?: string | null;
  no_hp_ortu?: string | null;
  nis?: string | null;
  tempat_lahir?: string | null;
  tanggal_lahir?: string | null;
  status_keluarga?: string | null;
  anak_ke?: string | null;
  alamat?: string | null;
  sekolah_asal?: string | null;
  diterima_kelas?: string | null;
  diterima_tanggal?: string | null;
  nama_ayah?: string | null;
  nama_ibu?: string | null;
  alamat_ortu?: string | null;
  pekerjaan_ayah?: string | null;
  pekerjaan_ibu?: string | null;
  nama_wali?: string | null;
  alamat_wali?: string | null;
  pekerjaan_wali?: string | null;
  telp_wali?: string | null;
}

interface SubjectScoreItem {
  namaMapel: string;
  nilaiAkhir: number | string | null;
  predikat: string;
  predikatBadge: string;
  deskripsiCapaian: string;
}

interface WaliKelasInfo {
  nama_guru: string;
  nip: string | null;
}

export default function RaporView({ user, assignedKelas, statusKepalaSekolah, isKepalaSekolah: propsIsKepalaSekolah, isActive }: RaporViewProps) {
  const isAdmin = user?.role === 'Admin' || user?.role === 'Superadmin' || user?.role === 'admin';
  const isSuperadmin = user?.role === 'Superadmin' || user?.role === 'superadmin';
  const isTataUsaha = (user?.role || '').toLowerCase().replace(/[\s_-]+/g, '') === 'tatausaha';
  const isKepalaSekolah = Boolean(propsIsKepalaSekolah ?? checkIsKepalaSekolah(user));
  const sekolahId = user?.sekolah_id || null;
  const effectiveStatus = statusKepalaSekolah || user?.status_kepala_sekolah || user?.statusKepalaSekolah || (typeof window !== 'undefined' && (() => { try { const s = localStorage.getItem('sipjam_config_sync'); if (s) return JSON.parse(s)?.config?.status_kepala_sekolah; } catch {} })()) || 'Definitif';

  // Multi-tier homeroom class resolution
  const resolvedAssignedKelas =
    assignedKelas ||
    (typeof user?.wali_kelas === 'string' ? user.wali_kelas : user?.wali_kelas?.kelas) ||
    user?.penugasan?.kelas_binaan ||
    user?.penugasan?.kelas ||
    (user as any)?.kelas_binaan ||
    (user as any)?.assignedKelas ||
    (user as any)?.assigned_kelas ||
    (user as any)?.waliKelas ||
    null;

  // View state
  const [activeTab, setActiveTab] = useState<'ringkasan' | 'cetak-individu'>('ringkasan');
  const [kelasList, setKelasList] = useState<string[]>([]);
  const [selectedKelas, setSelectedKelas] = useState<string>(assignedKelas || resolvedAssignedKelas || '');
  const [selectedSemester, setSelectedSemester] = useState<'Ganjil' | 'Genap'>(() => {
    if (typeof window !== 'undefined') {
      try {
        const raw = localStorage.getItem('sipjam_config_sync');
        if (raw) {
          const parsed = JSON.parse(raw);
          const s = parsed.semester || parsed.config?.semester;
          if (s && String(s).trim().toLowerCase() === 'genap') return 'Genap';
          if (s && String(s).trim().toLowerCase() === 'ganjil') return 'Ganjil';
        }
      } catch (_) {}
    }
    return 'Ganjil';
  });
  const [selectedTahunAjaran, setSelectedTahunAjaran] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      try {
        const raw = localStorage.getItem('sipjam_config_sync');
        if (raw) {
          const parsed = JSON.parse(raw);
          const ta = parsed.tahun_ajaran || parsed.config?.tahun_ajaran;
          if (ta && typeof ta === 'string' && ta.trim()) return ta.trim();
        }
      } catch (_) {}
    }
    return '2024/2025';
  });
  const [activeSchoolTahunAjaran, setActiveSchoolTahunAjaran] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      try {
        const raw = localStorage.getItem('sipjam_config_sync');
        if (raw) {
          const parsed = JSON.parse(raw);
          const ta = parsed.tahun_ajaran || parsed.config?.tahun_ajaran;
          if (ta && typeof ta === 'string' && ta.trim()) return ta.trim();
        }
      } catch (_) {}
    }
    return '2024/2025';
  });
  const [activeSchoolSemester, setActiveSchoolSemester] = useState<'Ganjil' | 'Genap'>(() => {
    if (typeof window !== 'undefined') {
      try {
        const raw = localStorage.getItem('sipjam_config_sync');
        if (raw) {
          const parsed = JSON.parse(raw);
          const s = parsed.semester || parsed.config?.semester;
          if (s && String(s).trim().toLowerCase() === 'genap') return 'Genap';
          if (s && String(s).trim().toLowerCase() === 'ganjil') return 'Ganjil';
        }
      } catch (_) {}
    }
    return 'Ganjil';
  });
  const [tahunAjaranList, setTahunAjaranList] = useState<string[]>([
    '2023/2024',
    '2024/2025',
    '2025/2026',
    '2026/2027'
  ]);
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Data state
  const [students, setStudents] = useState<StudentItem[]>([]);
  const [selectedStudent, setSelectedStudent] = useState<StudentItem | null>(null);
  const [attendanceMap, setAttendanceMap] = useState<Record<string, { hadir: number; izin: number; sakit: number; alpa: number }>>({});
  const [catatanWaliMap, setCatatanWaliMap] = useState<Record<string, string>>({});
  const [kokurikulerMap, setKokurikulerMap] = useState<Record<string, string>>({});
  const [ekstrakurikulerMap, setEkstrakurikulerMap] = useState<Record<string, EkstrakurikulerItem[]>>({});
  const [identitasMap, setIdentitasMap] = useState<Record<string, RaporIdentitasData>>({});
  const [kenaikanKelasMap, setKenaikanKelasMap] = useState<Record<string, string>>({});
  const [includeSampul, setIncludeSampul] = useState<boolean>(true);
  const [includeIdentitas, setIncludeIdentitas] = useState<boolean>(true);
  const [tanggalCetakRapor, setTanggalCetakRapor] = useState<string>(() => getTodayWitaIso());
  const isWaliKelasUser = Boolean(
    !isAdmin && !isSuperadmin && !isKepalaSekolah && !isTataUsaha &&
    (assignedKelas || resolvedAssignedKelas || selectedKelas)
  );
  const canEditTanggalCetak = Boolean(
    !isTataUsaha && (isAdmin || isSuperadmin || isKepalaSekolah || isWaliKelasUser)
  );
  const [schoolProfile, setSchoolProfile] = useState<RaporSchoolProfile>({
    nama: user?.sekolah_nama || 'SMA NIZAMUDIN',
  });
  const [editingEkskulStudent, setEditingEkskulStudent] = useState<StudentItem | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isPrinting, setIsPrinting] = useState<boolean>(false);
  const [isExporting, setIsExporting] = useState<'xlsx' | 'docx' | null>(null);
  const [selectedBulkNisns, setSelectedBulkNisns] = useState<string[]>([]);
  const [bulkExportState, setBulkExportState] = useState<(RaporBulkProgress & { format: RaporBulkFormat }) | null>(null);
  const [bulkPrintStudents, setBulkPrintStudents] = useState<StudentItem[] | null>(null);
  const selectAllCheckboxRef = useRef<HTMLInputElement | null>(null);

  // Real Kurikulum Merdeka Academic Pipeline
  const [masterMapelList, setMasterMapelList] = useState<MasterMapelMeta[]>([]);
  const [activeMapels, setActiveMapels] = useState<string[]>([]);
  const [_cpList, setCpList] = useState<CapaianPembelajaran[]>([]);
  const [tpList, setTpList] = useState<TujuanPembelajaran[]>([]);
  const [columnsList, setColumnsList] = useState<AsesmenKolom[]>([]);
  const [gradesMap, setGradesMap] = useState<Record<string, Record<string, number | null>>>({});
  const [bobotKehadiran, setBobotKehadiran] = useState<number>(40);
  const [bobotFormatif, setBobotFormatif] = useState<number>(30);
  const [bobotSumatif, setBobotSumatif] = useState<number>(30);
  const [mapelAttendanceRates, setMapelAttendanceRates] = useState<Record<string, Record<string, number>>>({});

  // Assigned Wali Kelas Information for Print Signatures
  const [assignedWaliInfo, setAssignedWaliInfo] = useState<WaliKelasInfo | null>(null);

  // Persistence State
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [saveStatus, setSaveStatus] = useState<string>('');

  // Debounce refs for persistent Supabase autosave
  const catatanDebounceRef = useRef<NodeJS.Timeout | null>(null);
  const kokurikulerDebounceRef = useRef<NodeJS.Timeout | null>(null);
  const ekskulDebounceRef = useRef<NodeJS.Timeout | null>(null);
  const identitasDebounceRef = useRef<NodeJS.Timeout | null>(null);
  const kenaikanDebounceRef = useRef<NodeJS.Timeout | null>(null);
  const tanggalCetakDebounceRef = useRef<NodeJS.Timeout | null>(null);
  const catatanRef = useRef(catatanWaliMap);
  catatanRef.current = catatanWaliMap;
  const kokurikulerRef = useRef(kokurikulerMap);
  kokurikulerRef.current = kokurikulerMap;
  const ekskulRef = useRef(ekstrakurikulerMap);
  ekskulRef.current = ekstrakurikulerMap;
  const identitasRef = useRef(identitasMap);
  identitasRef.current = identitasMap;
  const kenaikanRef = useRef(kenaikanKelasMap);
  kenaikanRef.current = kenaikanKelasMap;
  const tanggalCetakRef = useRef(tanggalCetakRapor);
  tanggalCetakRef.current = tanggalCetakRapor;
  const hasInitializedConfig = useRef(false);
  const selectedTahunAjaranRef = useRef(selectedTahunAjaran);
  selectedTahunAjaranRef.current = selectedTahunAjaran;
  const selectedSemesterRef = useRef(selectedSemester);
  selectedSemesterRef.current = selectedSemester;
  const activeSchoolTahunAjaranRef = useRef(activeSchoolTahunAjaran);
  activeSchoolTahunAjaranRef.current = activeSchoolTahunAjaran;
  const activeSchoolSemesterRef = useRef(activeSchoolSemester);
  activeSchoolSemesterRef.current = activeSchoolSemester;
  const fetchClassRequestId = useRef(0);

  // Cleanup debounce timers on unmount
  useEffect(() => {
    return () => {
      if (catatanDebounceRef.current) clearTimeout(catatanDebounceRef.current);
      if (kokurikulerDebounceRef.current) clearTimeout(kokurikulerDebounceRef.current);
      if (ekskulDebounceRef.current) clearTimeout(ekskulDebounceRef.current);
      if (identitasDebounceRef.current) clearTimeout(identitasDebounceRef.current);
      if (kenaikanDebounceRef.current) clearTimeout(kenaikanDebounceRef.current);
      if (tanggalCetakDebounceRef.current) clearTimeout(tanggalCetakDebounceRef.current);
    };
  }, []);

  // Synchronize non-admin homeroom teacher's selectedKelas with assignedKelas
  useEffect(() => {
    if (!isAdmin && !isTataUsaha && !isKepalaSekolah && assignedKelas && selectedKelas !== assignedKelas) {
      setSelectedKelas(assignedKelas);
    }
  }, [isAdmin, isTataUsaha, isKepalaSekolah, assignedKelas, selectedKelas]);

  // Auto-sync with resolvedAssignedKelas if assignedKelas prop was initially empty
  useEffect(() => {
    if (!isAdmin && !isTataUsaha && !isKepalaSekolah) {
      const target = assignedKelas || resolvedAssignedKelas;
      if (target && !selectedKelas) {
        setSelectedKelas(target);
      }
    }
  }, [isAdmin, isTataUsaha, isKepalaSekolah, assignedKelas, resolvedAssignedKelas, selectedKelas]);

  // Discover assigned homeroom class if not supplied in props/session
  useEffect(() => {
    if (isAdmin || isTataUsaha || isKepalaSekolah || assignedKelas || resolvedAssignedKelas) return;
    const discoverAssignedKelas = async () => {
      try {
        let q = supabase.from('wali_kelas').select('*');
        if (sekolahId) q = q.eq('sekolah_id', sekolahId);
        let { data } = await q;
        if ((!data || data.length === 0) && sekolahId) {
          const { data: noSchData } = await supabase.from('wali_kelas').select('*');
          if (noSchData) data = noSchData;
        }
        if (data && data.length > 0) {
          const guruRows = await getCachedDataGuru(sekolahId);
          const enrichedUser = enrichUserWithGuruRecord(user, guruRows) || user;
          const match = data.find((w: any) => isMatchingWaliGuru(enrichedUser, w));
          if (match?.kelas) {
            setSelectedKelas(prev => prev || match.kelas);
          }
        }
      } catch (err) {
        console.warn('[RaporView] Discover assigned class error:', err);
      }
    };
    discoverAssignedKelas();
  }, [isAdmin, isTataUsaha, isKepalaSekolah, assignedKelas, resolvedAssignedKelas, user, sekolahId]);

  // Fetch available classes (all active classes in school for Admin)
  useEffect(() => {
    const fetchKelasList = async () => {
      try {
        let q = supabase.from('data_siswa').select('kelas');
        if (sekolahId) q = q.eq('sekolah_id', sekolahId);
        const { data: initialData } = await q;
        let data = initialData;
        if ((!data || data.length === 0) && sekolahId) {
          const { data: fallbackData } = await supabase.from('data_siswa').select('kelas');
          if (fallbackData && fallbackData.length > 0) data = fallbackData;
        }

        let wq = supabase.from('wali_kelas').select('kelas');
        if (sekolahId) wq = wq.eq('sekolah_id', sekolahId);
        const { data: initialWData } = await wq;
        let wData = initialWData;
        if ((!wData || wData.length === 0) && sekolahId) {
          const { data: fallbackWData } = await supabase.from('wali_kelas').select('kelas');
          if (fallbackWData && fallbackWData.length > 0) wData = fallbackWData;
        }

        let dkData: any[] = [];
        const dataKelasKey = `data_kelas:${sekolahId || 'global'}`;
        if (!isOptionalEntityUnavailable(dataKelasKey)) {
          try {
            let dkq = supabase.from('data_kelas').select('nama_kelas, kelas');
            if (sekolahId) dkq = dkq.eq('sekolah_id', sekolahId);
            const { data: dkd, error: dkErr } = await dkq;
            if (dkd && !dkErr && dkd.length > 0) {
              dkData = dkd;
            } else if (dkErr && isSchemaCacheOrMissingTableError(dkErr)) {
              markOptionalEntityUnavailable(dataKelasKey);
            }
          } catch (_) {}
        }

        const activeAssigned = assignedKelas || resolvedAssignedKelas;
        const allClasses = [
          ...(data || []).map((d: any) => d.kelas),
          ...(wData || []).map((w: any) => w.kelas),
          ...dkData.map((k: any) => k.nama_kelas || k.kelas),
          activeAssigned
        ].filter(Boolean);

        if (allClasses.length > 0) {
          const unique = Array.from(new Set(allClasses)) as string[];
          unique.sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
          setKelasList(unique);
          if (!selectedKelas && unique.length > 0) {
            setSelectedKelas(activeAssigned || unique[0]);
          }
        } else if (activeAssigned) {
          setKelasList([activeAssigned]);
          setSelectedKelas(activeAssigned);
        }
      } catch (err) {
        console.error('Error fetching kelas list:', err);
      }
    };
    fetchKelasList();
  }, [sekolahId, assignedKelas, resolvedAssignedKelas]);

  // Fetch active school configuration from pengaturan table
  const fetchSchoolConfig = useCallback(async (isInitial = false) => {
    try {
      let query = supabase.from('pengaturan').select('*');
      if (sekolahId) {
        query = query.eq('sekolah_id', sekolahId);
      }
      const { data: initialData, error } = await query;
      let data = initialData;
      if ((!data || data.length === 0) && sekolahId) {
        const fallback = await supabase.from('pengaturan').select('*');
        if (fallback.data && fallback.data.length > 0) {
          data = fallback.data;
        }
      }
      if (!error && data && data.length > 0) {
        let activeTa = '';
        let activeSem = '';
        const cfgMap: Record<string, string> = {};

        data.forEach((item: any) => {
          const k = item.key?.toLowerCase();
          if (k && item.value) cfgMap[k] = item.value;
          if (k === 'tahun_ajaran' && item.value) activeTa = item.value;
          if (k === 'semester' && item.value) activeSem = item.value;
          if (item.tahun_ajaran && !activeTa) activeTa = item.tahun_ajaran;
          if (item.semester && !activeSem) activeSem = item.semester;
        });

        let schoolRow: any = null;
        if (sekolahId) {
          const { data: sData } = await supabase.from('sekolah').select('*').eq('id', sekolahId).maybeSingle();
          schoolRow = sData;
        }
        setSchoolProfile({
          nama: cfgMap.kop_sekolah || cfgMap.nama_sekolah || schoolRow?.nama || user?.sekolah_nama || 'SMA NIZAMUDIN',
          npsn: cfgMap.kop_npsn || cfgMap.npsn || schoolRow?.npsn || null,
          alamat: cfgMap.kop_alamat || cfgMap.alamat_sekolah || schoolRow?.alamat || null,
          kelurahan: cfgMap.kop_kelurahan || cfgMap.kelurahan || null,
          kecamatan: cfgMap.kop_kecamatan || cfgMap.kecamatan || null,
          kota_kabupaten: cfgMap.kop_kota || cfgMap.kota_kabupaten || schoolRow?.kota_kabupaten || null,
          provinsi: cfgMap.kop_provinsi || cfgMap.provinsi || schoolRow?.provinsi || null,
          website: cfgMap.kop_website || cfgMap.website || schoolRow?.website || null,
          email: cfgMap.kop_email || cfgMap.email || schoolRow?.email || null,
          telepon: schoolRow?.telepon || null,
          logo_url: cfgMap.logo_yayasan || cfgMap.logo_kiri || schoolRow?.logo_kiri_url || schoolRow?.logo_url || null,
          nama_kepala_sekolah: cfgMap.ttd_kepsek_nama || cfgMap.nama_kepsek || cfgMap.nama_kepala_sekolah || schoolRow?.nama_kepala_sekolah || null,
          nip_kepala_sekolah: cfgMap.ttd_kepsek_nip || cfgMap.nip_kepsek || cfgMap.nip_kepala_sekolah || schoolRow?.nip_kepala_sekolah || null,
        });

        const normSem: 'Ganjil' | 'Genap' | null =
          String(activeSem).trim().toLowerCase() === 'genap'
            ? 'Genap'
            : String(activeSem).trim().toLowerCase() === 'ganjil'
            ? 'Ganjil'
            : null;

        if (activeTa) {
          const prevActiveTa = activeSchoolTahunAjaranRef.current;
          activeSchoolTahunAjaranRef.current = activeTa;
          setActiveSchoolTahunAjaran(activeTa);
          setTahunAjaranList(prev => (prev.includes(activeTa) ? prev : [...prev, activeTa].sort()));
          // If initial mount, OR if user was following the previous active year, or if user is admin, sync selectedTahunAjaran
          if (isInitial || !hasInitializedConfig.current || isAdmin || selectedTahunAjaranRef.current === prevActiveTa) {
            selectedTahunAjaranRef.current = activeTa;
            setSelectedTahunAjaran(activeTa);
          }
        }
        if (normSem) {
          const prevActiveSem = activeSchoolSemesterRef.current;
          activeSchoolSemesterRef.current = normSem;
          setActiveSchoolSemester(normSem);
          // If initial mount, OR if user was following the previous active semester, or if user is admin, sync selectedSemester
          if (isInitial || !hasInitializedConfig.current || isAdmin || selectedSemesterRef.current === prevActiveSem) {
            selectedSemesterRef.current = normSem;
            setSelectedSemester(normSem);
          }
        }
        hasInitializedConfig.current = true;

        return {
          tahunAjaran: activeTa || null,
          semester: normSem
        };
      }
    } catch (err) {
      console.warn('[RaporView] Error fetching school config:', err);
    }
    return {};
  }, [sekolahId]);

  // Dynamically build available academic year options combining active config, recorded database entries, and relevant surrounding years
  const fetchTahunAjaranOptions = useCallback(async (currentActiveTa?: string) => {
    const activeTa = currentActiveTa || activeSchoolTahunAjaranRef.current || '2024/2025';
    const yearsSet = new Set<string>();

    if (activeTa) yearsSet.add(activeTa.trim());
    if (selectedTahunAjaranRef.current) yearsSet.add(selectedTahunAjaranRef.current.trim());

    // Generate surrounding years around active configuration (supporting / or - with optional whitespace)
    const match = activeTa.match(/(\d{4})\s*[-/]\s*(\d{4})/);
    const baseYear = match ? parseInt(match[1], 10) : new Date().getFullYear();
    for (let offset = -2; offset <= 2; offset++) {
      const y = baseYear + offset;
      yearsSet.add(`${y}/${y + 1}`);
    }

    // Query recorded academic years from capaian_pembelajaran, tujuan_pembelajaran, wali_kelas, jadwal_pelajaran
    try {
      let cpQ = supabase.from('capaian_pembelajaran').select('tahun_ajaran');
      if (sekolahId) cpQ = cpQ.eq('sekolah_id', sekolahId);
      let tpQ = supabase.from('tujuan_pembelajaran').select('tahun_ajaran');
      if (sekolahId) tpQ = tpQ.eq('sekolah_id', sekolahId);
      let wkQ = supabase.from('wali_kelas').select('tahun_ajaran');
      if (sekolahId) wkQ = wkQ.eq('sekolah_id', sekolahId);
      let jpQ = supabase.from('jadwal_pelajaran').select('tahun_ajaran');
      if (sekolahId) jpQ = jpQ.eq('sekolah_id', sekolahId);

      const [cpRes, tpRes, wkRes, jpRes] = await Promise.allSettled([cpQ, tpQ, wkQ, jpQ]);

      if (cpRes.status === 'fulfilled' && cpRes.value.data) {
        cpRes.value.data.forEach((r: any) => { if (r.tahun_ajaran) yearsSet.add(r.tahun_ajaran.trim()); });
      }
      if (tpRes.status === 'fulfilled' && tpRes.value.data) {
        tpRes.value.data.forEach((r: any) => { if (r.tahun_ajaran) yearsSet.add(r.tahun_ajaran.trim()); });
      }
      if (wkRes.status === 'fulfilled' && wkRes.value.data) {
        wkRes.value.data.forEach((r: any) => { if (r.tahun_ajaran) yearsSet.add(r.tahun_ajaran.trim()); });
      }
      if (jpRes.status === 'fulfilled' && jpRes.value.data) {
        jpRes.value.data.forEach((r: any) => { if (r.tahun_ajaran) yearsSet.add(r.tahun_ajaran.trim()); });
      }
    } catch (err) {
      console.warn('[RaporView] Error querying recorded academic years:', err);
    }

    const sorted = Array.from(yearsSet).filter(Boolean).sort();
    setTahunAjaranList(sorted);
  }, [sekolahId]);

  // Load active school config & dynamic academic year options on mount or sekolahId change
  useEffect(() => {
    hasInitializedConfig.current = false;
    let isMounted = true;
    const init = async () => {
      const conf = await fetchSchoolConfig(true);
      if (isMounted) {
        await fetchTahunAjaranOptions(conf?.tahunAjaran || undefined);
      }
    };
    init();

    return () => {
      isMounted = false;
    };
  }, [sekolahId, fetchSchoolConfig, fetchTahunAjaranOptions]);

  // Realtime synchronization: listen to 'sipjam:config_updated' event from AdminConfigView or AppScreen, plus storage event for multi-tab sync
  useEffect(() => {
    const handleConfigSync = async (event: any) => {
      const detail = event?.detail;
      if (detail?.sekolah_id && sekolahId && detail.sekolah_id !== sekolahId) {
        return;
      }

      let newTa = detail?.tahun_ajaran || detail?.config?.tahun_ajaran;
      let newSem = detail?.semester || detail?.config?.semester;

      const prevActiveTa = activeSchoolTahunAjaranRef.current;
      const prevActiveSem = activeSchoolSemesterRef.current;

      if (!newTa || !newSem) {
        const conf = await fetchSchoolConfig(false);
        if (!newTa && conf?.tahunAjaran) newTa = conf.tahunAjaran;
        if (!newSem && conf?.semester) newSem = conf.semester;
      } else {
        if (newTa) {
          const trimmedTa = newTa.trim();
          activeSchoolTahunAjaranRef.current = trimmedTa;
          setActiveSchoolTahunAjaran(trimmedTa);
          setTahunAjaranList(prev => (prev.includes(trimmedTa) ? prev : [...prev, trimmedTa].sort()));
          // Update selectedTahunAjaran if user was following the previous active year or if user is admin
          if (isAdmin || selectedTahunAjaranRef.current === prevActiveTa) {
            selectedTahunAjaranRef.current = trimmedTa;
            setSelectedTahunAjaran(trimmedTa);
          }
        }

        const normSem: 'Ganjil' | 'Genap' | null =
          String(newSem).trim().toLowerCase() === 'genap'
            ? 'Genap'
            : String(newSem).trim().toLowerCase() === 'ganjil'
            ? 'Ganjil'
            : null;

        if (normSem) {
          activeSchoolSemesterRef.current = normSem;
          setActiveSchoolSemester(normSem);
          // Update selectedSemester if user was following the previous active semester or if user is admin
          if (isAdmin || selectedSemesterRef.current === prevActiveSem) {
            selectedSemesterRef.current = normSem;
            setSelectedSemester(normSem);
          }
        }
      }

      // Avoid redundant 4-table queries if academic year did not change
      if (newTa && (newTa.trim() !== prevActiveTa || tahunAjaranList.length <= 1)) {
        await fetchTahunAjaranOptions(newTa);
      }
    };

    const handleStorageSync = (e: StorageEvent) => {
      if (e.key === 'sipjam:config_sync' || e.key === 'sipjam_config_sync') {
        try {
          const detail = e.newValue ? JSON.parse(e.newValue) : null;
          if (detail && typeof detail === 'object') {
            handleConfigSync({ detail });
          }
        } catch (_) {}
      }
    };

    window.addEventListener('sipjam:config_updated', handleConfigSync);
    window.addEventListener('storage', handleStorageSync);
    return () => {
      window.removeEventListener('sipjam:config_updated', handleConfigSync);
      window.removeEventListener('storage', handleStorageSync);
    };
  }, [sekolahId, fetchSchoolConfig, fetchTahunAjaranOptions, tahunAjaranList.length]);

  // Synchronize document.title for browser print jobs
  useEffect(() => {
    let originalTitle = '';
    const handleBeforePrint = () => {
      if (!document.title.startsWith('E-Rapor_')) {
        originalTitle = document.title;
      }
      const cleanTa = selectedTahunAjaran.replace(/\//g, '-');
      if (bulkPrintStudents && bulkPrintStudents.length > 0) {
        document.title = `E-Rapor_Semua_Kelas_${selectedKelas}_Semester_${selectedSemester}_TA_${cleanTa}`;
      } else if (selectedStudent) {
        document.title = `E-Rapor_${selectedStudent.nama_siswa}_Kelas_${selectedKelas}_Semester_${selectedSemester}_TA_${cleanTa}`;
      }
    };
    const handleAfterPrint = () => {
      if (originalTitle) {
        document.title = originalTitle;
      }
    };
    window.addEventListener('beforeprint', handleBeforePrint);
    window.addEventListener('afterprint', handleAfterPrint);
    return () => {
      window.removeEventListener('beforeprint', handleBeforePrint);
      window.removeEventListener('afterprint', handleAfterPrint);
    };
  }, [selectedStudent, bulkPrintStudents, selectedKelas, selectedSemester, selectedTahunAjaran]);

  // Reset bulk student selection when class/semester/academic year changes
  useEffect(() => {
    setSelectedBulkNisns([]);
  }, [selectedKelas, selectedSemester, selectedTahunAjaran]);

  // Fetch assigned Wali Kelas information for current selected class
  useEffect(() => {
    const fetchWaliKelasInfo = async () => {
      if (!selectedKelas) return;
      try {
        let wQuery = supabase
          .from('wali_kelas')
          .select('nama_guru, nip, kelas, tahun_ajaran, guru_id')
          .eq('kelas', selectedKelas);
        if (sekolahId) wQuery = wQuery.eq('sekolah_id', sekolahId);
        const { data: initialWList } = await wQuery;
        let wList = initialWList;
        if ((!wList || wList.length === 0) && sekolahId) {
          const { data: fallbackWList } = await supabase
            .from('wali_kelas')
            .select('nama_guru, nip, kelas, tahun_ajaran, guru_id')
            .eq('kelas', selectedKelas);
          if (fallbackWList && fallbackWList.length > 0) wList = fallbackWList;
        }

        const matchingWali =
          (wList || []).find((w: any) => w.tahun_ajaran === selectedTahunAjaran) ||
          (wList || []).find((w: any) => !w.tahun_ajaran);

        if (matchingWali && matchingWali.nama_guru) {
          let resolvedNip = matchingWali.nip && matchingWali.nip !== '-' ? matchingWali.nip : null;
          if (!resolvedNip && matchingWali.guru_id) {
            try {
              let gQuery = supabase.from('data_guru').select('nip').eq('id', matchingWali.guru_id);
              if (sekolahId) gQuery = gQuery.eq('sekolah_id', sekolahId);
              const { data: g } = await gQuery.maybeSingle();
              if (g?.nip && g.nip !== '-') resolvedNip = g.nip;
            } catch {}
          }
          if (!resolvedNip) {
            try {
              let gQuery = supabase.from('data_guru').select('nip').ilike('nama_guru', matchingWali.nama_guru);
              if (sekolahId) gQuery = gQuery.eq('sekolah_id', sekolahId);
              const { data: g } = await gQuery.maybeSingle();
              if (g?.nip && g.nip !== '-') resolvedNip = g.nip;
            } catch {}
          }

          setAssignedWaliInfo({
            nama_guru: matchingWali.nama_guru,
            nip: resolvedNip
          });
          return;
        }

        // Fallback: check data_guru for wali_kelas field if schema permits
        try {
          let gQuery = supabase
            .from('data_guru')
            .select('nama_guru, nip, wali_kelas');
          if (sekolahId) gQuery = gQuery.eq('sekolah_id', sekolahId);
          gQuery = gQuery.eq('wali_kelas', selectedKelas);
          const { data: gData } = await gQuery.maybeSingle();

          if (gData && gData.nama_guru) {
            setAssignedWaliInfo({
              nama_guru: gData.nama_guru,
              nip: gData.nip || null
            });
            return;
          }
        } catch {
          // ignore data_guru schema mismatch
        }

        // Fallback for teacher assigned to this class
        if (user && !isAdmin && (assignedKelas === selectedKelas || resolvedAssignedKelas === selectedKelas)) {
          setAssignedWaliInfo({
            nama_guru: user.nama || '...........................................',
            nip: user.nip || user.username || null
          });
        } else {
          setAssignedWaliInfo(null);
        }
      } catch (err) {
        console.error('Error fetching assigned wali kelas:', err);
      }
    };
    fetchWaliKelasInfo();
  }, [selectedKelas, sekolahId, user, isAdmin, assignedKelas, resolvedAssignedKelas, selectedTahunAjaran]);

  // Fetch students, attendance, real Merdeka academic data, and notes for selected class
  const fetchClassData = useCallback(async () => {
    if (!selectedKelas) {
      setIsLoading(false);
      return;
    }
    const currentReqId = ++fetchClassRequestId.current;
    if (catatanDebounceRef.current) {
      clearTimeout(catatanDebounceRef.current);
      catatanDebounceRef.current = null;
    }
    if (kokurikulerDebounceRef.current) {
      clearTimeout(kokurikulerDebounceRef.current);
      kokurikulerDebounceRef.current = null;
    }
    if (ekskulDebounceRef.current) {
      clearTimeout(ekskulDebounceRef.current);
      ekskulDebounceRef.current = null;
    }
    setIsLoading(true);
    try {
      // 1. Fetch Students: use select('*') so optional columns (e.g. agama) never trigger PGRST204 if absent
      let sQuery = supabase
        .from('data_siswa')
        .select('*')
        .eq('kelas', selectedKelas);
      if (sekolahId) sQuery = sQuery.eq('sekolah_id', sekolahId);
      let { data: sData, error: sErr } = await sQuery;

      let effectiveStudentsData = !sErr ? sData : null;

      // Fallback 1: Jika dengan sekolah_id kosong/error, coba query tanpa batasan sekolah_id
      if ((!effectiveStudentsData || effectiveStudentsData.length === 0) && (sekolahId || sErr)) {
        const { data: noSchData, error: noSchErr } = await supabase
          .from('data_siswa')
          .select('*')
          .eq('kelas', selectedKelas);
        if (!noSchErr && noSchData && noSchData.length > 0) {
          effectiveStudentsData = noSchData;
          sErr = null;
        } else if (sErr && noSchErr) {
          throw noSchErr;
        }
      }

      // Fallback 2: Pencocokan ekuivalensi kelas (Romawi vs Arab, spasi, awalan 'Kelas', suffix Merdeka)
      let resolvedClassKey = selectedKelas;
      if (!effectiveStudentsData || effectiveStudentsData.length === 0) {
        let allSiswaQ = supabase.from('data_siswa').select('*');
        if (sekolahId) allSiswaQ = allSiswaQ.eq('sekolah_id', sekolahId);
        let { data: allSiswa } = await allSiswaQ;
        if ((!allSiswa || allSiswa.length === 0) && sekolahId) {
          const { data: globalSiswa } = await supabase.from('data_siswa').select('*');
          allSiswa = globalSiswa;
        }
        if (allSiswa && allSiswa.length > 0) {
          const targetNorm = normK(selectedKelas);
          const exactMatches = allSiswa.filter((s: any) => normK(s.kelas) === targetNorm);
          if (exactMatches.length > 0) {
            effectiveStudentsData = exactMatches;
            if (exactMatches[0]?.kelas) resolvedClassKey = exactMatches[0].kelas;
          } else {
            const partialMatches = allSiswa.filter((s: any) => {
              const sn = normK(s.kelas);
              return sn && targetNorm && (sn.startsWith(targetNorm) || targetNorm.startsWith(sn));
            });
            if (partialMatches.length > 0) {
              effectiveStudentsData = partialMatches;
              if (partialMatches[0]?.kelas) resolvedClassKey = partialMatches[0].kelas;
            }
          }
        }
      }

      const sortedStudents = (effectiveStudentsData || []).sort((a: any, b: any) =>
        (a.nama_siswa || '').localeCompare(b.nama_siswa || '')
      );
      setStudents(sortedStudents);

      if (sortedStudents.length > 0 && !selectedStudent) {
        setSelectedStudent(sortedStudents[0]);
      } else if (sortedStudents.length > 0 && selectedStudent) {
        const stillExists = sortedStudents.find((s: any) => s.nisn === selectedStudent.nisn);
        if (!stillExists) setSelectedStudent(sortedStudents[0]);
      } else if (sortedStudents.length === 0) {
        setSelectedStudent(null);
      }

      // 2. Fetch Attendance Summary (filtered by semester date range, aligned with RekapSiswaView)
      const { startDate, endDate } = getSemesterDateRange(selectedSemester, selectedTahunAjaran);
      const targetClassNorm = normK(resolvedClassKey || selectedKelas);
      const classCandidates = Array.from(new Set([selectedKelas, resolvedClassKey].filter(Boolean)));

      let aQuery = supabase
        .from('absensi')
        /* .select('nisn, status') */
        .select('nisn, siswa_id, nama_siswa, status, tanggal, kelas')
        .in('kelas', classCandidates)
        .gte('tanggal', startDate)
        .lte('tanggal', endDate);
      if (sekolahId) aQuery = aQuery.eq('sekolah_id', sekolahId);
      let { data: aData } = await aQuery;

      if (!aData || aData.length === 0) {
        let fbAQuery = supabase
          .from('absensi')
          .select('nisn, siswa_id, nama_siswa, status, tanggal, kelas')
          .gte('tanggal', startDate)
          .lte('tanggal', endDate);
        if (sekolahId) fbAQuery = fbAQuery.eq('sekolah_id', sekolahId);
        let { data: fbA } = await fbAQuery;
        if ((!fbA || fbA.length === 0) && sekolahId) {
          const { data: globalA } = await supabase
            .from('absensi')
            .select('nisn, siswa_id, nama_siswa, status, tanggal, kelas')
            .gte('tanggal', startDate)
            .lte('tanggal', endDate);
          fbA = globalA;
        }
        if (fbA && fbA.length > 0) {
          aData = fbA.filter((row: any) => !row.kelas || normK(row.kelas) === targetClassNorm);
        }
      }

      // Fetch jurnal_pembelajaran & presensi_siswa for daily attendance fallback (aligned with RekapSiswaView)
      let jAttData: any[] = [];
      let gateAttData: any[] = [];
      try {
        let jQ = supabase
          .from('jurnal_pembelajaran')
          .select('id, tanggal, pertemuan_ke, jam_ke, mapel, kode_mapel, absensi_siswa, detail_absen, kehadiran_murid, kelas')
          .in('kelas', classCandidates)
          .gte('tanggal', startDate)
          .lte('tanggal', endDate);
        if (sekolahId) jQ = jQ.eq('sekolah_id', sekolahId);
        const { data: jRes } = await jQ;
        jAttData = jRes || [];

        gateAttData = await fetchPresensiSiswaRange(supabase, {
          sekolahId,
          kelasList: classCandidates,
          status: 'datang',
          startDate,
          endDate,
        });
      } catch {
        // ignore if optional tables unavailable
      }

      const attRecord: Record<string, { hadir: number; izin: number; sakit: number; alpa: number }> = {};
      sortedStudents.forEach((s: any) => {
        attRecord[s.nisn] = { hadir: 0, izin: 0, sakit: 0, alpa: 0 };
      });

      const dateSet = new Set<string>();
      (aData || []).forEach((a: any) => { if (a.tanggal) dateSet.add(a.tanggal); });
      jAttData.forEach((j: any) => { if (j.tanggal) dateSet.add(j.tanggal); });
      gateAttData.forEach((g: any) => { if (g.tanggal) dateSet.add(g.tanggal); });

      if (dateSet.size > 0 && (jAttData.length > 0 || gateAttData.length > 0)) {
        Array.from(dateSet).sort().forEach(d => {
          if (d < startDate || d > endDate) return;
          const dateJournals = jAttData.filter((j: any) => j.tanggal === d);
          const dateGateDatang = new Set<string>();
          gateAttData.filter((g: any) => g.tanggal === d).forEach((g: any) => {
            if (g.nisn) dateGateDatang.add(String(g.nisn).trim());
            if (g.siswa_id) dateGateDatang.add(String(g.siswa_id));
          });
          const dateAbsensi = (aData || []).filter((a: any) => a.tanggal === d);

          sortedStudents.forEach((s: any) => {
            const absRecord = dateAbsensi.find((a: any) => resolveStudentNisn(a, [s]) === s.nisn);
            const hasGate = Boolean(
              (s.nisn && dateGateDatang.has(String(s.nisn).trim())) ||
              (s.id && dateGateDatang.has(String(s.id)))
            );
            const studentLastJurnal = findLastKbmJournal(dateJournals, s);
            const resolved = resolveDailyStudentAttendance(s, absRecord, hasGate, studentLastJurnal);
            const st = String(resolved.status || '').trim().toUpperCase();
            if (st === 'H' || st === 'HADIR') attRecord[s.nisn].hadir++;
            else if (st === 'I' || st === 'IZIN') attRecord[s.nisn].izin++;
            else if (st === 'S' || st === 'SAKIT') attRecord[s.nisn].sakit++;
            else if (st === 'A' || st === 'ALPA' || st === 'ALFA' || st === 'BOLOS' || st === 'B') attRecord[s.nisn].alpa++;
          });
        });
      } else if (aData) {
        aData.forEach((row: any) => {
          if (row.tanggal && (row.tanggal < startDate || row.tanggal > endDate)) return;
          const targetNisn = resolveStudentNisn(row, sortedStudents);
          if (!targetNisn) return;
          if (!attRecord[targetNisn]) {
            attRecord[targetNisn] = { hadir: 0, izin: 0, sakit: 0, alpa: 0 };
          }
          const st = (row.status || '').toUpperCase();
          if (st === 'H' || st === 'HADIR') attRecord[targetNisn].hadir++;
          else if (st === 'I' || st === 'IZIN') attRecord[targetNisn].izin++;
          else if (st === 'S' || st === 'SAKIT') attRecord[targetNisn].sakit++;
          else if (st === 'A' || st === 'ALPA' || st === 'ALFA' || st === 'BOLOS' || st === 'B') attRecord[targetNisn].alpa++;
        });
      }
      setAttendanceMap(attRecord);

      // 3. Fetch Active Subjects (guru_mapel, jadwal_pelajaran & data_mapel) for this class
      const activeMapelSet = new Set<string>();
      let loadedMasterMapels: MasterMapelMeta[] = [];
      try {
        let masterDmQ = supabase
          .from('data_mapel')
          .select('id, kode_mapel, kode_induk, tingkat, nama_resmi, nama_mapel, nama_mata_pelajaran, kategori, kelompok');
        if (sekolahId) masterDmQ = masterDmQ.eq('sekolah_id', sekolahId);
        const { data: masterDmData } = await masterDmQ;
        if (masterDmData && masterDmData.length > 0) {
          loadedMasterMapels = masterDmData as MasterMapelMeta[];
        }
      } catch {
        // ignore
      }
      setMasterMapelList(loadedMasterMapels);

      try {
        let gmQuery = supabase
          .from('guru_mapel')
          .select('nama_mapel')
          .eq('kelas', selectedKelas);
        if (sekolahId) gmQuery = gmQuery.eq('sekolah_id', sekolahId);
        let { data: gmData } = await gmQuery;
        if ((!gmData || gmData.length === 0) && (sekolahId || resolvedClassKey !== selectedKelas)) {
          let fbGm = supabase
            .from('guru_mapel')
            .select('nama_mapel')
            .in('kelas', [selectedKelas, resolvedClassKey].filter(Boolean));
          const { data: fbData } = await fbGm;
          if (fbData && fbData.length > 0) gmData = fbData;
        }
        (gmData || []).forEach((g: any) => {
          if (g.nama_mapel) activeMapelSet.add(g.nama_mapel);
        });
      } catch {
        // ignore
      }

      try {
        let jpQuery = supabase.from('jadwal_pelajaran').select('mata_pelajaran').eq('kelas', selectedKelas);
        if (sekolahId) jpQuery = jpQuery.eq('sekolah_id', sekolahId);
        let { data: jpData } = await jpQuery;
        if ((!jpData || jpData.length === 0) && (sekolahId || resolvedClassKey !== selectedKelas)) {
          let fbJp = supabase
            .from('jadwal_pelajaran')
            .select('mata_pelajaran')
            .in('kelas', [selectedKelas, resolvedClassKey].filter(Boolean));
          const { data: fbData } = await fbJp;
          if (fbData && fbData.length > 0) jpData = fbData;
        }
        if (jpData && jpData.length > 0) {
          jpData.forEach((j: any) => {
            if (j.mata_pelajaran) activeMapelSet.add(j.mata_pelajaran);
          });
        }
      } catch {
        // ignore
      }

      if (activeMapelSet.size === 0) {
        try {
          let dmQuery = supabase.from('data_mapel').select('*');
          if (sekolahId) dmQuery = dmQuery.eq('sekolah_id', sekolahId);
          let { data: dmData } = await dmQuery;
          if ((!dmData || dmData.length === 0) && sekolahId) {
            const { data: fbDm } = await supabase.from('data_mapel').select('*');
            if (fbDm && fbDm.length > 0) dmData = fbDm;
          }
          if (dmData && dmData.length > 0) {
            const filtered = dmData.filter((d: any) => {
              const kat = (d.kategori || d.kelompok || '').toLowerCase().trim();
              const sk = (selectedKelas || '').toLowerCase().trim();
              const rk = (resolvedClassKey || '').toLowerCase().trim();
              if (!kat) return true;
              return kat === sk || sk.startsWith(kat) || kat.startsWith(sk) || kat === rk || rk.startsWith(kat) || kat.startsWith(rk);
            });
            const source = filtered.length > 0 ? filtered : dmData;
            source.forEach((d: any) => {
              const name = d.nama_mata_pelajaran || d.nama_mapel;
              if (name) activeMapelSet.add(name);
            });
          }
        } catch {
          // ignore
        }
      }

      let mapels = Array.from(activeMapelSet).filter((m: string) => !isInvalidMapel(m));

      // 4. Fetch Capaian Pembelajaran (capaian_pembelajaran)
      const targetSemNorm = normSem(selectedSemester);
      const targetTaNorm = normTa(selectedTahunAjaran);

      let cpQuery = supabase
        .from('capaian_pembelajaran')
        .select('id, kode_cp, deskripsi, nama_mapel, kelas, urutan, semester, tahun_ajaran')
        .in('kelas', classCandidates)
        .eq('semester', selectedSemester)
        .eq('tahun_ajaran', selectedTahunAjaran);
      if (sekolahId) cpQuery = cpQuery.eq('sekolah_id', sekolahId);
      let { data: cpData } = await cpQuery.order('urutan', { ascending: true });
      if (!cpData || cpData.length === 0) {
        let fbCp = supabase
          .from('capaian_pembelajaran')
          .select('id, kode_cp, deskripsi, nama_mapel, kelas, urutan, semester, tahun_ajaran');
        if (sekolahId) fbCp = fbCp.eq('sekolah_id', sekolahId);
        let { data: fbData } = await fbCp.order('urutan', { ascending: true });
        if ((!fbData || fbData.length === 0) && sekolahId) {
          const { data: globalCp } = await supabase
            .from('capaian_pembelajaran')
            .select('id, kode_cp, deskripsi, nama_mapel, kelas, urutan, semester, tahun_ajaran')
            .order('urutan', { ascending: true });
          fbData = globalCp;
        }
        if (fbData && fbData.length > 0) {
          cpData = fbData.filter((cp: any) =>
            normK(cp.kelas) === targetClassNorm &&
            (!cp.semester || normSem(cp.semester) === targetSemNorm) &&
            (!cp.tahun_ajaran || normTa(cp.tahun_ajaran) === targetTaNorm)
          );
        }
      }
      const currentCps = (cpData || []) as CapaianPembelajaran[];
      setCpList(currentCps);

      currentCps.forEach(cp => {
        if (cp.nama_mapel && !mapels.includes(cp.nama_mapel)) {
          mapels.push(cp.nama_mapel);
        }
      });

      // 5. Fetch Tujuan Pembelajaran (tujuan_pembelajaran)
      let tpQuery = supabase
        .from('tujuan_pembelajaran')
        .select('id, kode_tp, deskripsi, nama_mapel, kelas, urutan, semester, tahun_ajaran')
        .in('kelas', classCandidates)
        .eq('semester', selectedSemester)
        .eq('tahun_ajaran', selectedTahunAjaran);
      if (sekolahId) tpQuery = tpQuery.eq('sekolah_id', sekolahId);
      let { data: tpData } = await tpQuery.order('urutan', { ascending: true });
      if (!tpData || tpData.length === 0) {
        let fbTp = supabase
          .from('tujuan_pembelajaran')
          .select('id, kode_tp, deskripsi, kode_mapel, nama_mapel, kelas, urutan, semester, tahun_ajaran');
        if (sekolahId) fbTp = fbTp.eq('sekolah_id', sekolahId);
        let { data: fbData } = await fbTp.order('urutan', { ascending: true });
        if ((!fbData || fbData.length === 0) && sekolahId) {
          const { data: globalTp } = await supabase
            .from('tujuan_pembelajaran')
            .select('id, kode_tp, deskripsi, kode_mapel, nama_mapel, kelas, urutan, semester, tahun_ajaran')
            .order('urutan', { ascending: true });
          fbData = globalTp;
        }
        if (fbData && fbData.length > 0) {
          tpData = fbData.filter((tp: any) =>
            normK(tp.kelas) === targetClassNorm &&
            (!tp.semester || normSem(tp.semester) === targetSemNorm) &&
            (!tp.tahun_ajaran || normTa(tp.tahun_ajaran) === targetTaNorm)
          );
        }
      }
      let currentTps = (tpData || []) as TujuanPembelajaran[];

      // 7 (Pre-fetch Nilai Siswa so orphaned tp_id references can be recovered)
      const currentGrades: Record<string, Record<string, number | null>> = {};
      let nsQuery = supabase
        .from('nilai_siswa')
        .select('asesmen_id, tp_id, nisn, siswa_id, nama_siswa, nilai, mapel, kelas')
        .in('kelas', classCandidates);
      if (sekolahId) nsQuery = nsQuery.eq('sekolah_id', sekolahId);
      let { data: nsData } = await nsQuery;
      if (!nsData || nsData.length === 0) {
        const studentIds = sortedStudents.map((s: any) => s.id).filter(Boolean);
        const studentNisns = sortedStudents.map((s: any) => s.nisn).filter(Boolean);
        let fbNs: any[] | null = null;
        if (studentNisns.length > 0) {
          let byNisn = supabase
            .from('nilai_siswa')
            .select('asesmen_id, tp_id, nisn, siswa_id, nama_siswa, nilai, mapel, kelas')
            .in('nisn', studentNisns);
          if (sekolahId) byNisn = byNisn.eq('sekolah_id', sekolahId);
          const { data: dN } = await byNisn;
          if (dN && dN.length > 0) fbNs = dN;
        }
        if ((!fbNs || fbNs.length === 0) && studentIds.length > 0) {
          let byId = supabase
            .from('nilai_siswa')
            .select('asesmen_id, tp_id, nisn, siswa_id, nama_siswa, nilai, mapel, kelas')
            .in('siswa_id', studentIds);
          if (sekolahId) byId = byId.eq('sekolah_id', sekolahId);
          const { data: dI } = await byId;
          if (dI && dI.length > 0) fbNs = dI;
        }
        if ((!fbNs || fbNs.length === 0) && sekolahId) {
          const { data: globalNs } = await supabase
            .from('nilai_siswa')
            .select('asesmen_id, tp_id, nisn, siswa_id, nama_siswa, nilai, mapel, kelas')
            .in('kelas', classCandidates);
          if (globalNs && globalNs.length > 0) fbNs = globalNs;
        }
        if (fbNs && fbNs.length > 0) {
          nsData = fbNs.filter((r: any) => !r.kelas || normK(r.kelas) === targetClassNorm);
        }
      }

      // Recover any tujuan_pembelajaran referenced by nilai_siswa that weren't returned above
      const existingTpIds = new Set(currentTps.map(tp => tp.id));
      const missingTpIds = Array.from(
        new Set((nsData || []).map((r: any) => r.tp_id).filter((id: any) => id && !existingTpIds.has(id)))
      ) as string[];
      if (missingTpIds.length > 0) {
        const { data: extraTps } = await supabase
          .from('tujuan_pembelajaran')
          .select('id, kode_tp, deskripsi, kode_mapel, nama_mapel, kelas, urutan, semester, tahun_ajaran')
          .in('id', missingTpIds)
          .order('urutan', { ascending: true });
        if (extraTps && extraTps.length > 0) {
          const compatibleExtra = extraTps.filter((tp: any) =>
            (!tp.kelas || normK(tp.kelas) === targetClassNorm) &&
            (!tp.semester || normSem(tp.semester) === targetSemNorm) &&
            (!tp.tahun_ajaran || normTa(tp.tahun_ajaran) === targetTaNorm)
          );
          currentTps = [...currentTps, ...(compatibleExtra as TujuanPembelajaran[])];
        }
      }
      setTpList(currentTps);

      currentTps.forEach(tp => {
        if (tp.nama_mapel && !mapels.includes(tp.nama_mapel)) {
          mapels.push(tp.nama_mapel);
        }
      });
      (nsData || []).forEach((row: any) => {
        if (row.mapel && !isInvalidMapel(row.mapel) && !mapels.includes(row.mapel)) {
          mapels.push(row.mapel);
        }
      });
      // Deduplicate subjects by canonical kode_mapel (fallback to official name) so legacy aliases never duplicate
      const seenCanonicalKeys = new Set<string>();
      mapels = mapels.filter((m: string) => {
        const key = (
          resolveKodeMapel(m, selectedKelas, loadedMasterMapels) ||
          resolveNamaResmiMapel(m, null, loadedMasterMapels, selectedKelas)
        ).trim().toLowerCase();
        if (!key || seenCanonicalKeys.has(key)) return false;
        seenCanonicalKeys.add(key);
        return true;
      });
      mapels.sort();
      setActiveMapels(mapels);

      // 6. Fetch Asesmen Kolom (asesmen_kolom) - TP-scoped + Semester-level Sumatif
      const tpIds = currentTps.map(tp => tp.id);
      let currentCols: AsesmenKolom[] = [];
      if (tpIds.length > 0) {
        let akQuery = supabase
          .from('asesmen_kolom')
          .select('id, tp_id, kategori, jenis_sumatif, kode_mapel, nama_mapel, kelas, semester, tahun_ajaran, nama, bobot, urutan, keterangan')
          .in('tp_id', tpIds);
        if (sekolahId) akQuery = akQuery.eq('sekolah_id', sekolahId);
        let { data: akData } = await akQuery.order('urutan', { ascending: true });
        if ((!akData || akData.length === 0) && sekolahId) {
          const { data: fbAk } = await supabase
            .from('asesmen_kolom')
            .select('id, tp_id, kategori, jenis_sumatif, kode_mapel, nama_mapel, kelas, semester, tahun_ajaran, nama, bobot, urutan, keterangan')
            .in('tp_id', tpIds)
            .order('urutan', { ascending: true });
          if (fbAk && fbAk.length > 0) akData = fbAk;
        }
        currentCols = (akData || []) as AsesmenKolom[];
      }

      // Also fetch semester-level Sumatif columns (Mid Semester & Nilai Semester)
      let semAkQuery = supabase
        .from('asesmen_kolom')
        .select('id, tp_id, kategori, jenis_sumatif, nama_mapel, kelas, semester, tahun_ajaran, nama, bobot, urutan, keterangan')
        .is('tp_id', null)
        .eq('kategori', 'Sumatif')
        .in('kelas', classCandidates);
      if (sekolahId) semAkQuery = semAkQuery.eq('sekolah_id', sekolahId);
      const { data: semAkData } = await semAkQuery.order('urutan', { ascending: true });
      if (semAkData && semAkData.length > 0) {
        const compatibleSemCols = (semAkData as AsesmenKolom[]).filter(c =>
          (!c.semester || normSem(c.semester) === targetSemNorm) &&
          (!c.tahun_ajaran || normTa(c.tahun_ajaran) === targetTaNorm)
        );
        currentCols = [...currentCols, ...compatibleSemCols];
      }
      setColumnsList(currentCols);

      // 7. Map Nilai Siswa (nilai_siswa) to canonical student NISN
      if (nsData) {
        nsData.forEach((row: any) => {
          const targetNisn = resolveStudentNisn(row, sortedStudents);
          if (!targetNisn) return;
          if (!currentGrades[targetNisn]) currentGrades[targetNisn] = {};
          const numVal =
            row.nilai !== null && row.nilai !== undefined && row.nilai !== ''
              ? Number(row.nilai)
              : null;
          const parsed = numVal !== null && !isNaN(numVal) ? numVal : null;
          if (row.asesmen_id) {
            currentGrades[targetNisn][row.asesmen_id] = parsed;
          }
          if (row.tp_id) {
            currentGrades[targetNisn][`tp_${row.tp_id}`] = parsed;
          }
        });
      }
      setGradesMap(currentGrades);

      // 7b. Fetch bobot_nilai_mapel & compute per-mapel attendanceRates (100% aligned with GradebookView Matriks)
      let loadedBobotK = 40;
      let loadedBobotF = 30;
      let loadedBobotS = 30;
      let loadedStatusPoints: AttendanceStatusPoints = { ...DEFAULT_STATUS_POINTS };
      try {
        let bQ = supabase.from('pengaturan').select('value').eq('key', 'bobot_nilai_mapel');
        if (sekolahId) bQ = bQ.eq('sekolah_id', sekolahId);
        const { data: bData } = await bQ.maybeSingle();
        if (bData?.value) {
          const parsed = JSON.parse(bData.value);
          if (parsed.kehadiran !== undefined) {
            loadedBobotK = Number(parsed.kehadiran);
            loadedBobotF = Number(parsed.formatif);
            loadedBobotS = Number(parsed.sumatif);
            loadedStatusPoints = {
              hadir: typeof parsed.status_points?.hadir === 'number' ? parsed.status_points.hadir : 100,
              sakit: typeof parsed.status_points?.sakit === 'number' ? parsed.status_points.sakit : 75,
              izin: typeof parsed.status_points?.izin === 'number' ? parsed.status_points.izin : 75,
              terlambat: typeof parsed.status_points?.terlambat === 'number' ? parsed.status_points.terlambat : 75,
              alpa: typeof parsed.status_points?.alpa === 'number' ? parsed.status_points.alpa : 0,
            };
          }
        }
      } catch {
        // keep defaults
      }
      setBobotKehadiran(loadedBobotK);
      setBobotFormatif(loadedBobotF);
      setBobotSumatif(loadedBobotS);

      const getStatusPointValue = (rawStatus: string): number => {
        const st = (rawStatus || '').trim().toUpperCase();
        if (st === 'H' || st === 'HADIR') return loadedStatusPoints.hadir ?? 100;
        if (st === 'S' || st === 'SAKIT') return loadedStatusPoints.sakit ?? 75;
        if (st === 'I' || st === 'IZIN') return loadedStatusPoints.izin ?? 75;
        if (st === 'T' || st === 'TERLAMBAT') return loadedStatusPoints.terlambat ?? 75;
        if (st === 'A' || st === 'ALPA') return loadedStatusPoints.alpa ?? 0;
        if (st === 'B' || st === 'BOLOS') return loadedStatusPoints.bolos ?? loadedStatusPoints.alpa ?? 0;
        if (st.includes('HADIR') || st.includes('BEBAS')) return loadedStatusPoints.hadir ?? 100;
        if (st.includes('SAKIT')) return loadedStatusPoints.sakit ?? 75;
        if (st.includes('IZIN') || st.includes('DINAS')) return loadedStatusPoints.izin ?? 75;
        if (st.includes('TERLAMBAT')) return loadedStatusPoints.terlambat ?? 75;
        if (st.includes('ALPA') || st.includes('BOLOS')) return loadedStatusPoints.alpa ?? 0;
        return 0;
      };

      const computedMapelRates: Record<string, Record<string, number>> = {};
      mapels.forEach(mapel => {
        const targetKode = resolveKodeMapel(mapel, selectedKelas, loadedMasterMapels);
        const normTargetMapel = resolveNamaResmiMapel(mapel, targetKode, loadedMasterMapels, selectedKelas).trim().toLowerCase();
        const jDataForMapel = jAttData.filter(
          (j: any) =>
            (!j.tanggal || (j.tanggal >= startDate && j.tanggal <= endDate)) &&
            isSameMapelScope(
              { kode_mapel: j.kode_mapel, mapel: j.mapel, kelas: j.kelas || selectedKelas },
              { kode_mapel: targetKode, mapel, kelas: selectedKelas },
              loadedMasterMapels
            )
        );
        const sessions = Array.from({ length: 16 }, () => ({
          journalId: null as string | null,
          isRecorded: false,
          attendanceMap: {} as Record<string, string>,
        }));
        jDataForMapel.forEach((j: any) => {
          const parsedMap = j.absensi_siswa ? parseLegacyOrModernAttendance(j.absensi_siswa) : {};
          const num = parseInt(j.pertemuan_ke || '', 10);
          if (!isNaN(num) && num >= 1 && num <= 16) {
            sessions[num - 1] = {
              journalId: j.id || null,
              isRecorded: Boolean(j.absensi_siswa && Object.keys(parsedMap).length > 0),
              attendanceMap: parsedMap,
            };
          } else {
            const openSlot = sessions.find(s => !s.isRecorded && !s.journalId);
            if (openSlot) {
              openSlot.journalId = j.id || null;
              openSlot.isRecorded = Boolean(j.absensi_siswa && Object.keys(parsedMap).length > 0);
              openSlot.attendanceMap = parsedMap;
            }
          }
        });
        const studentEarnedPoints: Record<string, number> = {};
        sessions.forEach(sess => {
          Object.entries(sess.attendanceMap).forEach(([key, status]) => {
            studentEarnedPoints[key] = (studentEarnedPoints[key] || 0) + getStatusPointValue(String(status));
          });
        });
        const recordedSessionsCount = sessions.filter(s => Object.keys(s.attendanceMap).length > 0).length;
        const unrecordedCount = sessions.length - recordedSessionsCount;
        const totalPossiblePoints = sessions.length * 100;
        const rates: Record<string, number> = {};
        sortedStudents.forEach((s: any) => {
          const totalEarned =
            studentEarnedPoints[s.nisn] ??
            (s.nama_siswa
              ? (studentEarnedPoints[s.nama_siswa] ?? studentEarnedPoints[s.nama_siswa.trim().toLowerCase()])
              : undefined) ??
            (s.id ? studentEarnedPoints[s.id] : 0) ??
            0;
          const rateActual = ((totalEarned + unrecordedCount * 100) / totalPossiblePoints) * 100;
          rates[s.nisn] = parseFloat(Math.min(100, Math.max(0, rateActual)).toFixed(1));
        });
        computedMapelRates[normTargetMapel] = rates;
      });
      setMapelAttendanceRates(computedMapelRates);

      // 8. Load saved teacher notes from database Supabase (pengaturan) with localStorage fallback
      const notesKey = `sipjam_rapor_catatan_${selectedKelas}_${selectedSemester}_${selectedTahunAjaran}`;
      let loadedNotes: Record<string, string> = {};
      try {
        let nQuery = supabase.from('pengaturan').select('value').eq('key', notesKey);
        if (sekolahId) nQuery = nQuery.eq('sekolah_id', sekolahId);
        const { data: nDb } = await nQuery.maybeSingle();
        if (nDb?.value) {
          try {
            const parsed = JSON.parse(nDb.value);
            if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
              loadedNotes = parsed;
              if (typeof window !== 'undefined') {
                try { localStorage.setItem(notesKey, nDb.value); } catch {}
              }
            }
          } catch (jsonErr) {
            console.warn('[RaporView] Malformed cloud notes JSON:', jsonErr);
          }
        }
      } catch (err) {
        console.warn('[RaporView] Cloud notes load error:', err);
      }
      if ((!loadedNotes || typeof loadedNotes !== 'object' || Array.isArray(loadedNotes) || Object.keys(loadedNotes).length === 0) && typeof window !== 'undefined') {
        const savedNotes = localStorage.getItem(notesKey);
        if (savedNotes) {
          try {
            const parsed = JSON.parse(savedNotes);
            if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
              loadedNotes = parsed;
            }
          } catch {
            // ignore parsing error
          }
        }
      }
      if (!loadedNotes || typeof loadedNotes !== 'object' || Array.isArray(loadedNotes)) {
        loadedNotes = {};
      }
      catatanRef.current = loadedNotes;
      setCatatanWaliMap(loadedNotes);

      // 9. Load saved Kokurikuler & Ekstrakurikuler from database Supabase (pengaturan) with localStorage fallback
      const loadPengaturanMap = async <T,>(storageKey: string): Promise<Record<string, T>> => {
        let loaded: Record<string, T> = {};
        try {
          let q = supabase.from('pengaturan').select('value').eq('key', storageKey);
          if (sekolahId) q = q.eq('sekolah_id', sekolahId);
          const { data: dbRow } = await q.maybeSingle();
          if (dbRow?.value) {
            const parsed = JSON.parse(dbRow.value);
            if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
              loaded = parsed;
              if (typeof window !== 'undefined') {
                try { localStorage.setItem(storageKey, dbRow.value); } catch {}
              }
            }
          }
        } catch (err) {
          console.warn(`[RaporView] Cloud load error (${storageKey}):`, err);
        }
        if (Object.keys(loaded).length === 0 && typeof window !== 'undefined') {
          const savedLocal = localStorage.getItem(storageKey);
          if (savedLocal) {
            try {
              const parsed = JSON.parse(savedLocal);
              if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
                loaded = parsed;
              }
            } catch {
              // ignore parsing error
            }
          }
        }
        return loaded;
      };

      const kokurikulerKey = `sipjam_rapor_kokurikuler_${selectedKelas}_${selectedSemester}_${selectedTahunAjaran}`;
      const ekskulKey = `sipjam_rapor_ekskul_${selectedKelas}_${selectedSemester}_${selectedTahunAjaran}`;
      const identitasKey = `sipjam_rapor_identitas_${selectedKelas}_${selectedTahunAjaran}`;
      const kenaikanKey = `sipjam_rapor_kenaikan_${selectedKelas}_${selectedSemester}_${selectedTahunAjaran}`;
      const [loadedKokurikuler, loadedEkskul, loadedIdentitas, loadedKenaikan] = await Promise.all([
        loadPengaturanMap<string>(kokurikulerKey),
        loadPengaturanMap<EkstrakurikulerItem[]>(ekskulKey),
        loadPengaturanMap<RaporIdentitasData>(identitasKey),
        loadPengaturanMap<string>(kenaikanKey),
      ]);
      // Merge DB data_siswa optional identity columns with pengaturan overrides (prefer non-empty master base data)
      const pickIdentitasVal = (dbVal?: string | null, cfgVal?: string | null) => {
        const dbStr = (dbVal ?? '').trim();
        if (dbStr) return dbVal ?? '';
        return cfgVal ?? '';
      };
      const mergedIdentitas: Record<string, RaporIdentitasData> = { ...loadedIdentitas };
      sortedStudents.forEach((st: StudentItem) => {
        const existing = mergedIdentitas[st.nisn] || {};
        mergedIdentitas[st.nisn] = {
          nis: pickIdentitasVal(st.nis, existing.nis),
          tempat_lahir: pickIdentitasVal(st.tempat_lahir, existing.tempat_lahir),
          tanggal_lahir: pickIdentitasVal(st.tanggal_lahir, existing.tanggal_lahir),
          status_keluarga: pickIdentitasVal(st.status_keluarga, existing.status_keluarga),
          anak_ke: pickIdentitasVal(st.anak_ke, existing.anak_ke),
          alamat: pickIdentitasVal(st.alamat, existing.alamat),
          sekolah_asal: pickIdentitasVal(st.sekolah_asal, existing.sekolah_asal),
          diterima_kelas: pickIdentitasVal(st.diterima_kelas, existing.diterima_kelas),
          diterima_tanggal: pickIdentitasVal(st.diterima_tanggal, existing.diterima_tanggal),
          nama_ayah: pickIdentitasVal(st.nama_ayah, existing.nama_ayah),
          nama_ibu: pickIdentitasVal(st.nama_ibu, existing.nama_ibu),
          alamat_ortu: pickIdentitasVal(st.alamat_ortu, existing.alamat_ortu),
          pekerjaan_ayah: pickIdentitasVal(st.pekerjaan_ayah, existing.pekerjaan_ayah),
          pekerjaan_ibu: pickIdentitasVal(st.pekerjaan_ibu, existing.pekerjaan_ibu),
          nama_wali: pickIdentitasVal(st.nama_wali, existing.nama_wali),
          alamat_wali: pickIdentitasVal(st.alamat_wali, existing.alamat_wali),
          pekerjaan_wali: pickIdentitasVal(st.pekerjaan_wali, existing.pekerjaan_wali),
          telp_wali: pickIdentitasVal(st.telp_wali, existing.telp_wali),
        };
      });
      kokurikulerRef.current = loadedKokurikuler;
      setKokurikulerMap(loadedKokurikuler);
      ekskulRef.current = loadedEkskul;
      setEkstrakurikulerMap(loadedEkskul);
      identitasRef.current = mergedIdentitas;
      setIdentitasMap(mergedIdentitas);
      kenaikanRef.current = loadedKenaikan;
      setKenaikanKelasMap(loadedKenaikan);

      // 10. Load saved report print date (per school + semester + tahun ajaran)
      const tanggalCetakKey = `sipjam_rapor_tanggal_cetak_${selectedSemester}_${selectedTahunAjaran}`;
      let loadedTanggalCetak = '';
      try {
        let tq = supabase.from('pengaturan').select('value').eq('key', tanggalCetakKey);
        if (sekolahId) tq = tq.eq('sekolah_id', sekolahId);
        const { data: tDb } = await tq.maybeSingle();
        if (tDb?.value && ISO_DATE_RE.test(String(tDb.value).trim())) {
          loadedTanggalCetak = String(tDb.value).trim();
          if (typeof window !== 'undefined') {
            try { localStorage.setItem(tanggalCetakKey, loadedTanggalCetak); } catch {}
          }
        }
      } catch (err) {
        console.warn('[RaporView] Cloud tanggal cetak load error:', err);
      }
      if (!loadedTanggalCetak && typeof window !== 'undefined') {
        try {
          const localVal = localStorage.getItem(tanggalCetakKey);
          if (localVal && ISO_DATE_RE.test(localVal.trim())) {
            loadedTanggalCetak = localVal.trim();
          }
        } catch {
          // ignore
        }
      }
      const effectiveTanggalCetak = loadedTanggalCetak || getTodayWitaIso();
      tanggalCetakRef.current = effectiveTanggalCetak;
      setTanggalCetakRapor(effectiveTanggalCetak);
    } catch (err: any) {
      if (currentReqId === fetchClassRequestId.current) {
        console.error('Error fetching class data for rapor:', err);
        showToast('Gagal memuat data kelas untuk rapor', 'error');
      }
    } finally {
      if (currentReqId === fetchClassRequestId.current) {
        setIsLoading(false);
      }
    }
  }, [selectedKelas, sekolahId, selectedSemester, selectedTahunAjaran]);

  useEffect(() => {
    fetchClassData();
  }, [fetchClassData]);

  const wasActiveRef = useRef(Boolean(isActive));
  useEffect(() => {
    if (isActive && !wasActiveRef.current) {
      fetchClassData();
    }
    wasActiveRef.current = Boolean(isActive);
  }, [isActive, fetchClassData]);

  // Save Catatan Wali to database Supabase & localStorage
  const saveCatatanToSupabase = useCallback(async (dataToSave: Record<string, string>, options: { throwOnError?: boolean } = {}) => {
    if (isTataUsaha || !selectedKelas) return false;
    setIsSaving(true);
    setSaveStatus('Menyimpan...');
    const notesKey = `sipjam_rapor_catatan_${selectedKelas}_${selectedSemester}_${selectedTahunAjaran}`;
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(notesKey, JSON.stringify(dataToSave));
      } catch {
        // ignore
      }
    }
    try {
      const payload: any = {
        key: notesKey,
        value: JSON.stringify(dataToSave)
      };
      if (sekolahId) payload.sekolah_id = sekolahId;

      const conflictTarget = sekolahId ? 'sekolah_id,key' : 'key';
      const { error } = await supabase.from('pengaturan').upsert(payload, { onConflict: conflictTarget });
      if (error) throw error;
      setSaveStatus('Tersimpan di database');
      return true;
    } catch (err) {
      console.error('Error saving catatan to database:', err);
      setSaveStatus('Tersimpan lokal');
      if (options.throwOnError) throw err;
      return false;
    } finally {
      setIsSaving(false);
    }
  }, [selectedKelas, selectedSemester, selectedTahunAjaran, sekolahId]);

  // Generic helper to persist rapor section maps to Supabase pengaturan & localStorage
  const savePengaturanMap = useCallback(
    async (storageKey: string, dataToSave: unknown, options: { throwOnError?: boolean } = {}) => {
      if (isTataUsaha || !selectedKelas) return false;
      setIsSaving(true);
      setSaveStatus('Menyimpan...');
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem(storageKey, JSON.stringify(dataToSave));
        } catch {
          // ignore
        }
      }
      try {
        const payload: any = {
          key: storageKey,
          value: JSON.stringify(dataToSave)
        };
        if (sekolahId) payload.sekolah_id = sekolahId;

        const conflictTarget = sekolahId ? 'sekolah_id,key' : 'key';
        const { error } = await supabase.from('pengaturan').upsert(payload, { onConflict: conflictTarget });
        if (error) throw error;
        setSaveStatus('Tersimpan di database');
        return true;
      } catch (err) {
        console.error(`Error saving ${storageKey} to database:`, err);
        setSaveStatus('Tersimpan lokal');
        if (options.throwOnError) throw err;
        return false;
      } finally {
        setIsSaving(false);
      }
    },
    [isTataUsaha, selectedKelas, sekolahId]
  );

  const saveKokurikulerToSupabase = useCallback(
    (dataToSave: Record<string, string>, options: { throwOnError?: boolean } = {}) =>
      savePengaturanMap(`sipjam_rapor_kokurikuler_${selectedKelas}_${selectedSemester}_${selectedTahunAjaran}`, dataToSave, options),
    [savePengaturanMap, selectedKelas, selectedSemester, selectedTahunAjaran]
  );

  const saveEkskulToSupabase = useCallback(
    (dataToSave: Record<string, EkstrakurikulerItem[]>, options: { throwOnError?: boolean } = {}) =>
      savePengaturanMap(`sipjam_rapor_ekskul_${selectedKelas}_${selectedSemester}_${selectedTahunAjaran}`, dataToSave, options),
    [savePengaturanMap, selectedKelas, selectedSemester, selectedTahunAjaran]
  );

  const saveIdentitasToSupabase = useCallback(
    async (dataToSave: Record<string, RaporIdentitasData>, options: { throwOnError?: boolean } = {}) => {
      const ok = await savePengaturanMap(`sipjam_rapor_identitas_${selectedKelas}_${selectedTahunAjaran}`, dataToSave, options);
      // Best-effort sync to data_siswa optional columns (gracefully ignores schema cache mismatch if migration pending)
      if (!isTataUsaha && selectedStudent?.id && dataToSave[selectedStudent.nisn]) {
        const d = dataToSave[selectedStudent.nisn];
        try {
          await supabase
            .from('data_siswa')
            .update({
              nis: d.nis || null,
              tempat_lahir: d.tempat_lahir || null,
              tanggal_lahir: d.tanggal_lahir || null,
              status_keluarga: d.status_keluarga || null,
              anak_ke: d.anak_ke || null,
              alamat: d.alamat || null,
              sekolah_asal: d.sekolah_asal || null,
              diterima_kelas: d.diterima_kelas || null,
              diterima_tanggal: d.diterima_tanggal || null,
              nama_ayah: d.nama_ayah || null,
              nama_ibu: d.nama_ibu || null,
              alamat_ortu: d.alamat_ortu || null,
              pekerjaan_ayah: d.pekerjaan_ayah || null,
              pekerjaan_ibu: d.pekerjaan_ibu || null,
              nama_wali: d.nama_wali || null,
              alamat_wali: d.alamat_wali || null,
              pekerjaan_wali: d.pekerjaan_wali || null,
              telp_wali: d.telp_wali || null,
            })
            .eq('id', selectedStudent.id);
        } catch {
          // Schema-cache resilient: pengaturan already persisted
        }
      }
      return ok;
    },
    [isTataUsaha, savePengaturanMap, selectedKelas, selectedStudent, selectedTahunAjaran]
  );

  const saveKenaikanToSupabase = useCallback(
    (dataToSave: Record<string, string>, options: { throwOnError?: boolean } = {}) =>
      savePengaturanMap(`sipjam_rapor_kenaikan_${selectedKelas}_${selectedSemester}_${selectedTahunAjaran}`, dataToSave, options),
    [savePengaturanMap, selectedKelas, selectedSemester, selectedTahunAjaran]
  );

  const saveTanggalCetakToSupabase = useCallback(
    async (dateValue: string, options: { throwOnError?: boolean } = {}) => {
      if (!canEditTanggalCetak) return false;
      const cleanDate = ISO_DATE_RE.test(dateValue.trim()) ? dateValue.trim() : getTodayWitaIso();
      const storageKey = `sipjam_rapor_tanggal_cetak_${selectedSemester}_${selectedTahunAjaran}`;
      setIsSaving(true);
      setSaveStatus('Menyimpan...');
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem(storageKey, cleanDate);
        } catch {
          // ignore
        }
      }
      try {
        const payload: any = {
          key: storageKey,
          value: cleanDate
        };
        if (sekolahId) payload.sekolah_id = sekolahId;

        const conflictTarget = sekolahId ? 'sekolah_id,key' : 'key';
        const { error } = await supabase.from('pengaturan').upsert(payload, { onConflict: conflictTarget });
        if (error) throw error;
        setSaveStatus('Tersimpan di database');
        return true;
      } catch (err) {
        console.error('Error saving tanggal cetak rapor to database:', err);
        setSaveStatus('Tersimpan lokal');
        if (options.throwOnError) throw err;
        return false;
      } finally {
        setIsSaving(false);
      }
    },
    [canEditTanggalCetak, selectedSemester, selectedTahunAjaran, sekolahId]
  );

  const handleTanggalCetakChange = (rawDate: string) => {
    if (!canEditTanggalCetak) return;
    const nextDate = ISO_DATE_RE.test(rawDate.trim()) ? rawDate.trim() : getTodayWitaIso();
    tanggalCetakRef.current = nextDate;
    setTanggalCetakRapor(nextDate);
    const storageKey = `sipjam_rapor_tanggal_cetak_${selectedSemester}_${selectedTahunAjaran}`;
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(storageKey, nextDate);
      } catch {
        // ignore
      }
    }
    if (tanggalCetakDebounceRef.current) clearTimeout(tanggalCetakDebounceRef.current);
    tanggalCetakDebounceRef.current = setTimeout(() => {
      saveTanggalCetakToSupabase(nextDate);
    }, 300);
  };

  // Handle Catatan Change with Debounced Auto-save
  const handleCatatanChange = (nisn: string, text: string) => {
    const updated = { ...catatanRef.current, [nisn]: text };
    catatanRef.current = updated;
    setCatatanWaliMap(updated);
    const notesKey = `sipjam_rapor_catatan_${selectedKelas}_${selectedSemester}_${selectedTahunAjaran}`;
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(notesKey, JSON.stringify(updated));
      } catch {
        // ignore
      }
    }
    if (catatanDebounceRef.current) clearTimeout(catatanDebounceRef.current);
    catatanDebounceRef.current = setTimeout(() => {
      saveCatatanToSupabase(updated);
    }, 800);
  };

  // Handle Kokurikuler Change with Debounced Auto-save
  const handleKokurikulerChange = (nisn: string, text: string) => {
    const updated = { ...kokurikulerRef.current, [nisn]: text };
    kokurikulerRef.current = updated;
    setKokurikulerMap(updated);
    const kokurikulerKey = `sipjam_rapor_kokurikuler_${selectedKelas}_${selectedSemester}_${selectedTahunAjaran}`;
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(kokurikulerKey, JSON.stringify(updated));
      } catch {
        // ignore
      }
    }
    if (kokurikulerDebounceRef.current) clearTimeout(kokurikulerDebounceRef.current);
    kokurikulerDebounceRef.current = setTimeout(() => {
      saveKokurikulerToSupabase(updated);
    }, 800);
  };

  // Handle Ekstrakurikuler Change with Debounced Auto-save
  const handleEkskulChange = (nisn: string, items: EkstrakurikulerItem[]) => {
    const updated = { ...ekskulRef.current, [nisn]: items };
    ekskulRef.current = updated;
    setEkstrakurikulerMap(updated);
    const ekskulKey = `sipjam_rapor_ekskul_${selectedKelas}_${selectedSemester}_${selectedTahunAjaran}`;
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(ekskulKey, JSON.stringify(updated));
      } catch {
        // ignore
      }
    }
    if (ekskulDebounceRef.current) clearTimeout(ekskulDebounceRef.current);
    ekskulDebounceRef.current = setTimeout(() => {
      saveEkskulToSupabase(updated);
    }, 800);
  };

  const handleIdentitasChange = (nisn: string, field: keyof RaporIdentitasData, value: string) => {
    const prevStudent = identitasRef.current[nisn] || {};
    const updated = { ...identitasRef.current, [nisn]: { ...prevStudent, [field]: value } };
    identitasRef.current = updated;
    setIdentitasMap(updated);
    const identitasKey = `sipjam_rapor_identitas_${selectedKelas}_${selectedTahunAjaran}`;
    if (typeof window !== 'undefined') {
      try { localStorage.setItem(identitasKey, JSON.stringify(updated)); } catch {}
    }
    if (identitasDebounceRef.current) clearTimeout(identitasDebounceRef.current);
    identitasDebounceRef.current = setTimeout(() => {
      saveIdentitasToSupabase(updated);
    }, 800);
  };

  const handleKenaikanChange = (nisn: string, value: string) => {
    const updated = { ...kenaikanRef.current, [nisn]: value };
    kenaikanRef.current = updated;
    setKenaikanKelasMap(updated);
    const kenaikanKey = `sipjam_rapor_kenaikan_${selectedKelas}_${selectedSemester}_${selectedTahunAjaran}`;
    if (typeof window !== 'undefined') {
      try { localStorage.setItem(kenaikanKey, JSON.stringify(updated)); } catch {}
    }
    if (kenaikanDebounceRef.current) clearTimeout(kenaikanDebounceRef.current);
    kenaikanDebounceRef.current = setTimeout(() => {
      saveKenaikanToSupabase(updated);
    }, 800);
  };

  // Manual save trigger for Admin & Wali Kelas
  const handleManualSave = async () => {
    if (isTataUsaha) return;
    if (!selectedKelas) {
      showToast('Peringatan', 'Pilih kelas terlebih dahulu sebelum menyimpan rapor.', 'warning');
      return;
    }
    try {
      if (catatanDebounceRef.current) clearTimeout(catatanDebounceRef.current);
      if (kokurikulerDebounceRef.current) clearTimeout(kokurikulerDebounceRef.current);
      if (ekskulDebounceRef.current) clearTimeout(ekskulDebounceRef.current);
      if (identitasDebounceRef.current) clearTimeout(identitasDebounceRef.current);
      if (kenaikanDebounceRef.current) clearTimeout(kenaikanDebounceRef.current);
      if (tanggalCetakDebounceRef.current) clearTimeout(tanggalCetakDebounceRef.current);
      setIsSaving(true);
      const [catatanOk, kokurikulerOk, ekskulOk, identitasOk, kenaikanOk, tanggalOk] = await Promise.all([
        saveCatatanToSupabase(catatanRef.current, { throwOnError: true }),
        saveKokurikulerToSupabase(kokurikulerRef.current, { throwOnError: true }),
        saveEkskulToSupabase(ekskulRef.current, { throwOnError: true }),
        saveIdentitasToSupabase(identitasRef.current, { throwOnError: true }),
        saveKenaikanToSupabase(kenaikanRef.current, { throwOnError: true }),
        canEditTanggalCetak ? saveTanggalCetakToSupabase(tanggalCetakRef.current, { throwOnError: true }) : Promise.resolve(true),
      ]);
      if (catatanOk && kokurikulerOk && ekskulOk && identitasOk && kenaikanOk && tanggalOk) {
        showToast('Tersimpan', 'Identitas, catatan wali, kokurikuler, dan ekstrakurikuler berhasil disimpan ke database.', 'success');
      } else {
        showToast('Penyimpanan Lokal', 'Data disimpan di penyimpanan lokal.', 'info');
      }
    } catch (err: any) {
      showToast('Tersimpan Lokal', 'Data tersimpan di perangkat ini, namun gagal menyinkronkan ke server: ' + (err.message || 'Koneksi terputus'), 'warning');
    } finally {
      setIsSaving(false);
    }
  };

  // Compute Kurikulum Merdeka subject scores & descriptions from real Supabase data
  // Aligned 100% with GradebookView calculateStudentSemesterStats (Matriks Nilai Akhir)
  const getStudentSubjectScores = useCallback(
    (student: StudentItem): SubjectScoreItem[] => {
      if (activeMapels.length === 0) return [];

      const eligibleMapels = activeMapels.filter(mapel => isStudentEligibleForSubject(student, mapel));
      const fsTotal = bobotFormatif + bobotSumatif;

      const rawSubjectScores = eligibleMapels.map(mapel => {
        const targetKode = resolveKodeMapel(mapel, selectedKelas, masterMapelList);
        const officialName = resolveNamaResmiMapel(mapel, targetKode, masterMapelList, selectedKelas);
        const normTargetMapel = officialName.trim().toLowerCase();
        const subjectTps = tpList.filter(tp =>
          (tp.nama_mapel || '').trim().toLowerCase() === mapel.trim().toLowerCase() ||
          isSameMapelScope(
            { kode_mapel: (tp as any).kode_mapel, nama_mapel: tp.nama_mapel, kelas: tp.kelas || selectedKelas },
            { kode_mapel: targetKode, nama_mapel: mapel, kelas: selectedKelas },
            masterMapelList
          )
        );

        const allAvgF: number[] = [];
        const allAvgS: number[] = [];

        const tpScoresList = subjectTps.map(tp => {
          const cols = columnsList.filter(c => c.tp_id === tp.id);
          const fCols = cols.filter(c => c.kategori === 'Formatif');
          const sCols = cols.filter(c => c.kategori === 'Sumatif');

          let sumF = 0, wF = 0;
          fCols.forEach(c => {
            const val = gradesMap[student.nisn]?.[c.id];
            if (val !== null && val !== undefined && !isNaN(val)) {
              const w = c.bobot ? Number(c.bobot) : 1;
              sumF += val * w;
              wF += w;
            }
          });
          const avgF = wF > 0 ? parseFloat((sumF / wF).toFixed(1)) : null;
          if (avgF !== null) allAvgF.push(avgF);

          let sumS = 0, wS = 0;
          sCols.forEach(c => {
            const val = gradesMap[student.nisn]?.[c.id];
            if (val !== null && val !== undefined && !isNaN(val)) {
              const w = c.bobot ? Number(c.bobot) : 1;
              sumS += val * w;
              wS += w;
            }
          });
          const avgS = wS > 0 ? parseFloat((sumS / wS).toFixed(1)) : null;
          if (avgS !== null) allAvgS.push(avgS);

          let score: number | null = null;
          if (avgF !== null && avgS !== null && fsTotal > 0) {
            score = parseFloat((avgF * (bobotFormatif / fsTotal) + avgS * (bobotSumatif / fsTotal)).toFixed(1));
          } else if (avgS !== null) {
            score = parseFloat(avgS.toFixed(1));
          } else if (avgF !== null) {
            score = parseFloat(avgF.toFixed(1));
          } else if (gradesMap[student.nisn]?.[`tp_${tp.id}`] !== undefined) {
            score = gradesMap[student.nisn]?.[`tp_${tp.id}`];
          }

          return {
            kode: tp.kode_tp,
            deskripsi: tp.deskripsi,
            score
          };
        });

        // Include semester-level Sumatif columns (Mid Semester & Nilai Semester) in Sumatif scope
        const semesterSumatifForSubject = columnsList.filter(
          c =>
            c.tp_id === null &&
            c.kategori === 'Sumatif' &&
            isSameMapelScope(
              { kode_mapel: (c as any).kode_mapel, nama_mapel: c.nama_mapel, kelas: c.kelas || selectedKelas },
              { kode_mapel: targetKode, nama_mapel: mapel, kelas: selectedKelas },
              masterMapelList
            )
        );
        let sumSemS = 0;
        let wSemS = 0;
        allAvgS.forEach(s => {
          sumSemS += s;
          wSemS += 1;
        });
        semesterSumatifForSubject.forEach(c => {
          const val = gradesMap[student.nisn]?.[c.id];
          const num = val !== null && val !== undefined && !isNaN(val) ? Number(val) : null;
          if (num !== null) {
            const w = c.bobot ? Number(c.bobot) : 1;
            sumSemS += num * w;
            wSemS += w;
          }
        });
        const avgFormatifSubject = allAvgF.length > 0 ? allAvgF.reduce((a, b) => a + b, 0) / allAvgF.length : null;
        const avgSumatifSubject = wSemS > 0 ? sumSemS / wSemS : null;
        const kehadiranScore = mapelAttendanceRates[normTargetMapel]?.[student.nisn] ?? 100;

        const res = generateKurikulumMerdekaDeskripsi(student.nama_siswa, tpScoresList);

        let nilaiAkhir: number | null = null;
        if (avgFormatifSubject !== null && avgSumatifSubject !== null) {
          nilaiAkhir =
            kehadiranScore * (bobotKehadiran / 100) +
            avgFormatifSubject * (bobotFormatif / 100) +
            avgSumatifSubject * (bobotSumatif / 100);
        }

        let predikat = res.predikat;
        let predikatBadge = res.predikatBadge;
        if (typeof nilaiAkhir === 'number' && !isNaN(nilaiAkhir)) {
          if (nilaiAkhir >= 85) {
            predikat = 'Sangat Baik (A)';
            predikatBadge = 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300';
          } else if (nilaiAkhir >= 75) {
            predikat = 'Baik (B)';
            predikatBadge = 'bg-teal-500/15 text-[#0F766E] dark:text-teal-300';
          } else if (nilaiAkhir >= 65) {
            predikat = 'Cukup (C)';
            predikatBadge = 'bg-amber-500/15 text-amber-700 dark:text-amber-300';
          } else {
            predikat = 'Perlu Bimbingan (D)';
            predikatBadge = 'bg-red-500/15 text-red-700 dark:text-red-300';
          }
        }

        return {
          namaMapel: officialName,
          kodeMapel: targetKode,
          nilaiAkhir,
          predikat,
          predikatBadge,
          deskripsiCapaian: res.deskripsiCapaian,
          tpScores: tpScoresList,
        };
      })
      .filter((item): item is typeof item & { nilaiAkhir: number } => typeof item.nilaiAkhir === 'number' && !isNaN(item.nilaiAkhir) && item.nilaiAkhir >= 0)
      .filter((item, idx, arr) => {
        const key = item.namaMapel.trim().toLowerCase();
        return arr.findIndex(other => other.namaMapel.trim().toLowerCase() === key) === idx;
      });

      return finalizeRaporSubjectScores(rawSubjectScores, {
        kelas: selectedKelas,
        studentName: student.nama_siswa,
        masterMapelList,
        describeCombinedTps: (studentName, tps) =>
          generateKurikulumMerdekaDeskripsi(studentName, tps).deskripsiCapaian,
      });
    },
    [activeMapels, tpList, columnsList, gradesMap, bobotKehadiran, bobotFormatif, bobotSumatif, mapelAttendanceRates, masterMapelList, selectedKelas]
  );

  // Filtered students for table search
  const filteredStudents = useMemo(() => {
    if (!searchQuery.trim()) return students;
    const q = searchQuery.toLowerCase();
    return students.filter(
      s => s.nama_siswa.toLowerCase().includes(q) || s.nisn.toLowerCase().includes(q)
    );
  }, [students, searchQuery]);

  // Bulk selection derived helpers
  const selectedBulkNisnSet = useMemo(() => new Set(selectedBulkNisns), [selectedBulkNisns]);
  const targetBulkStudents = useMemo(() => {
    if (selectedBulkNisns.length > 0) {
      return students.filter(s => selectedBulkNisnSet.has(s.nisn));
    }
    return filteredStudents;
  }, [students, filteredStudents, selectedBulkNisns.length, selectedBulkNisnSet]);

  const allFilteredSelected =
    filteredStudents.length > 0 && filteredStudents.every(s => selectedBulkNisnSet.has(s.nisn));
  const someFilteredSelected =
    !allFilteredSelected && filteredStudents.some(s => selectedBulkNisnSet.has(s.nisn));

  useEffect(() => {
    if (selectAllCheckboxRef.current) {
      selectAllCheckboxRef.current.indeterminate = someFilteredSelected;
    }
  }, [someFilteredSelected]);

  const toggleBulkStudent = useCallback((nisn: string) => {
    setSelectedBulkNisns(prev =>
      prev.includes(nisn) ? prev.filter(item => item !== nisn) : [...prev, nisn]
    );
  }, []);

  const toggleSelectAllFiltered = useCallback(() => {
    const visibleNisns = filteredStudents.map(s => s.nisn);
    setSelectedBulkNisns(prev => {
      const prevSet = new Set(prev);
      const everyVisibleSelected = visibleNisns.length > 0 && visibleNisns.every(n => prevSet.has(n));
      if (everyVisibleSelected) {
        return prev.filter(n => !visibleNisns.includes(n));
      }
      const next = new Set(prev);
      visibleNisns.forEach(n => next.add(n));
      return Array.from(next);
    });
  }, [filteredStudents]);

  // Overall student average across graded subjects
  const studentAverageMap = useMemo(() => {
    const map: Record<string, { avg: number | string; predikat: string }> = {};
    students.forEach(s => {
      const scores = getStudentSubjectScores(s);
      const gradedScores = scores.filter(sc => typeof sc.nilaiAkhir === 'number' && !isNaN(sc.nilaiAkhir));
      if (gradedScores.length === 0) {
        map[s.nisn] = { avg: '-', predikat: '-' };
      } else {
        const total = gradedScores.reduce((acc, curr) => acc + (curr.nilaiAkhir as number), 0);
        const avg = parseFloat((total / gradedScores.length).toFixed(1));
        let predikat = 'Perlu Bimbingan (D)';
        if (avg >= 85) predikat = 'Sangat Baik (A)';
        else if (avg >= 75) predikat = 'Baik (B)';
        else if (avg >= 65) predikat = 'Cukup (C)';
        map[s.nisn] = { avg, predikat };
      }
    });
    return map;
  }, [students, getStudentSubjectScores]);

  // Class-wide subject average & overall class average for student progress chart
  const { classSubjectAverageMap, overallClassAverage } = useMemo(() => {
    const subjectTotals: Record<string, { sum: number; count: number }> = {};
    let classAvgSum = 0;
    let classAvgCount = 0;

    students.forEach(s => {
      const scores = getStudentSubjectScores(s);
      const graded = scores.filter(sc => typeof sc.nilaiAkhir === 'number' && !isNaN(sc.nilaiAkhir));
      if (graded.length > 0) {
        const studentMean = graded.reduce((acc, c) => acc + (c.nilaiAkhir as number), 0) / graded.length;
        classAvgSum += studentMean;
        classAvgCount += 1;
      }
      graded.forEach(sc => {
        if (!subjectTotals[sc.namaMapel]) {
          subjectTotals[sc.namaMapel] = { sum: 0, count: 0 };
        }
        subjectTotals[sc.namaMapel].sum += sc.nilaiAkhir as number;
        subjectTotals[sc.namaMapel].count += 1;
      });
    });

    const map: Record<string, number> = {};
    Object.entries(subjectTotals).forEach(([mapel, agg]) => {
      if (agg.count > 0) {
        map[mapel] = parseFloat((agg.sum / agg.count).toFixed(1));
      }
    });

    return {
      classSubjectAverageMap: map,
      overallClassAverage: classAvgCount > 0 ? parseFloat((classAvgSum / classAvgCount).toFixed(1)) : null
    };
  }, [students, getStudentSubjectScores]);

  // Handle GPS-verified print
  const handlePrintRapor = async () => {
    setIsPrinting(true);
    const origTitle = typeof document !== 'undefined' && !document.title.startsWith('E-Rapor_') ? document.title : 'SIPJAM';
    const cleanTa = selectedTahunAjaran.replace(/\//g, '-');
    const studentName = selectedStudent?.nama_siswa || 'Siswa';
    const printDocTitle = `E-Rapor_${studentName}_Kelas_${selectedKelas}_Semester_${selectedSemester}_TA_${cleanTa}`;

    if (typeof document !== 'undefined') {
      document.title = printDocTitle;
    }

    const restoreTitle = () => {
      if (typeof document !== 'undefined') {
        document.title = origTitle || 'SIPJAM';
      }
      if (typeof window !== 'undefined') {
        window.removeEventListener('afterprint', restoreTitle);
      }
    };
    if (typeof window !== 'undefined') {
      window.addEventListener('afterprint', restoreTitle);
    }

    try {
      const success = await triggerPrintWithGps({
        onErrorAlert: (msg) => {
          Swal.fire({
            icon: 'warning',
            title: 'Izin Lokasi Diperlukan',
            text: `${msg} Dokumen rapor resmi memerlukan penanda koordinat GPS sebagai keabsahan cetak.`,
            confirmButtonColor: '#0F766E'
          });
        }
      });
      if (!success) {
        window.print();
      }
    } catch {
      window.print();
    } finally {
      setIsPrinting(false);
      setTimeout(() => {
        if (typeof document !== 'undefined' && document.title === printDocTitle) {
          document.title = origTitle || 'SIPJAM';
        }
      }, 5000);
    }
  };

  const readSchoolExportMeta = () => {
    let schoolName: string | undefined = user?.sekolah_nama || undefined;
    let kepalaSekolahNama: string | undefined = schoolProfile.nama_kepala_sekolah || undefined;
    let kepalaSekolahNip: string | undefined = schoolProfile.nip_kepala_sekolah || undefined;
    let kotaKabupaten: string | undefined = schoolProfile.kota_kabupaten || undefined;
    if (typeof window !== 'undefined') {
      try {
        const raw = localStorage.getItem('sipjam_config_sync');
        if (raw) {
          const cfg = JSON.parse(raw)?.config || {};
          schoolName = cfg.kop_sekolah || cfg.NAMA_SEKOLAH || schoolName;
          kepalaSekolahNama = cfg.nama_kepsek || cfg.KEPALA_SEKOLAH || kepalaSekolahNama;
          kepalaSekolahNip = cfg.nip_kepsek || cfg.NIP_KEPALA_SEKOLAH || kepalaSekolahNip;
          kotaKabupaten = kotaKabupaten || cfg.kota_kabupaten || cfg.KOTA_KABUPATEN || cfg.kota_ttd || cfg.KOTA_TTD || undefined;
        }
      } catch {
        // ignore localStorage parse errors
      }
    }
    return { schoolName, kepalaSekolahNama, kepalaSekolahNip, kotaKabupaten };
  };

  const buildRaporExportPayloadForStudent = (
    student: StudentItem,
    schoolMeta: ReturnType<typeof readSchoolExportMeta>
  ): RaporExportPayload => {
    const gradedScores = getStudentSubjectScores(student).map(item => ({
      namaMapel: item.namaMapel,
      nilaiAkhir: Number(item.nilaiAkhir),
      deskripsiCapaian: item.deskripsiCapaian
    }));

    const att = attendanceMap[student.nisn] || { hadir: 0, sakit: 0, izin: 0, alpa: 0 };
    const kokurikulerText = (kokurikulerMap[student.nisn] || '').trim();
    const ekskulList = (ekstrakurikulerMap[student.nisn] || []).filter(
      ek => ek.kegiatan.trim() || ek.predikat.trim() || ek.keterangan.trim()
    );
    const classComparison = gradedScores.map(sc => ({
      namaMapel: sc.namaMapel,
      nilaiSiswa: sc.nilaiAkhir,
      rataRataKelas: classSubjectAverageMap[sc.namaMapel] ?? sc.nilaiAkhir
    }));

    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const rawAvg = studentAverageMap[student.nisn]?.avg;
    const avgScore = typeof rawAvg === 'number' && Number.isFinite(rawAvg) ? rawAvg : null;
    const qrInfo = buildRaporQrPayload(origin, {
      nisn: student.nisn,
      kelas: selectedKelas,
      semester: selectedSemester,
      tahunAjaran: selectedTahunAjaran,
      sekolahId,
      avgScore,
      namaSiswa: student.nama_siswa,
      schoolName: schoolMeta.schoolName,
    });

    return {
      schoolName: schoolProfile.nama || schoolMeta.schoolName,
      schoolNpsn: schoolProfile.npsn || undefined,
      schoolAddress: schoolProfile.alamat || undefined,
      namaSiswa: student.nama_siswa,
      nisn: student.nisn,
      kelas: selectedKelas,
      fase: resolveKurikulumMerdekaFase(selectedKelas),
      semester: selectedSemester,
      tahunAjaran: selectedTahunAjaran,
      identitas: identitasMap[student.nisn] || undefined,
      scores: gradedScores,
      kokurikuler: kokurikulerText,
      ekstrakurikuler: ekskulList,
      attendance: { sakit: att.sakit || 0, izin: att.izin || 0, alpa: att.alpa || 0 },
      catatanWali:
        catatanWaliMap[student.nisn] ||
        'Menunjukkan perkembangan belajar yang positif. Tingkatkan terus kedisiplinan dan pertahankan motivasi belajar untuk capaian yang lebih baik.',
      kenaikanKelas: selectedSemester === 'Genap' ? (kenaikanKelasMap[student.nisn] || undefined) : undefined,
      verificationCode: qrInfo.verificationCode,
      verificationUrl: qrInfo.verificationUrl,
      classComparison,
      waliNama: assignedWaliInfo?.nama_guru || (!isAdmin && !isTataUsaha ? user?.nama : '') || '...........................................',
      waliNip: assignedWaliInfo?.nip ?? (!isAdmin && !isTataUsaha ? user?.nip : undefined),
      kepalaSekolahLabel: schoolMeta.kepalaSekolahNama ? formatKepalaSekolahLabel(effectiveStatus) : undefined,
      kepalaSekolahNama: schoolMeta.kepalaSekolahNama,
      kepalaSekolahNip: schoolMeta.kepalaSekolahNip,
      tanggalCetak: formatIndonesianPrintDate(tanggalCetakRapor),
      kotaKabupaten: schoolMeta.kotaKabupaten
    };
  };

  // Download rapor in .xlsx or .docx format
  const handleDownloadRapor = async (format: 'xlsx' | 'docx') => {
    if (!selectedStudent || isExporting || bulkExportState) return;
    setIsExporting(format);
    try {
      const schoolMeta = readSchoolExportMeta();
      const payload = buildRaporExportPayloadForStudent(selectedStudent, schoolMeta);

      if (format === 'xlsx') {
        await downloadRaporXlsx(payload);
      } else {
        await downloadRaporDocx(payload);
      }
      showToast(`Rapor berhasil diunduh (.${format})`, 'success');
    } catch (err: any) {
      console.error(`[RaporView] Export .${format} error:`, err);
      showToast(`Gagal mengunduh rapor (.${format})`, 'error');
    } finally {
      setIsExporting(null);
    }
  };

  // Download multiple students' rapor at once in a single .zip archive (.docx or .xlsx)
  const handleBulkDownloadRapor = async (format: RaporBulkFormat) => {
    if (targetBulkStudents.length === 0 || isExporting || bulkExportState || isPrinting) return;
    const targets = [...targetBulkStudents];
    setBulkExportState({
      format,
      completed: 0,
      total: targets.length,
      currentStudent: targets[0]?.nama_siswa || ''
    });
    try {
      const schoolMeta = readSchoolExportMeta();
      const payloads = targets.map(student => buildRaporExportPayloadForStudent(student, schoolMeta));
      await downloadRaporBulkZip(
        payloads,
        format,
        {
          kelas: selectedKelas,
          semester: selectedSemester,
          tahunAjaran: selectedTahunAjaran
        },
        (progress) => {
          setBulkExportState({ format, ...progress });
        }
      );
      showToast(`Berhasil mengunduh ${targets.length} rapor (.zip .${format})`, 'success');
    } catch (err: any) {
      console.error(`[RaporView] Bulk export .zip (.${format}) error:`, err);
      showToast(`Gagal mengunduh arsip rapor (.zip .${format})`, 'error');
    } finally {
      setBulkExportState(null);
    }
  };

  // Print multiple students' rapor at once (PDF via browser Print, GPS-verified)
  const handleBulkPrintRapor = async () => {
    if (targetBulkStudents.length === 0 || isPrinting || bulkExportState || isExporting) return;
    const targets = [...targetBulkStudents];
    setBulkPrintStudents(targets);
    setIsPrinting(true);

    const origTitle = typeof document !== 'undefined' && !document.title.startsWith('E-Rapor_') ? document.title : 'SIPJAM';
    const cleanTa = selectedTahunAjaran.replace(/\//g, '-');
    const printDocTitle = `E-Rapor_Semua_Kelas_${selectedKelas}_Semester_${selectedSemester}_TA_${cleanTa}`;
    if (typeof document !== 'undefined') {
      document.title = printDocTitle;
    }

    const cleanupBulkPrint = () => {
      if (typeof document !== 'undefined') {
        document.title = origTitle || 'SIPJAM';
      }
      setBulkPrintStudents(null);
      if (typeof window !== 'undefined') {
        window.removeEventListener('afterprint', cleanupBulkPrint);
      }
    };
    if (typeof window !== 'undefined') {
      window.addEventListener('afterprint', cleanupBulkPrint);
    }

    try {
      // Wait for React commit + PrintHeader/PrintSignature cache hydration before opening print dialog
      await new Promise<void>(resolve =>
        requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(resolve, 180)))
      );

      const success = await triggerPrintWithGps({
        onErrorAlert: (msg) => {
          Swal.fire({
            icon: 'warning',
            title: 'Izin Lokasi Diperlukan',
            text: `${msg} Dokumen rapor resmi memerlukan penanda koordinat GPS sebagai keabsahan cetak.`,
            confirmButtonColor: '#0F766E'
          });
        }
      });
      if (!success) {
        window.print();
      }
    } catch {
      window.print();
    } finally {
      setIsPrinting(false);
      setTimeout(() => {
        if (typeof document !== 'undefined' && document.title === printDocTitle) {
          document.title = origTitle || 'SIPJAM';
        }
        setBulkPrintStudents(null);
        if (typeof window !== 'undefined') {
          window.removeEventListener('afterprint', cleanupBulkPrint);
        }
      }, 1500);
    }
  };

  const renderStudentRaporBody = (student: StudentItem, isBulkReadOnly = false) => {
    const canEditFields = !isBulkReadOnly && !isTataUsaha;
    const studentScores = getStudentSubjectScores(student);
    const studentOverall = studentAverageMap[student.nisn]?.avg;
    const diff =
      typeof studentOverall === 'number' && overallClassAverage !== null
        ? parseFloat((studentOverall - overallClassAverage).toFixed(1))
        : null;
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const avgScore = typeof studentOverall === 'number' && Number.isFinite(studentOverall) ? studentOverall : null;
    const { qrText, verificationCode } = buildRaporQrPayload(origin, {
      nisn: student.nisn,
      kelas: selectedKelas,
      semester: selectedSemester,
      tahunAjaran: selectedTahunAjaran,
      sekolahId,
      avgScore,
      namaSiswa: student.nama_siswa,
      schoolName: schoolProfile.nama,
    });
    const qrDataUrl = generateStudentQrDataUrl(qrText, { size: 96, margin: 2, fgColor: '#0F172A', bgColor: '#FFFFFF' });

    return (
      <>
        {/* HALAMAN 1: SAMPUL RESMI KURIKULUM MERDEKA */}
        {includeSampul && (
          <RaporSampulPage
            school={schoolProfile}
            student={student}
            identitas={identitasMap[student.nisn] || {}}
          />
        )}

        {/* HALAMAN 2: IDENTITAS SATUAN PENDIDIKAN & PESERTA DIDIK */}
        {includeIdentitas && (
          <RaporIdentitasPage
            school={schoolProfile}
            student={student}
            identitas={identitasMap[student.nisn] || {}}
            canEdit={canEditFields}
            effectiveStatus={effectiveStatus}
            onChangeField={(field, val) => handleIdentitasChange(student.nisn, field, val)}
          />
        )}

        {/* HALAMAN 3+: LAPORAN HASIL BELAJAR */}
        {/* SCHOOL PRINT HEADER */}
        <PrintHeader sekolahId={sekolahId} user={user} />

        <div className="text-center my-4 sm:my-6">
          <h2 className="text-base sm:text-lg font-black uppercase tracking-wider text-slate-900 dark:text-white print:text-black">
            LAPORAN HASIL BELAJAR (RAPOR)
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-300 print:text-black font-semibold mt-1 font-num">
            KURIKULUM MERDEKA — SEMESTER {selectedSemester.toUpperCase()} TAHUN PELAJARAN {selectedTahunAjaran}
          </p>
        </div>

        {/* STUDENT IDENTITY GRID (OFFICIAL KURIKULUM MERDEKA) */}
        <div className="neu-inset bg-[var(--neu-inset)] grid grid-cols-1 sm:grid-cols-2 print:grid-cols-2 gap-x-6 gap-y-2 text-xs p-3 sm:p-4 rounded-xl mb-4 sm:mb-6 print:bg-white print:text-black print:border print:border-black print:shadow-none print:rounded-none">
          <div className="flex flex-wrap sm:flex-nowrap min-w-0 gap-1">
            <span className="w-32 shrink-0 font-bold text-slate-600 dark:text-slate-400 print:text-black">Nama Peserta Didik</span>
            <span className="font-extrabold text-slate-900 dark:text-white print:text-black min-w-0 break-words">: {student.nama_siswa}</span>
          </div>
          <div className="flex flex-wrap sm:flex-nowrap min-w-0 gap-1">
            <span className="w-32 shrink-0 font-bold text-slate-600 dark:text-slate-400 print:text-black">Kelas</span>
            <span className="font-extrabold text-slate-900 dark:text-white print:text-black min-w-0 break-words">: {selectedKelas}</span>
          </div>
          <div className="flex flex-wrap sm:flex-nowrap min-w-0 gap-1">
            <span className="w-32 shrink-0 font-bold text-slate-600 dark:text-slate-400 print:text-black">NIS / NISN</span>
            <span className="font-mono font-num text-slate-800 dark:text-slate-200 print:text-black min-w-0 break-words">
              : {[identitasMap[student.nisn]?.nis?.trim(), student.nisn].filter(Boolean).join(' / ') || '-'}
            </span>
          </div>
          <div className="flex flex-wrap sm:flex-nowrap min-w-0 gap-1">
            <span className="w-32 shrink-0 font-bold text-slate-600 dark:text-slate-400 print:text-black">Fase</span>
            <span className="font-bold text-slate-800 dark:text-slate-200 print:text-black min-w-0 break-words">
              : {resolveKurikulumMerdekaFase(selectedKelas)}
            </span>
          </div>
          <div className="flex flex-wrap sm:flex-nowrap min-w-0 gap-1">
            <span className="w-32 shrink-0 font-bold text-slate-600 dark:text-slate-400 print:text-black">Sekolah</span>
            <span className="text-slate-800 dark:text-slate-200 print:text-black min-w-0 break-words">: {schoolProfile.nama}</span>
          </div>
          <div className="flex flex-wrap sm:flex-nowrap min-w-0 gap-1">
            <span className="w-32 shrink-0 font-bold text-slate-600 dark:text-slate-400 print:text-black">Semester</span>
            <span className="text-slate-800 dark:text-slate-200 print:text-black min-w-0 break-words">: {selectedSemester}</span>
          </div>
          <div className="flex flex-wrap sm:flex-nowrap min-w-0 gap-1">
            <span className="w-32 shrink-0 font-bold text-slate-600 dark:text-slate-400 print:text-black">Alamat</span>
            <span className="text-slate-800 dark:text-slate-200 print:text-black min-w-0 break-words">: {schoolProfile.alamat || '-'}</span>
          </div>
          <div className="flex flex-wrap sm:flex-nowrap min-w-0 gap-1">
            <span className="w-32 shrink-0 font-bold text-slate-600 dark:text-slate-400 print:text-black">Tahun Pelajaran</span>
            <span className="font-num text-slate-800 dark:text-slate-200 print:text-black min-w-0 break-words">: {selectedTahunAjaran}</span>
          </div>
        </div>

        {/* SUBJECT SCORES & CAPAIAN KOMPETENSI TABLE */}
        <div className="mb-4 sm:mb-6">
          <h3 className="text-xs font-black uppercase text-slate-900 dark:text-white print:text-black mb-2">
            A. Nilai dan Capaian Kompetensi
          </h3>
          <div className="neu-inset bg-[var(--neu-inset)] p-2 rounded-xl print:bg-white print:text-black print:p-0 print:border print:border-black print:shadow-none print:rounded-none">
            <div className="overflow-x-auto rounded-lg print:overflow-visible print:rounded-none">
              <table className="w-full text-left text-xs border-collapse print:text-black">
                <thead className="bg-slate-200/70 dark:bg-slate-800/80 text-slate-800 dark:text-slate-200 font-bold border-b border-slate-300 dark:border-slate-700 text-[11px] print:bg-white print:text-black print:border-black">
                  <tr>
                    <th className="py-2.5 px-3 w-10 text-center border-r border-slate-300/70 dark:border-slate-700 print:border-black">#</th>
                    <th className="py-2.5 px-3 w-56 border-r border-slate-300/70 dark:border-slate-700 print:border-black">Mata Pelajaran</th>
                    <th className="py-2.5 px-3 w-20 text-center border-r border-slate-300/70 dark:border-slate-700 print:border-black">Nilai Akhir</th>
                    <th className="py-2.5 px-3 min-w-[260px]">Capaian Kompetensi / Capaian Pembelajaran</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-300/60 dark:divide-slate-700 print:divide-black">
                  {studentScores.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-4 text-center text-slate-500 print:text-black italic">
                        Belum ada mata pelajaran yang memiliki nilai untuk siswa ini.
                      </td>
                    </tr>
                  ) : (
                    studentScores.map((item, idx) => (
                      <tr key={item.namaMapel} className="hover:bg-slate-200/40 dark:hover:bg-slate-800/30 print:bg-white">
                        <td className="py-2.5 px-3 text-center text-slate-500 print:text-black font-num border-r border-slate-300/70 dark:border-slate-700 print:border-black">
                          {idx + 1}
                        </td>
                        <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-white print:text-black border-r border-slate-300/70 dark:border-slate-700 print:border-black">
                          {item.namaMapel}
                        </td>
                        <td className="py-2.5 px-3 text-center font-black font-num text-slate-900 dark:text-white print:text-black border-r border-slate-300/70 dark:border-slate-700 print:border-black">
                          {item.nilaiAkhir !== null && item.nilaiAkhir !== undefined ? item.nilaiAkhir : '-'}
                        </td>
                        <td className="py-2.5 px-3 align-top text-[11px] text-slate-700 dark:text-slate-300 print:text-black leading-relaxed">
                          {item.deskripsiCapaian}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* B. KOKURIKULER */}
        <div className="mb-4 sm:mb-6">
          <h3 className="text-xs font-black uppercase text-slate-900 dark:text-white print:text-black mb-2">
            B. Kokurikuler
          </h3>
          <div className="neu-inset bg-[var(--neu-inset)] rounded-xl p-3 text-xs min-h-[56px] print:bg-white print:text-black print:border print:border-black print:shadow-none print:rounded-none">
            {canEditFields && (
              <textarea
                aria-label="Kokurikuler"
                value={kokurikulerMap[student.nisn] ?? ''}
                onChange={(e) => handleKokurikulerChange(student.nisn, e.target.value)}
                placeholder="Tulis deskripsi kegiatan dan capaian kokurikuler siswa..."
                rows={3}
                className="neu-input w-full text-slate-800 dark:text-slate-200 leading-relaxed resize-y print:hidden px-3 py-2 rounded-xl text-xs"
              />
            )}
            <p className={`${!canEditFields ? 'block' : 'hidden print:block'} text-slate-800 dark:text-slate-200 print:text-black leading-relaxed whitespace-pre-wrap`}>
              {kokurikulerMap[student.nisn] || '-'}
            </p>
          </div>
        </div>

        {/* C. EKSTRAKURIKULER */}
        <div className="mb-4 sm:mb-6">
          <div className="flex items-center justify-between gap-2 mb-2">
            <h3 className="text-xs font-black uppercase text-slate-900 dark:text-white print:text-black">
              C. Ekstrakurikuler
            </h3>
            {canEditFields && (
              <button
                type="button"
                onClick={() => {
                  const current = ekstrakurikulerMap[student.nisn] || [];
                  handleEkskulChange(student.nisn, [
                    ...current,
                    { kegiatan: '', predikat: 'Baik', keterangan: '' }
                  ]);
                }}
                className="neu-btn px-3 py-1.5 min-h-[34px] rounded-xl text-[11px] font-bold text-[#0F766E] dark:text-[#14B8A6] inline-flex items-center gap-1.5 cursor-pointer print:hidden"
              >
                <i className="fa-solid fa-plus text-[10px]"></i>
                Tambah Ekstrakurikuler
              </button>
            )}
          </div>
          <div className="neu-inset bg-[var(--neu-inset)] p-2 rounded-xl print:bg-white print:text-black print:p-0 print:border print:border-black print:shadow-none print:rounded-none">
            <div className="overflow-x-auto rounded-lg print:overflow-visible print:rounded-none">
              <table className="w-full text-left text-xs border-collapse print:text-black">
                <thead className="bg-slate-200/70 dark:bg-slate-800/80 text-slate-800 dark:text-slate-200 font-bold border-b border-slate-300 dark:border-slate-700 text-[11px] print:bg-white print:text-black print:border-black">
                  <tr>
                    <th className="py-2.5 px-3 w-10 text-center border-r border-slate-300/70 dark:border-slate-700 print:border-black">#</th>
                    <th className="py-2.5 px-3 w-56 border-r border-slate-300/70 dark:border-slate-700 print:border-black">Kegiatan Ekstrakurikuler</th>
                    <th className="py-2.5 px-3 w-32 text-center border-r border-slate-300/70 dark:border-slate-700 print:border-black">Predikat</th>
                    <th className="py-2.5 px-3 min-w-[220px]">Keterangan</th>
                    {canEditFields && <th className="py-2.5 px-2 w-12 text-center print:hidden">Hapus</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-300/60 dark:divide-slate-700 print:divide-black">
                  {(ekstrakurikulerMap[student.nisn] || []).length === 0 ? (
                    <tr>
                      <td colSpan={canEditFields ? 5 : 4} className="py-3 text-center text-slate-500 print:text-black italic">
                        Belum ada kegiatan ekstrakurikuler yang diisi.
                      </td>
                    </tr>
                  ) : (
                    (ekstrakurikulerMap[student.nisn] || []).map((ek, idx) => (
                      <tr key={idx} className="print:bg-white">
                        <td className="py-2 px-3 text-center text-slate-500 print:text-black font-num border-r border-slate-300/70 dark:border-slate-700 print:border-black">
                          {idx + 1}
                        </td>
                        <td className="py-2 px-3 border-r border-slate-300/70 dark:border-slate-700 print:border-black">
                          {canEditFields && (
                            <input
                              type="text"
                              aria-label={`Kegiatan Ekstrakurikuler ${idx + 1}`}
                              value={ek.kegiatan}
                              placeholder="Nama ekstrakurikuler..."
                              onChange={(e) => {
                                const list = [...(ekstrakurikulerMap[student.nisn] || [])];
                                list[idx] = { ...list[idx], kegiatan: e.target.value };
                                handleEkskulChange(student.nisn, list);
                              }}
                              className="neu-input w-full px-2.5 py-1.5 rounded-lg text-xs text-slate-900 dark:text-slate-100 print:hidden"
                            />
                          )}
                          <span className={`${!canEditFields ? 'block' : 'hidden print:block'} font-semibold text-slate-900 dark:text-white print:text-black`}>
                            {ek.kegiatan || '-'}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-center border-r border-slate-300/70 dark:border-slate-700 print:border-black">
                          {canEditFields && (
                            <select
                              aria-label={`Predikat Ekstrakurikuler ${idx + 1}`}
                              value={ek.predikat}
                              onChange={(e) => {
                                const list = [...(ekstrakurikulerMap[student.nisn] || [])];
                                list[idx] = { ...list[idx], predikat: e.target.value };
                                handleEkskulChange(student.nisn, list);
                              }}
                              className="neu-input w-full px-2 py-1.5 rounded-lg text-xs font-semibold text-slate-900 dark:text-slate-100 print:hidden"
                            >
                              <option value="Sangat Baik">Sangat Baik</option>
                              <option value="Baik">Baik</option>
                              <option value="Cukup">Cukup</option>
                              <option value="Kurang">Kurang</option>
                            </select>
                          )}
                          <span className={`${!canEditFields ? 'block' : 'hidden print:block'} font-semibold text-slate-900 dark:text-white print:text-black`}>
                            {ek.predikat || '-'}
                          </span>
                        </td>
                        <td className="py-2 px-3">
                          {canEditFields && (
                            <input
                              type="text"
                              aria-label={`Keterangan Ekstrakurikuler ${idx + 1}`}
                              value={ek.keterangan}
                              placeholder="Deskripsi capaian ekstrakurikuler..."
                              onChange={(e) => {
                                const list = [...(ekstrakurikulerMap[student.nisn] || [])];
                                list[idx] = { ...list[idx], keterangan: e.target.value };
                                handleEkskulChange(student.nisn, list);
                              }}
                              className="neu-input w-full px-2.5 py-1.5 rounded-lg text-xs text-slate-900 dark:text-slate-100 print:hidden"
                            />
                          )}
                          <span className={`${!canEditFields ? 'block' : 'hidden print:block'} text-[11px] text-slate-700 dark:text-slate-300 print:text-black`}>
                            {ek.keterangan || '-'}
                          </span>
                        </td>
                        {canEditFields && (
                          <td className="py-2 px-2 text-center print:hidden">
                            <button
                              type="button"
                              aria-label={`Hapus ekstrakurikuler ${idx + 1}`}
                              onClick={() => {
                                const list = (ekstrakurikulerMap[student.nisn] || []).filter((_, i) => i !== idx);
                                handleEkskulChange(student.nisn, list);
                              }}
                              className="w-8 h-8 rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 inline-flex items-center justify-center cursor-pointer"
                            >
                              <i className="fa-solid fa-trash-can text-xs"></i>
                            </button>
                          </td>
                        )}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* D. KETIDAKHADIRAN */}
        <div className="mb-4 sm:mb-6">
          <h3 className="text-xs font-black uppercase text-slate-900 dark:text-white print:text-black mb-2">
            D. Ketidakhadiran
          </h3>
          <div className="neu-inset bg-[var(--neu-inset)] rounded-xl overflow-hidden text-xs print:bg-white print:text-black print:border print:border-black print:shadow-none print:rounded-none">
            <div className="flex justify-between py-2.5 px-3 border-b border-slate-300/60 dark:border-slate-700 print:border-black">
              <span className="text-slate-600 dark:text-slate-400 print:text-black">1. Sakit</span>
              <span className="font-bold font-num text-slate-900 dark:text-white print:text-black">
                {attendanceMap[student.nisn]?.sakit || 0} hari
              </span>
            </div>
            <div className="flex justify-between py-2.5 px-3 border-b border-slate-300/60 dark:border-slate-700 print:border-black">
              <span className="text-slate-600 dark:text-slate-400 print:text-black">2. Izin</span>
              <span className="font-bold font-num text-slate-900 dark:text-white print:text-black">
                {attendanceMap[student.nisn]?.izin || 0} hari
              </span>
            </div>
            <div className="flex justify-between py-2.5 px-3">
              <span className="text-slate-600 dark:text-slate-400 print:text-black">3. Tanpa Keterangan (Alpa)</span>
              <span className="font-bold font-num text-slate-900 dark:text-white print:text-black">
                {attendanceMap[student.nisn]?.alpa || 0} hari
              </span>
            </div>
          </div>
        </div>

        {/* E. CATATAN WALI KELAS */}
        <div className="mb-4 sm:mb-6">
          <h3 className="text-xs font-black uppercase text-slate-900 dark:text-white print:text-black mb-2">
            E. Catatan Wali Kelas
          </h3>
          <div className="neu-inset bg-[var(--neu-inset)] rounded-xl p-3 text-xs min-h-[50px] print:bg-white print:text-black print:border print:border-black print:shadow-none print:rounded-none">
            {canEditFields && (
              <textarea
                aria-label="Catatan Wali Kelas"
                value={catatanWaliMap[student.nisn] ?? ''}
                onChange={(e) => handleCatatanChange(student.nisn, e.target.value)}
                placeholder="Tulis catatan wali kelas..."
                rows={2}
                className="neu-input w-full text-slate-800 dark:text-slate-200 leading-relaxed italic resize-none print:hidden px-3 py-2 rounded-xl text-xs"
              />
            )}
            <p className={`${!canEditFields ? 'block' : 'hidden print:block'} text-slate-800 dark:text-slate-200 print:text-black leading-relaxed italic`}>
              {catatanWaliMap[student.nisn] ||
                'Menunjukkan perkembangan belajar yang positif. Tingkatkan terus kedisiplinan dan pertahankan motivasi belajar untuk capaian yang lebih baik.'}
            </p>
          </div>
        </div>

        {/* F. GRAFIK PERKEMBANGAN MURID BERDASARKAN NILAI RATA-RATA KELAS */}
        <div className="mb-5 sm:mb-8 print:break-inside-avoid">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <h3 className="text-xs font-black uppercase text-slate-900 dark:text-white print:text-black">
              F. Grafik Perkembangan Murid Berdasarkan Nilai Rata-Rata Kelas
            </h3>
            <div className="flex flex-wrap items-center gap-3 text-[11px] font-bold font-num">
              <span className="inline-flex items-center gap-1.5 text-[#0F766E] dark:text-[#14B8A6] print:text-black">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#0F766E] dark:bg-[#14B8A6] print:bg-black inline-block"></span>
                Nilai Siswa: {typeof studentOverall === 'number' ? studentOverall : '-'}
              </span>
              <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300 print:text-black">
                <span className="w-2.5 h-2.5 rounded-sm bg-slate-400 dark:bg-slate-500 print:bg-gray-400 inline-block"></span>
                Rata-Rata Kelas: {overallClassAverage !== null ? overallClassAverage : '-'}
              </span>
              {diff !== null && (
                <span className={`px-2 py-0.5 rounded-full text-[10px] ${
                  diff >= 0
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                    : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                } print:border print:border-black print:text-black`}>
                  {diff >= 0 ? `+${diff} di atas rata-rata kelas` : `${diff} di bawah rata-rata kelas`}
                </span>
              )}
            </div>
          </div>

          <div className="neu-inset bg-[var(--neu-inset)] rounded-xl p-4 text-xs print:bg-white print:text-black print:border print:border-black print:shadow-none print:rounded-none">
            {studentScores.length === 0 ? (
              <p className="text-center text-slate-500 print:text-black italic py-2">
                Belum ada data nilai untuk menampilkan grafik perkembangan murid.
              </p>
            ) : (
              <div className="overflow-x-auto print:overflow-visible">
                <div className="min-w-[460px] pt-4 pb-1">
                  <div className="flex">
                    {/* Y-axis scale */}
                    <div className="w-8 shrink-0 h-44 flex flex-col justify-between text-right pr-2 text-[10px] font-num font-semibold text-slate-500 dark:text-slate-400 print:text-black select-none">
                      <span>100</span>
                      <span>75</span>
                      <span>50</span>
                      <span>25</span>
                      <span>0</span>
                    </div>

                    {/* Plot area */}
                    <div className="relative flex-1 h-44 border-l border-b border-slate-400/60 dark:border-slate-600 print:border-black">
                      {/* Horizontal gridlines */}
                      {[0, 25, 50, 75].map(tick => (
                        <div
                          key={tick}
                          className="absolute inset-x-0 border-t border-dashed border-slate-300/80 dark:border-slate-700/70 print:border-slate-300 pointer-events-none"
                          style={{ top: `${tick}%` }}
                        />
                      ))}

                      {/* Vertical bar groups */}
                      <div className="relative z-10 h-full flex items-end justify-around gap-2 px-2">
                        {studentScores.map(item => {
                          const sVal = typeof item.nilaiAkhir === 'number' ? item.nilaiAkhir : 0;
                          const cVal = classSubjectAverageMap[item.namaMapel] ?? sVal;
                          const sPct = Math.min(100, Math.max(0, sVal));
                          const cPct = Math.min(100, Math.max(0, cVal));
                          return (
                            <div key={item.namaMapel} className="flex-1 min-w-[54px] max-w-[92px] h-full flex items-end justify-center gap-1.5">
                              {/* Bar: Nilai Siswa */}
                              <div className="h-full flex flex-col items-center justify-end w-5 sm:w-6">
                                <span className="text-[9px] font-bold font-num text-[#0F766E] dark:text-[#14B8A6] print:text-black leading-none mb-1">
                                  {sVal}
                                </span>
                                <div
                                  title={`Nilai Siswa (${item.namaMapel}): ${sVal}`}
                                  className="w-full rounded-t-md bg-[#0F766E] dark:bg-[#14B8A6] print:bg-black transition-all duration-300"
                                  style={{ height: `${Math.max(sPct, 2)}%` }}
                                />
                              </div>
                              {/* Bar: Rata-Rata Kelas */}
                              <div className="h-full flex flex-col items-center justify-end w-5 sm:w-6">
                                <span className="text-[9px] font-semibold font-num text-slate-600 dark:text-slate-300 print:text-black leading-none mb-1">
                                  {cVal}
                                </span>
                                <div
                                  title={`Rata-Rata Kelas (${item.namaMapel}): ${cVal}`}
                                  className="w-full rounded-t-md bg-slate-400 dark:bg-slate-500 print:bg-gray-400 transition-all duration-300"
                                  style={{ height: `${Math.max(cPct, 2)}%` }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* X-axis subject labels */}
                  <div className="flex mt-2">
                    <div className="w-8 shrink-0" />
                    <div className="flex-1 flex justify-around gap-2 px-2">
                      {studentScores.map(item => (
                        <div
                          key={item.namaMapel}
                          className="flex-1 min-w-[54px] max-w-[92px] text-center text-[10px] font-bold text-slate-700 dark:text-slate-200 print:text-black leading-tight break-words"
                        >
                          {item.namaMapel}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* KETERANGAN KENAIKAN KELAS / KELULUSAN (KHUSUS SEMESTER GENAP) */}
        {selectedSemester === 'Genap' && (
          <div className="mb-4 sm:mb-6 print-avoid-break">
            <h3 className="text-xs font-black uppercase text-slate-900 dark:text-white print:text-black mb-2">
              Keterangan Kenaikan Kelas / Kelulusan
            </h3>
            <div className="neu-inset bg-[var(--neu-inset)] rounded-xl p-3 text-xs print:bg-white print:text-black print:border print:border-black print:shadow-none print:rounded-none">
              {canEditFields && (
                <input
                  type="text"
                  aria-label="Keterangan Kenaikan Kelas"
                  value={kenaikanKelasMap[student.nisn] ?? ''}
                  onChange={(e) => handleKenaikanChange(student.nisn, e.target.value)}
                  placeholder="mis. Naik ke kelas XI / Lulus dari Satuan Pendidikan"
                  className="neu-input w-full px-3 py-2 rounded-xl text-xs text-slate-800 dark:text-slate-200 print:hidden"
                />
              )}
              <p className={`${!canEditFields ? 'block' : 'hidden print:block'} font-bold text-slate-900 dark:text-white print:text-black`}>
                {kenaikanKelasMap[student.nisn] || 'Naik ke kelas berikutnya / Lulus sesuai kriteria satuan pendidikan.'}
              </p>
            </div>
          </div>
        )}

        {/* PRINT SIGNATURE (PALING AKHIR) */}
        <PrintSignature
          leftTitle="Mengetahui,"
          leftSubtitle="Orang Tua / Wali Murid"
          leftName="..........................................."
          hideLeftNip={true}
          rightTitle={`Wali Kelas ${selectedKelas}`}
          rightName={assignedWaliInfo?.nama_guru || (!isAdmin && !isTataUsaha ? user?.nama : '') || '...........................................'}
          rightNip={assignedWaliInfo?.nip ?? (!isAdmin && !isTataUsaha ? user?.nip : undefined)}
          showKepalaSekolah={true}
          user={user}
          sekolahId={sekolahId || undefined}
          statusKepalaSekolah={statusKepalaSekolah}
          customDate={tanggalCetakRapor}
        />

        {/* QR CODE VERIFIKASI DOKUMEN RESMI */}
        <div
          data-testid="rapor-qr-verification"
          className="mt-6 pt-4 border-t border-slate-300/60 dark:border-slate-700/60 print:border-black flex flex-wrap items-center justify-between gap-4 print-avoid-break"
        >
          <div className="flex items-center gap-3.5">
            <img
              src={qrDataUrl}
              alt={`QR Verifikasi Rapor ${student.nama_siswa}`}
              className="w-20 h-20 rounded-lg border border-slate-300 dark:border-slate-600 print:border-black bg-white p-1 shrink-0"
            />
            <div className="text-[11px] leading-snug text-slate-600 dark:text-slate-300 print:text-black">
              <p className="font-black uppercase tracking-wider text-slate-900 dark:text-white print:text-black">
                QR Code Verifikasi Rapor Resmi
              </p>
              <p className="mt-0.5">
                Pindai QR Code untuk memverifikasi keabsahan rapor Kurikulum Merdeka.
              </p>
              <p className="mt-1 font-mono font-bold text-slate-800 dark:text-slate-200 print:text-black">
                Kode Verifikasi: {verificationCode}
              </p>
            </div>
          </div>
        </div>
      </>
    );
  };

  return (
    <section id="view-rapor" className="space-y-3 sm:space-y-6 pb-8 sm:pb-12 print:pb-0 print:space-y-0">
      <div className="neu-card bg-[var(--neu-surface)] rounded-2xl p-3 sm:p-6 space-y-3 sm:space-y-6 print:bg-white print:text-black print:p-0 print:border-none print:shadow-none print:rounded-none">
        {/* HEADER & CONTROLS */}
        <div className="neu-card-sm bg-[var(--neu-surface)] rounded-2xl p-3 sm:p-5 no-print">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 sm:gap-4">
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
              <div className="w-9 h-9 sm:w-12 sm:h-12 shrink-0 rounded-xl sm:rounded-2xl neu-inset flex items-center justify-center text-[#0F766E] dark:text-[#14B8A6] text-base sm:text-xl">
                <i className="fa-solid fa-file-lines"></i>
              </div>
              <div className="min-w-0">
                <h1 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white flex flex-wrap items-center gap-2">
                  <span>E-Rapor SMA (Kurikulum Deep Learning)</span>
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-[#0F766E]/10 text-[#0F766E] dark:bg-[#14B8A6]/15 dark:text-[#14B8A6]">
                    {isAdmin || isSuperadmin ? 'Administrator' : isKepalaSekolah ? formatKepalaSekolahLabel(effectiveStatus) : isTataUsaha ? 'Tata Usaha' : 'Wali Kelas'}
                  </span>
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Pusat penerbitan dan pengesahan rapor siswa dengan capaian pembelajaran (CP) dan legalitas GPS.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {/* Status saving indicator */}
              {isSaving ? (
                <span className="text-[11px] text-[#0F766E] dark:text-[#14B8A6] font-semibold flex items-center gap-1">
                  <i className="fa-solid fa-spinner fa-spin text-xs"></i>
                  Menyimpan...
                </span>
              ) : saveStatus ? (
                <span className="text-[11px] text-emerald-700 dark:text-emerald-400 font-semibold flex items-center gap-1">
                  <i className="fa-solid fa-circle-check text-xs"></i>
                  {saveStatus}
                </span>
              ) : null}

              {!isTataUsaha && (
                <button
                  type="button"
                  onClick={handleManualSave}
                  disabled={isSaving}
                  className="neu-btn neu-btn-teal min-h-[40px] px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
                  title="Simpan Catatan, Kokurikuler & Ekstrakurikuler ke Database"
                >
                  <i className="fa-solid fa-cloud-arrow-up text-xs"></i>
                  Simpan Rapor
                </button>
              )}

              {/* Kelas selector */}
              <div className="flex items-center gap-2 neu-inset px-3 py-1.5 rounded-xl text-xs min-h-[44px]">
                <label htmlFor="rapor-kelas-select" className="font-semibold text-slate-600 dark:text-slate-300 shrink-0">Kelas:</label>
                {/* AST preservation: {isAdmin || isSuperadmin ? ( */}
                {isAdmin || isSuperadmin || isTataUsaha || isKepalaSekolah ? (
                  <select
                    id="rapor-kelas-select"
                    value={selectedKelas}
                    onChange={(e) => setSelectedKelas(e.target.value)}
                    className="neu-input px-2.5 py-1.5 min-h-[36px] rounded-lg text-xs font-bold text-slate-900 dark:text-slate-100 cursor-pointer"
                  >
                    {kelasList.map(k => (
                      <option key={k} value={k} className="bg-[var(--neu-bg)] text-[var(--foreground)]">{k}</option>
                    ))}
                  </select>
                ) : (
                  <span className="font-extrabold text-[#0F766E] dark:text-[#14B8A6]">
                    {selectedKelas || assignedKelas || resolvedAssignedKelas || 'Tidak Ada'}
                  </span>
                )}
              </div>

              {/* Semester selector */}
              <div className="flex items-center gap-2 neu-inset px-3 py-1.5 rounded-xl text-xs min-h-[44px]">
                <label htmlFor="rapor-semester-select" className="font-semibold text-slate-600 dark:text-slate-300 shrink-0">Semester:</label>
                <select
                  id="rapor-semester-select"
                  value={selectedSemester}
                  onChange={(e) => {
                    const val = e.target.value as 'Ganjil' | 'Genap';
                    selectedSemesterRef.current = val;
                    setSelectedSemester(val);
                  }}
                  className="neu-input px-2.5 py-1.5 min-h-[36px] rounded-lg text-xs font-bold text-slate-900 dark:text-slate-100 cursor-pointer"
                >
                  <option value="Ganjil" className="bg-[var(--neu-bg)] text-[var(--foreground)]">
                    Ganjil{activeSchoolSemester === 'Ganjil' ? ' (Aktif)' : ''}
                  </option>
                  <option value="Genap" className="bg-[var(--neu-bg)] text-[var(--foreground)]">
                    Genap{activeSchoolSemester === 'Genap' ? ' (Aktif)' : ''}
                  </option>
                </select>
              </div>

              {/* Tahun Ajaran */}
              <div className="flex items-center gap-2 neu-inset px-3 py-1.5 rounded-xl text-xs min-h-[44px]">
                <label htmlFor="rapor-ta-select" className="font-semibold text-slate-600 dark:text-slate-300 shrink-0">T.A.:</label>
                <select
                  id="rapor-ta-select"
                  value={selectedTahunAjaran}
                  onChange={(e) => {
                    const val = e.target.value;
                    selectedTahunAjaranRef.current = val;
                    setSelectedTahunAjaran(val);
                  }}
                  className="neu-input font-num px-2.5 py-1.5 min-h-[36px] rounded-lg text-xs font-bold text-slate-900 dark:text-slate-100 cursor-pointer"
                >
                  {tahunAjaranList.map(ta => (
                    <option key={ta} value={ta} className="bg-[var(--neu-bg)] text-[var(--foreground)]">
                      {ta}{ta === activeSchoolTahunAjaran ? ' (Aktif)' : ''}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* TABS & SEARCH */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 mt-3 pt-3 sm:mt-5 sm:pt-4 border-t border-slate-300/60 dark:border-slate-700/60">
            <div
              role="tablist"
              aria-label="Navigasi Tampilan E-Rapor"
              className="neu-inset p-1.5 sm:p-2 rounded-2xl flex flex-wrap items-center gap-1.5 sm:gap-2"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'ringkasan'}
                onClick={() => setActiveTab('ringkasan')}
                className={`neu-btn min-h-[40px] px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
                  activeTab === 'ringkasan'
                    ? 'neu-btn-primary text-white'
                    : 'text-slate-700 dark:text-slate-300 hover:text-[#0F766E] dark:hover:text-[#14B8A6]'
                }`}
              >
                <i className="fa-solid fa-table-list"></i>
                Ringkasan Kelas (<span className="font-num">{students.length}</span>)
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'cetak-individu'}
                onClick={() => setActiveTab('cetak-individu')}
                className={`neu-btn min-h-[40px] px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
                  activeTab === 'cetak-individu'
                    ? 'neu-btn-primary text-white'
                    : 'text-slate-700 dark:text-slate-300 hover:text-[#0F766E] dark:hover:text-[#14B8A6]'
                }`}
              >
                <i className="fa-solid fa-print"></i>
                Lembar Rapor Siswa
              </button>
            </div>

            <div className="flex items-center gap-3 min-w-0">
              {activeTab === 'ringkasan' ? (
                <div className="relative w-full sm:w-64">
                  <i className="fa-solid fa-magnifying-glass absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-xs pointer-events-none"></i>
                  <input
                    type="text"
                    aria-label="Cari siswa atau NISN"
                    placeholder="Cari siswa / NISN..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="neu-input w-full pl-9 pr-3 py-2 min-h-[40px] text-xs rounded-xl text-slate-900 dark:text-slate-100 placeholder-slate-400"
                  />
                </div>
              ) : (
                <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 w-full sm:w-auto min-w-0">
                  <select
                    aria-label="Pilih Siswa"
                    value={selectedStudent?.nisn || ''}
                    onChange={(e) => {
                      const st = students.find(s => s.nisn === e.target.value);
                      if (st) setSelectedStudent(st);
                    }}
                    className="neu-input px-3 py-2 min-h-[40px] text-xs font-bold rounded-xl text-slate-900 dark:text-slate-100 w-full sm:w-64 min-w-0 cursor-pointer"
                  >
                    {students.map(s => (
                      <option key={s.nisn} value={s.nisn} className="bg-[var(--neu-bg)] text-[var(--foreground)]">
                        {s.nama_siswa} ({s.nisn})
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={handlePrintRapor}
                    disabled={isPrinting || !selectedStudent}
                    className="neu-btn neu-btn-teal min-h-[40px] px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 shrink-0 transition cursor-pointer disabled:opacity-50"
                  >
                    <i className="fa-solid fa-print"></i>
                    Cetak (GPS)
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDownloadRapor('xlsx')}
                    disabled={isExporting !== null || !selectedStudent}
                    className="neu-btn min-h-[40px] px-3 py-2 rounded-xl text-xs font-bold text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1.5 shrink-0 transition cursor-pointer disabled:opacity-50"
                    title="Download Rapor (.xlsx)"
                  >
                    <i className={`fa-solid ${isExporting === 'xlsx' ? 'fa-spinner fa-spin' : 'fa-file-excel'}`}></i>
                    .xlsx
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDownloadRapor('docx')}
                    disabled={isExporting !== null || !selectedStudent}
                    className="neu-btn min-h-[40px] px-3 py-2 rounded-xl text-xs font-bold text-blue-700 dark:text-blue-400 inline-flex items-center gap-1.5 shrink-0 transition cursor-pointer disabled:opacity-50"
                    title="Download Rapor (.docx)"
                  >
                    <i className={`fa-solid ${isExporting === 'docx' ? 'fa-spinner fa-spin' : 'fa-file-word'}`}></i>
                    .docx
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* CONTENT AREA */}
        {isLoading ? (
          <div className="neu-card-sm bg-[var(--neu-surface)] rounded-2xl p-12 text-center">
            <i className="fa-solid fa-spinner fa-spin text-3xl text-[#0F766E] dark:text-[#14B8A6] mb-3"></i>
            <p className="text-xs text-slate-500 dark:text-slate-400">Memuat data rapor Kurikulum Merdeka...</p>
          </div>
        ) : students.length === 0 ? (
          <div className="neu-card-sm bg-[var(--neu-surface)] rounded-2xl p-12 text-center">
            <i className="fa-solid fa-users-slash text-3xl text-slate-400 mb-3"></i>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-1">Tidak Ada Siswa di Kelas Ini</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Tidak ditemukan data siswa aktif untuk kelas {selectedKelas}.
            </p>
          </div>
        ) : activeTab === 'ringkasan' ? (
          /* TAB 1: RINGKASAN RAPOR KELAS */
          <div className={`space-y-3 sm:space-y-4 ${bulkPrintStudents ? 'print:hidden' : ''}`}>
            {/* BULK DOWNLOAD & PRINT ACTION BAR */}
            <div
              data-testid="rapor-bulk-action-bar"
              className="neu-card-sm bg-[var(--neu-surface)] rounded-2xl p-3 sm:p-4 space-y-3 no-print"
            >
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 text-xs">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl neu-inset font-bold text-slate-700 dark:text-slate-200">
                    <i className="fa-solid fa-layer-group text-[#0F766E] dark:text-[#14B8A6]"></i>
                    {selectedBulkNisns.length > 0 ? (
                      <span>
                        <span className="font-num text-[#0F766E] dark:text-[#14B8A6]">{targetBulkStudents.length}</span> siswa dipilih
                      </span>
                    ) : (
                      <span>
                        Target: Semua (<span className="font-num">{targetBulkStudents.length}</span> siswa)
                      </span>
                    )}
                  </span>

                  {selectedBulkNisns.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setSelectedBulkNisns([])}
                      className="neu-btn px-2.5 py-1.5 min-h-[34px] rounded-xl text-[11px] font-bold text-slate-600 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                    >
                      Batal pilih
                    </button>
                  )}

                  <div className="flex flex-wrap items-center gap-3 pl-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={includeSampul}
                        onChange={(e) => setIncludeSampul(e.target.checked)}
                        className="rounded border-slate-400 text-[#0F766E] focus:ring-[#0F766E]"
                      />
                      <span>Sampul (PDF)</span>
                    </label>
                    <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={includeIdentitas}
                        onChange={(e) => setIncludeIdentitas(e.target.checked)}
                        className="rounded border-slate-400 text-[#0F766E] focus:ring-[#0F766E]"
                      />
                      <span>Identitas (PDF)</span>
                    </label>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleBulkDownloadRapor('xlsx')}
                    disabled={targetBulkStudents.length === 0 || bulkExportState !== null || isExporting !== null || isPrinting}
                    className="neu-btn min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-bold text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
                    title="Download semua rapor terpilih dalam arsip .zip (.xlsx)"
                  >
                    <i className={`fa-solid ${bulkExportState?.format === 'xlsx' ? 'fa-spinner fa-spin' : 'fa-file-zipper'}`}></i>
                    {bulkExportState?.format === 'xlsx'
                      ? `Menyiapkan (${bulkExportState.completed}/${bulkExportState.total})`
                      : 'Download .zip (.xlsx)'}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleBulkDownloadRapor('docx')}
                    disabled={targetBulkStudents.length === 0 || bulkExportState !== null || isExporting !== null || isPrinting}
                    className="neu-btn min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-bold text-blue-700 dark:text-blue-400 inline-flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
                    title="Download semua rapor terpilih dalam arsip .zip (.docx)"
                  >
                    <i className={`fa-solid ${bulkExportState?.format === 'docx' ? 'fa-spinner fa-spin' : 'fa-file-zipper'}`}></i>
                    {bulkExportState?.format === 'docx'
                      ? `Menyiapkan (${bulkExportState.completed}/${bulkExportState.total})`
                      : 'Download .zip (.docx)'}
                  </button>

                  <button
                    type="button"
                    onClick={handleBulkPrintRapor}
                    disabled={targetBulkStudents.length === 0 || isPrinting || bulkExportState !== null || isExporting !== null}
                    className="neu-btn neu-btn-teal min-h-[40px] px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
                    title="Cetak semua rapor terpilih sekaligus (PDF via Print)"
                  >
                    <i className={`fa-solid ${isPrinting && bulkPrintStudents ? 'fa-spinner fa-spin' : 'fa-print'}`}></i>
                    {selectedBulkNisns.length > 0
                      ? `Cetak ${targetBulkStudents.length} Siswa (PDF)`
                      : `Cetak Semua (${targetBulkStudents.length})`}
                  </button>
                </div>
              </div>

              {bulkExportState && (
                <div className="neu-inset rounded-xl px-3 py-2 space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                    <span className="truncate">
                      Menyiapkan arsip .{bulkExportState.format}: {bulkExportState.currentStudent || '...'}
                    </span>
                    <span className="font-num font-bold text-[#0F766E] dark:text-[#14B8A6] shrink-0">
                      {bulkExportState.completed} / {bulkExportState.total}
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-slate-300/70 dark:bg-slate-700/70 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#0F766E] dark:bg-[#14B8A6] transition-all duration-150"
                      style={{
                        width: `${Math.min(100, Math.round((bulkExportState.completed / Math.max(1, bulkExportState.total)) * 100))}%`
                      }}
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="neu-card-sm bg-[var(--neu-surface)] rounded-2xl p-2">
              <div className="overflow-x-auto rounded-xl">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-slate-200/70 dark:bg-slate-800/70 text-slate-700 dark:text-slate-200 font-bold border-b border-slate-300/70 dark:border-slate-700">
                    <tr>
                      <th className="py-3 px-2.5 w-10 text-center no-print">
                        <input
                          ref={selectAllCheckboxRef}
                          type="checkbox"
                          checked={allFilteredSelected}
                          onChange={toggleSelectAllFiltered}
                          aria-label="Pilih semua siswa yang tampil"
                          className="rounded border-slate-400 text-[#0F766E] focus:ring-[#0F766E] cursor-pointer"
                        />
                      </th>
                      <th className="py-3 px-3 w-10 text-center">#</th>
                      <th className="py-3 px-3 w-28">NISN</th>
                      <th className="py-3 px-3 min-w-[200px]">Nama Siswa</th>
                      <th className="py-3 px-3 w-14 text-center">L/P</th>
                      <th className="py-3 px-3 w-28 text-center bg-[#0F766E]/10 dark:bg-[#14B8A6]/15 text-[#0F766E] dark:text-[#14B8A6]">
                        Rata-Rata
                      </th>
                      <th className="py-3 px-3 w-36 text-center">Predikat</th>
                      <th className="py-3 px-3 w-32 text-center" title="Hadir / Sakit / Izin / Alpa">
                        Kehadiran (H/S/I/A)
                      </th>
                      <th className="py-3 px-3 min-w-[210px]">Kokurikuler</th>
                      <th className="py-3 px-3 w-40 text-center">Ekstrakurikuler</th>
                      <th className="py-3 px-3 min-w-[230px]">Catatan Wali Kelas</th>
                      <th className="py-3 px-3 w-24 text-center no-print">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-300/50 dark:divide-slate-700/60">
                    {filteredStudents.map((s, idx) => {
                      const avgData = studentAverageMap[s.nisn] || { avg: '-', predikat: '-' };
                      const att = attendanceMap[s.nisn] || { hadir: 0, sakit: 0, izin: 0, alpa: 0 };
                      const kokurikulerText = kokurikulerMap[s.nisn] || '';
                      const ekskulItems = (ekstrakurikulerMap[s.nisn] || []).filter(ek => ek.kegiatan.trim());
                      const note = catatanWaliMap[s.nisn] || '';
                      const isRowSelected = selectedBulkNisnSet.has(s.nisn);

                      return (
                        <tr
                          key={s.nisn}
                          className={`transition ${
                            isRowSelected
                              ? 'bg-[#0F766E]/10 dark:bg-[#14B8A6]/15'
                              : 'hover:bg-slate-200/40 dark:hover:bg-slate-800/40'
                          }`}
                        >
                          <td className="py-3 px-2.5 text-center no-print">
                            <input
                              type="checkbox"
                              checked={isRowSelected}
                              onChange={() => toggleBulkStudent(s.nisn)}
                              aria-label={`Pilih ${s.nama_siswa}`}
                              className="rounded border-slate-400 text-[#0F766E] focus:ring-[#0F766E] cursor-pointer"
                            />
                          </td>
                          <td className="py-3 px-3 text-center text-slate-500 dark:text-slate-400 font-medium font-num">{idx + 1}</td>
                        <td className="py-3 px-3 font-mono font-num text-slate-600 dark:text-slate-400 text-[11px]">{s.nisn}</td>
                        <td className="py-3 px-3 font-semibold text-slate-900 dark:text-white">{s.nama_siswa}</td>
                        <td className="py-3 px-3 text-center text-slate-500 dark:text-slate-400">{s.gender || '-'}</td>
                        <td className="py-3 px-3 text-center font-black font-num text-sm bg-[#0F766E]/5 dark:bg-[#14B8A6]/10 text-[#0F766E] dark:text-[#14B8A6]">
                          {avgData.avg}
                        </td>
                        <td className="py-3 px-3 text-center">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            typeof avgData.avg === 'number'
                              ? avgData.avg >= 85
                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300'
                                : avgData.avg >= 75
                                ? 'bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-300'
                                : avgData.avg >= 65
                                ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300'
                                : 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300'
                              : 'text-slate-400'
                          }`}>
                            {avgData.predikat}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-center">
                          <div className="flex items-center justify-center gap-1 text-[10px] font-bold font-num">
                            <span className="text-emerald-700 dark:text-emerald-400" title="Hadir">{att.hadir}H</span>
                            <span className="text-slate-400">/</span>
                            <span className="text-sky-700 dark:text-sky-400" title="Sakit">{att.sakit}S</span>
                            <span className="text-slate-400">/</span>
                            <span className="text-amber-700 dark:text-amber-400" title="Izin">{att.izin}I</span>
                            <span className="text-slate-400">/</span>
                            <span className="text-rose-700 dark:text-rose-400" title="Alpa">{att.alpa}A</span>
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          {isTataUsaha ? (
                            <span className="text-xs text-slate-700 dark:text-slate-300 italic">{kokurikulerText || '-'}</span>
                          ) : (
                            <input
                              type="text"
                              aria-label={`Kokurikuler untuk ${s.nama_siswa}`}
                              value={kokurikulerText}
                              placeholder="Tulis capaian kokurikuler..."
                              onChange={(e) => handleKokurikulerChange(s.nisn, e.target.value)}
                              className="neu-input w-full text-xs px-3 py-2 min-h-[40px] rounded-xl text-slate-800 dark:text-slate-200 placeholder-slate-400"
                            />
                          )}
                        </td>
                        <td className="py-3 px-3 text-center">
                          {isTataUsaha ? (
                            <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                              {ekskulItems.length > 0 ? `${ekskulItems.length} kegiatan` : '-'}
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setEditingEkskulStudent(s)}
                              className={`neu-btn min-h-[36px] px-3 py-1.5 rounded-xl text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                                ekskulItems.length > 0
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : 'text-amber-700 dark:text-amber-400'
                              }`}
                            >
                              <i className={`fa-solid ${ekskulItems.length > 0 ? 'fa-pen-to-square' : 'fa-plus'}`}></i>
                              {ekskulItems.length > 0 ? `${ekskulItems.length} Kegiatan` : 'Lengkapi'}
                            </button>
                          )}
                        </td>
                        <td className="py-3 px-3">
                          {isTataUsaha ? (
                            <span className="text-xs text-slate-700 dark:text-slate-300 italic">{note || '-'}</span>
                          ) : (
                            <input
                              type="text"
                              aria-label={`Catatan wali kelas untuk ${s.nama_siswa}`}
                              value={note}
                              placeholder="Tulis catatan wali kelas..."
                              onChange={(e) => handleCatatanChange(s.nisn, e.target.value)}
                              className="neu-input w-full text-xs px-3 py-2 min-h-[40px] rounded-xl text-slate-800 dark:text-slate-200 placeholder-slate-400"
                            />
                          )}
                        </td>
                        <td className="py-3 px-3 text-center no-print">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedStudent(s);
                              setActiveTab('cetak-individu');
                            }}
                            className="neu-btn neu-btn-teal min-h-[40px] px-3 py-2 rounded-xl text-xs font-bold transition inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <i className="fa-solid fa-eye text-[11px]"></i> Rapor
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        ) : (
          /* TAB 2: CETAK INDIVIDU RAPOR KURIKULUM MERDEKA */
          selectedStudent ? (
            <div className={`neu-card-sm bg-[var(--neu-surface)] rounded-2xl p-3 sm:p-8 lg:p-10 print:bg-white print:text-black print:p-0 print:border-none print:shadow-none print:rounded-none ${bulkPrintStudents ? 'print:hidden' : ''}`}>
              {/* PRINT SECTION TOGGLES */}
              <div className="no-print mb-4 pb-3 sm:mb-6 sm:pb-4 border-b border-slate-300/60 dark:border-slate-700/60 flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
                <div className="flex flex-wrap items-center gap-4 text-xs font-semibold text-slate-700 dark:text-slate-200">
                  <span className="font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider text-[11px]">
                    Bagian Cetak:
                  </span>
                  <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={includeSampul}
                      onChange={(e) => setIncludeSampul(e.target.checked)}
                      className="rounded border-slate-400 text-[#0F766E] focus:ring-[#0F766E]"
                    />
                    <span>Sampul Rapor</span>
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={includeIdentitas}
                      onChange={(e) => setIncludeIdentitas(e.target.checked)}
                      className="rounded border-slate-400 text-[#0F766E] focus:ring-[#0F766E]"
                    />
                    <span>Identitas Sekolah &amp; Siswa</span>
                  </label>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="flex flex-wrap items-center gap-2 neu-inset px-3 py-1.5 rounded-xl text-xs min-h-[40px]">
                    <label
                      htmlFor="rapor-tanggal-cetak-input"
                      className="font-semibold text-slate-600 dark:text-slate-300 shrink-0 inline-flex items-center gap-1.5"
                    >
                      <i className="fa-solid fa-calendar-days text-[#0F766E] dark:text-[#14B8A6]"></i>
                      <span>Tanggal Cetak Rapor:</span>
                    </label>
                    {canEditTanggalCetak ? (
                      <>
                        <input
                          id="rapor-tanggal-cetak-input"
                          type="date"
                          value={tanggalCetakRapor}
                          onChange={(e) => handleTanggalCetakChange(e.target.value)}
                          aria-label="Tanggal Cetak Rapor"
                          className="neu-input font-num px-2.5 py-1 min-h-[34px] rounded-lg text-xs font-bold text-slate-900 dark:text-slate-100 cursor-pointer"
                        />
                        <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                          {formatIndonesianPrintDate(tanggalCetakRapor)}
                        </span>
                        {tanggalCetakRapor !== getTodayWitaIso() && (
                          <button
                            type="button"
                            onClick={() => handleTanggalCetakChange(getTodayWitaIso())}
                            className="neu-btn px-2.5 py-1 min-h-[30px] rounded-lg text-[11px] font-bold text-[#0F766E] dark:text-[#14B8A6] cursor-pointer"
                            title="Kembalikan ke tanggal hari ini"
                          >
                            Hari Ini
                          </button>
                        )}
                      </>
                    ) : (
                      <span className="font-bold text-slate-900 dark:text-slate-100">
                        {formatIndonesianPrintDate(tanggalCetakRapor)}
                      </span>
                    )}
                  </div>

                  <span className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-[#0F766E]/10 text-[#0F766E] dark:text-[#14B8A6]">
                    Kurikulum Merdeka • Fase {resolveKurikulumMerdekaFase(selectedKelas)}
                  </span>
                </div>
              </div>

              {renderStudentRaporBody(selectedStudent, false)}

              {/* ACTION BAR AT BOTTOM */}
              <div className="mt-5 pt-3 sm:mt-8 sm:pt-4 border-t border-slate-300/60 dark:border-slate-700/60 flex flex-wrap justify-between items-center gap-2.5 sm:gap-3 no-print">
                <button
                  type="button"
                  onClick={() => setActiveTab('ringkasan')}
                  className="neu-btn min-h-[40px] px-4 py-2 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 transition inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <i className="fa-solid fa-arrow-left"></i>
                  Kembali ke Ringkasan
                </button>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleDownloadRapor('xlsx')}
                    disabled={isExporting !== null}
                    className="neu-btn min-h-[44px] px-4 py-2.5 rounded-xl text-xs font-bold text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
                  >
                    <i className={`fa-solid ${isExporting === 'xlsx' ? 'fa-spinner fa-spin' : 'fa-file-excel'}`}></i>
                    Download .xlsx
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDownloadRapor('docx')}
                    disabled={isExporting !== null}
                    className="neu-btn min-h-[44px] px-4 py-2.5 rounded-xl text-xs font-bold text-blue-700 dark:text-blue-400 inline-flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
                  >
                    <i className={`fa-solid ${isExporting === 'docx' ? 'fa-spinner fa-spin' : 'fa-file-word'}`}></i>
                    Download .docx
                  </button>

                  <button
                    type="button"
                    onClick={handlePrintRapor}
                    disabled={isPrinting}
                    className="neu-btn neu-btn-teal min-h-[44px] px-5 py-2.5 rounded-xl text-xs font-black inline-flex items-center gap-2 transition cursor-pointer disabled:opacity-50"
                  >
                    <i className="fa-solid fa-print"></i>
                    Cetak Rapor Resmi (GPS Verified)
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="neu-card-sm bg-[var(--neu-surface)] rounded-2xl p-12 text-center">
              <i className="fa-solid fa-user-xmark text-3xl text-slate-400 mb-3"></i>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-1">Pilih Siswa Terlebih Dahulu</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Silakan pilih siswa dari menu dropdown di atas atau klik tombol &quot;Rapor&quot; pada tabel ringkasan.
              </p>
            </div>
          )
        )}

        {/* BULK PRINT CONTAINER (HIDDEN ON SCREEN, PRINTED WITH PAGE BREAKS) */}
        {bulkPrintStudents && bulkPrintStudents.length > 0 && (
          <div
            data-testid="rapor-bulk-print-container"
            className="hidden print:block print:bg-white print:text-black print:p-0"
          >
            {bulkPrintStudents.map((student, idx) => (
              <div
                key={student.nisn}
                className={idx < bulkPrintStudents.length - 1 ? 'print:break-after-page' : ''}
              >
                {renderStudentRaporBody(student, true)}
              </div>
            ))}
          </div>
        )}

        {/* MODAL LENGKAPI EKSTRAKURIKULER WALI KELAS */}
        {editingEkskulStudent && !isTataUsaha && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Ekstrakurikuler ${editingEkskulStudent.nama_siswa}`}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 dark:bg-black/65 no-print"
          >
            <div className="neu-card bg-[var(--neu-surface)] rounded-2xl w-full max-w-2xl p-3.5 sm:p-5 space-y-3 sm:space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-black text-slate-900 dark:text-white">
                    Lengkapi Ekstrakurikuler
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {editingEkskulStudent.nama_siswa} ({editingEkskulStudent.nisn})
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingEkskulStudent(null)}
                  className="neu-btn w-9 h-9 rounded-xl flex items-center justify-center text-slate-600 dark:text-slate-300 cursor-pointer"
                  aria-label="Tutup modal ekstrakurikuler"
                >
                  <i className="fa-solid fa-xmark"></i>
                </button>
              </div>

              <div className="space-y-2.5 max-h-[55vh] overflow-y-auto pr-1">
                {(ekstrakurikulerMap[editingEkskulStudent.nisn] || []).length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400 italic py-4 text-center">
                    Belum ada kegiatan ekstrakurikuler. Klik &quot;Tambah Kegiatan&quot; di bawah.
                  </p>
                ) : (
                  (ekstrakurikulerMap[editingEkskulStudent.nisn] || []).map((ek, idx) => (
                    <div key={idx} className="neu-inset p-3 rounded-xl grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                      <input
                        type="text"
                        placeholder="Nama kegiatan..."
                        value={ek.kegiatan}
                        onChange={(e) => {
                          const list = [...(ekstrakurikulerMap[editingEkskulStudent.nisn] || [])];
                          list[idx] = { ...list[idx], kegiatan: e.target.value };
                          handleEkskulChange(editingEkskulStudent.nisn, list);
                        }}
                        className="neu-input sm:col-span-4 px-2.5 py-1.5 rounded-lg text-xs text-slate-900 dark:text-slate-100"
                      />
                      <select
                        value={ek.predikat}
                        onChange={(e) => {
                          const list = [...(ekstrakurikulerMap[editingEkskulStudent.nisn] || [])];
                          list[idx] = { ...list[idx], predikat: e.target.value };
                          handleEkskulChange(editingEkskulStudent.nisn, list);
                        }}
                        className="neu-input sm:col-span-3 px-2 py-1.5 rounded-lg text-xs font-semibold text-slate-900 dark:text-slate-100"
                      >
                        <option value="Sangat Baik">Sangat Baik</option>
                        <option value="Baik">Baik</option>
                        <option value="Cukup">Cukup</option>
                        <option value="Kurang">Kurang</option>
                      </select>
                      <input
                        type="text"
                        placeholder="Keterangan capaian..."
                        value={ek.keterangan}
                        onChange={(e) => {
                          const list = [...(ekstrakurikulerMap[editingEkskulStudent.nisn] || [])];
                          list[idx] = { ...list[idx], keterangan: e.target.value };
                          handleEkskulChange(editingEkskulStudent.nisn, list);
                        }}
                        className="neu-input sm:col-span-4 px-2.5 py-1.5 rounded-lg text-xs text-slate-900 dark:text-slate-100"
                      />
                      <button
                        type="button"
                        aria-label={`Hapus kegiatan ${idx + 1}`}
                        onClick={() => {
                          const list = (ekstrakurikulerMap[editingEkskulStudent.nisn] || []).filter((_, i) => i !== idx);
                          handleEkskulChange(editingEkskulStudent.nisn, list);
                        }}
                        className="sm:col-span-1 w-8 h-8 rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 inline-flex items-center justify-center cursor-pointer mx-auto"
                      >
                        <i className="fa-solid fa-trash-can text-xs"></i>
                      </button>
                    </div>
                  ))
                )}
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-300/60 dark:border-slate-700/60">
                <button
                  type="button"
                  onClick={() => {
                    const current = ekstrakurikulerMap[editingEkskulStudent.nisn] || [];
                    handleEkskulChange(editingEkskulStudent.nisn, [
                      ...current,
                      { kegiatan: '', predikat: 'Baik', keterangan: '' }
                    ]);
                  }}
                  className="neu-btn px-3 py-2 rounded-xl text-xs font-bold text-[#0F766E] dark:text-[#14B8A6] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <i className="fa-solid fa-plus"></i>
                  Tambah Kegiatan
                </button>
                <button
                  type="button"
                  onClick={() => setEditingEkskulStudent(null)}
                  className="neu-btn neu-btn-teal px-4 py-2 rounded-xl text-xs font-bold cursor-pointer"
                >
                  Selesai
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
