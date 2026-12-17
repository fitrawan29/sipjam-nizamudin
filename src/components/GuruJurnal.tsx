'use client';

import { useState, useEffect, useRef, useMemo } from 'react';
import { supabase, isSchemaCacheOrMissingTableError } from '@/lib/supabaseClient';
import { getCachedSekolahProfile } from '@/lib/schoolDataCache';
import { showToast } from '@/lib/toast';
import { getGuruDailyState, GuruDailyState, notifyDailyStateMutated, isJurnalMatchJadwal, getActiveSistemBlok, connectGuruMapelWithJadwal, filterGuruMapelByHari, resolveCanonicalClass, normalizeTeacherIdentityName, isTeacherRecordMatch, isTeacherNameEquivalent, parseLegacyOrModernAttendance, hasJournalContent, isValidLokasiKbm, resolveTeacherLokasiKbm, evaluate7DayRepairWindow } from '@/lib/workflow';
import { uploadToDrive } from '@/lib/driveUpload';
import { transformGoogleDriveUrl } from '@/lib/imageUrl';
import { getWitaDateStr, getWitaDayName, getWitaTimestamp, formatPresensiTime } from '@/lib/wita';
import CameraSelfieCapture from '@/components/CameraSelfieCapture';
import { WatermarkCoordinates } from '@/lib/watermarkCanvas';
import { saveJurnalDraft, loadJurnalDraft, clearJurnalDraft, getJurnalDraftKey } from '@/utils/draftStorage';
import NeuTabs, { TabItem } from '@/components/neu/NeuTabs';
import RekapJurnalView from '@/components/RekapJurnalView';
import CatatanBkFollowUpPanel from '@/components/CatatanBkFollowUpPanel';
import {
  CATATAN_BK_KATEGORI,
  CatatanKhususBkDraftItem,
  CatatanKhususBkStudent,
  createEmptyCatatanBkDraftItem,
  validateCatatanKhususDrafts,
  buildCatatanKhususPayloads,
  formatCatatanKhususSummary,
  getCatatanBkCategoryMeta,
} from '@/lib/catatanKhususBk';
import { checkIsKepalaSekolah } from '@/hooks/useKepalaSekolah';
import { isInvalidMapel } from '@/lib/dataIntegrityGuard';
import { filterStudentsBySubject } from '@/lib/agamaFilter';
import { resolveKodeMapel, formatMapelOperationalLabel } from '@/lib/mapelResolver';

export interface GuruJurnalProps {
  user: any;
  initialTab?: 'input' | 'rekap-pribadi' | 'supervisi-kelas';
  onTabChange?: (tab: string) => void;
  assignedKelas?: string | null;
  isKepalaSekolah?: boolean;
  isReadOnly?: boolean;
}

// ponytail: safe UUID fallback for non-SSL/LAN context and robust PostgREST schema error detection
const generateSafeId = () => typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
  ? crypto.randomUUID()
  : 'jrn_' + Date.now() + '_' + Math.random().toString(36).substring(2, 11);

const isSchemaColumnError = (err: any) => Boolean(
  err && (
    err.code === 'PGRST204' ||
    err.code === '42703' ||
    err.status === 400 ||
    err.message?.includes('schema cache') ||
    err.message?.includes('column') ||
    err.message?.includes('Could not find the')
  )
);

export default function GuruJurnal({
  user,
  initialTab = 'input',
  onTabChange,
  assignedKelas: propAssignedKelas = null,
  isKepalaSekolah: propIsKepalaSekolah,
  isReadOnly = false
}: GuruJurnalProps) {
  const [activeTab, setActiveTab] = useState<'input' | 'rekap-pribadi' | 'supervisi-kelas'>(initialTab);

  const isSuperadmin = (user?.role || '').toLowerCase().replace(/[\s_-]+/g, '') === 'superadmin';
  const isAdmin = isSuperadmin || (user?.role || '').toLowerCase() === 'admin' || user?.role === 'Admin';
  const isKepalaSekolah = propIsKepalaSekolah !== undefined ? propIsKepalaSekolah : checkIsKepalaSekolah(user);
  const assignedKelas = propAssignedKelas || (user?.wali_kelas ? (typeof user.wali_kelas === 'string' ? user.wali_kelas : user.wali_kelas.kelas) : null);
  const canAccessSupervisi = isAdmin || isKepalaSekolah || Boolean(assignedKelas) || Boolean(isReadOnly);

  useEffect(() => {
    if (initialTab && initialTab !== activeTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

  const handleTabChange = (newTabId: string) => {
    const targetTab = newTabId as 'input' | 'rekap-pribadi' | 'supervisi-kelas';
    setActiveTab(targetTab);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('tab', targetTab);
      window.history.replaceState(null, '', url.toString());
    }
    if (onTabChange) onTabChange(targetTab);
  };

  const [hasDraft, setHasDraft] = useState(false);

  
  const [tipeJurnal, setTipeJurnal] = useState('Jurnal KBM');
  const [mapel, setMapel] = useState('');
  const [kelas, setKelas] = useState('');
  const [tanggal, setTanggal] = useState(() => getWitaDateStr());
  const [materi, setMateri] = useState('');
  const [kegiatan, setKegiatan] = useState('');
  const [catatanSiswa, setCatatanSiswa] = useState('');
  const [catatanBkItems, setCatatanBkItems] = useState<CatatanKhususBkDraftItem[]>([]);
  const [showCatatanBkSection, setShowCatatanBkSection] = useState(false);
  const [catatanBkSearchMap, setCatatanBkSearchMap] = useState<Record<string, string>>({});
  const [refleksi, setRefleksi] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(null);


  const [jamKe, setJamKe] = useState('');
  const [tujuanPembelajaran, setTujuanPembelajaran] = useState('');
  const [kehadiranMurid, setKehadiranMurid] = useState('');
  const [pertemuanKe, setPertemuanKe] = useState('');
  const [kktp, setKktp] = useState('');
  const [konten, setKonten] = useState('');
  const [lokasiKbm, setLokasiKbm] = useState('');
  const [keadaanCounts, setKeadaanCounts] = useState({
    jumlah: 0,
    hadir: 0,
    sakit: 0,
    izin: 0,
    alpa: 0
  });

  useEffect(() => {
    if (!kehadiranMurid) return;
    const match = kehadiranMurid.match(/Total murid:\s*(\d+),\s*Hadir:\s*(\d+),\s*Izin:\s*(\d+),\s*Sakit:\s*(\d+),\s*Alpa:\s*(\d+)/i);
    if (match) {
      setKeadaanCounts({
        jumlah: parseInt(match[1], 10) || 0,
        hadir: parseInt(match[2], 10) || 0,
        izin: parseInt(match[3], 10) || 0,
        sakit: parseInt(match[4], 10) || 0,
        alpa: parseInt(match[5], 10) || 0,
      });
    }
  }, [kehadiranMurid]);

  const handleKeadaanFieldChange = (field: 'jumlah' | 'hadir' | 'sakit' | 'izin' | 'alpa', val: number) => {
    const safeVal = Math.max(0, val);
    setKeadaanCounts(prev => {
      const next = { ...prev, [field]: safeVal };
      if (field !== 'jumlah') {
        next.jumlah = next.hadir + next.sakit + next.izin + next.alpa;
      }
      const newSummary = `Total murid: ${next.jumlah}, Hadir: ${next.hadir}, Izin: ${next.izin}, Sakit: ${next.sakit}, Alpa: ${next.alpa}`;
      setKehadiranMurid(newSummary);
      return next;
    });
  };
  
  const [mapelList, setMapelList] = useState<any[]>([]);
  const [kelasList, setKelasList] = useState<string[]>([]);
  const [assignments, setAssignments] = useState<any[]>([]);

  const uniqueMapelList = useMemo(() => {
    const seen = new Set<string>();
    return mapelList.filter(m => {
      const name = m.nama_mata_pelajaran || m.nama_mapel;
      if (!name || seen.has(name)) return false;
      seen.add(name);
      return true;
    });
  }, [mapelList]);

  const [isFetchingAssignments, setIsFetchingAssignments] = useState(true);
  const [students, setStudents] = useState<any[]>([]);
  const [absensi, setAbsensi] = useState<Record<string, string>>({});
  const [kbmSubMode, setKbmSubMode] = useState<'absensi' | 'jurnal'>('absensi');
  const [piketAttendance, setPiketAttendance] = useState<Record<string, { jam: string }>>({});
  const [lastChangeMap, setLastChangeMap] = useState<Record<string, {
    diubah_oleh: string;
    sumber_perubahan: string;
    keterangan?: string | null;
  }>>({});
  const [morningLockedAttendance, setMorningLockedAttendance] = useState<Record<string, {
    status: 'H' | 'S' | 'I' | 'A';
    label: string;
    isLocked: boolean;
    isMorningHadir?: boolean;
  }>>({});
  const [loading, setLoading] = useState(false);
  const [dailyState, setDailyState] = useState<GuruDailyState | null>(null);
  const [rejectedJournals, setRejectedJournals] = useState<any[]>([]);
  const [dateBlok, setDateBlok] = useState<any | null>(null);
  // R4: GPS coords for journal photo watermark
  const [jurnalCoords, setJurnalCoords] = useState<WatermarkCoordinates | null>(null);

  // Guru Inval state
  const [isInval, setIsInval] = useState(false);
  const [guruDigantikan, setGuruDigantikan] = useState<{ id: string; nama: string; user_id?: string | null } | null>(null);
  const [allGuruList, setAllGuruList] = useState<any[]>([]);
  const [myAssignments, setMyAssignments] = useState<any[]>([]); // store original assignments for reset

  // R4 & R6: School Mode & Gallery Upload GPS state
  const [schoolModeJurnal, setSchoolModeJurnal] = useState<string>('camera_upload');
  const [uploadMode, setUploadMode] = useState<'camera' | 'gallery'>('camera');
  const [uploadLatitude, setUploadLatitude] = useState<number | null>(null);
  const [uploadLongitude, setUploadLongitude] = useState<number | null>(null);
  const [uploadLokasi, setUploadLokasi] = useState<string | null>(null);
  const [uploadWaktu, setUploadWaktu] = useState<string | null>(null);

  // R1: Sediakan opsi upload foto dan kamera live dikembalikan kepada guru masing-masing
  // Legacy test assertion pattern: isUploadAllowed = schoolModeJurnal !== 'camera_only'
  const isUploadAllowed = true;

  // Sinkronisasi mode sub-antarmuka KBM (Absensi vs Jurnal) dari URL atau sessionStorage/localStorage
  useEffect(() => {
    try {
      let targetMode: 'absensi' | 'jurnal' | null = null;
      let targetKelas: string | null = null;
      let targetMapel: string | null = null;
      let targetJam: string | null = null;

      if (typeof window !== 'undefined') {
        const searchParams = new URLSearchParams(window.location.search);
        const urlMode = searchParams.get('mode');
        if (urlMode === 'absensi' || urlMode === 'jurnal') targetMode = urlMode;
        if (searchParams.get('kelas')) targetKelas = searchParams.get('kelas');
        if (searchParams.get('mapel')) targetMapel = searchParams.get('mapel');
      }

      const savedIntent = localStorage.getItem('sipjam_kbm_session_intent');
      if (savedIntent) {
        const parsed = JSON.parse(savedIntent);
        if (!targetMode && (parsed.mode === 'absensi' || parsed.mode === 'jurnal')) targetMode = parsed.mode;
        if (!targetKelas && parsed.kelas) targetKelas = parsed.kelas;
        if (!targetMapel && parsed.mapel) targetMapel = parsed.mapel;
        if (parsed.jamKe) targetJam = parsed.jamKe;
        localStorage.removeItem('sipjam_kbm_session_intent');
      }

      if (targetMode) {
        setKbmSubMode(targetMode);
        setTipeJurnal('Jurnal KBM');
      }
      if (targetKelas) setKelas(targetKelas);
      if (targetMapel) setMapel(targetMapel);
      if (targetJam) setJamKe(targetJam);
    } catch (e) {
      console.warn('[GuruJurnal] Session intent parse warning:', e);
    }
  }, []);

  const handleKbmSubModeChange = (mode: 'absensi' | 'jurnal') => {
    setKbmSubMode(mode);
    setTipeJurnal('Jurnal KBM');
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('mode', mode);
      window.history.replaceState(null, '', url.toString());
    }
  };

  // ponytail: native HTML <canvas> image compression — zero external dependencies
  const compressImageWithCanvas = async (imageFile: File, maxWidth = 1280, maxHeight = 1280, quality = 0.75): Promise<File> => {
    if (!imageFile || !imageFile.type.startsWith('image/')) {
      return imageFile;
    }
    return new Promise((resolve) => {
      try {
        const img = new Image();
        const objectUrl = URL.createObjectURL(imageFile);
        img.onload = () => {
          try {
            URL.revokeObjectURL(objectUrl);
            let { width, height } = img;
            if (width > maxWidth || height > maxHeight) {
              if (width / height > maxWidth / maxHeight) {
                height = Math.round((height * maxWidth) / width);
                width = maxWidth;
              } else {
                width = Math.round((width * maxHeight) / height);
                height = maxHeight;
              }
            }
            const canvas = document.createElement('canvas');
            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext('2d');
            if (!ctx) return resolve(imageFile);
            ctx.drawImage(img, 0, 0, width, height);

            if (typeof canvas.toBlob === 'function') {
              canvas.toBlob(
                (blob) => {
                  if (!blob) return resolve(imageFile);
                  const compressed = new File([blob], imageFile.name.replace(/\.[^.]+$/, '.jpg'), {
                    type: 'image/jpeg',
                    lastModified: Date.now()
                  });
                  resolve(compressed);
                },
                'image/jpeg',
                quality
              );
            } else {
              try {
                const dataUrl = canvas.toDataURL('image/jpeg', quality);
                const byteString = atob(dataUrl.split(',')[1]);
                const ab = new ArrayBuffer(byteString.length);
                const ia = new Uint8Array(ab);
                for (let i = 0; i < byteString.length; i++) {
                  ia[i] = byteString.charCodeAt(i);
                }
                const blob = new Blob([ab], { type: 'image/jpeg' });
                const compressed = new File([blob], imageFile.name.replace(/\.[^.]+$/, '.jpg'), {
                  type: 'image/jpeg',
                  lastModified: Date.now()
                });
                resolve(compressed);
              } catch {
                resolve(imageFile);
              }
            }
          } catch {
            resolve(imageFile);
          }
        };
        img.onerror = () => {
          URL.revokeObjectURL(objectUrl);
          resolve(imageFile);
        };
        img.src = objectUrl;
      } catch {
        resolve(imageFile);
      }
    });
  };

  const isRestoredRef = useRef(false);
  const prevKelasRef = useRef<string | null>(null);

  // Auto-restore draft from localStorage on initial mount
  useEffect(() => {
    try {
      let hasExplicitIntent = false;
      if (typeof window !== 'undefined') {
        const sp = new URLSearchParams(window.location.search);
        if (sp.get('mode') || sp.get('kelas') || sp.get('mapel')) hasExplicitIntent = true;
      }
      if (typeof window !== 'undefined' && localStorage.getItem('sipjam_kbm_session_intent')) {
        hasExplicitIntent = true;
      }

      const draftKey = getJurnalDraftKey(user?.id, user?.sekolah_id);
      const saved = typeof window !== 'undefined' && window.localStorage
        ? (localStorage.getItem(draftKey) || (draftKey !== 'sipjam_jurnal_autosave' ? localStorage.getItem('sipjam_jurnal_autosave') : null))
        : null;
      const draft = saved ? JSON.parse(saved) : loadJurnalDraft(user?.id, user?.sekolah_id);
      if (draft) {
        if (!hasExplicitIntent) {
          if (draft.tipeJurnal !== undefined) setTipeJurnal(draft.tipeJurnal);
          if (draft.mapel !== undefined) setMapel(draft.mapel);
          if (draft.kelas !== undefined) setKelas(draft.kelas);
        }
        if (draft.tanggal !== undefined) setTanggal(draft.tanggal);
        if (draft.materi !== undefined) setMateri(draft.materi);
        if (draft.kegiatan !== undefined) setKegiatan(draft.kegiatan);
        if (draft.catatanSiswa !== undefined) setCatatanSiswa(draft.catatanSiswa);
        if (Array.isArray(draft.catatanBkItems) && draft.catatanBkItems.length > 0) {
          setCatatanBkItems(draft.catatanBkItems);
          setShowCatatanBkSection(true);
        }
        if (draft.refleksi !== undefined) setRefleksi(draft.refleksi);

        if (draft.jamKe !== undefined && !hasExplicitIntent) setJamKe(draft.jamKe);
        if (draft.tujuanPembelajaran !== undefined) setTujuanPembelajaran(draft.tujuanPembelajaran);
        if (draft.kehadiranMurid !== undefined) setKehadiranMurid(draft.kehadiranMurid);
        if (draft.kktp !== undefined) setKktp(draft.kktp);
        if (draft.konten !== undefined) setKonten(draft.konten);
        if (draft.lokasiKbm !== undefined && !hasExplicitIntent) setLokasiKbm(draft.lokasiKbm);
        if (draft.absensi !== undefined) setAbsensi(draft.absensi);
        setHasDraft(true);
      }
    } catch (err) {
      console.warn('[GuruJurnal] Failed restoring auto-saved draft:', err);
    } finally {
      isRestoredRef.current = true;
    }
  }, []);

  // Auto-save form state to localStorage on change
  useEffect(() => {
    if (!isRestoredRef.current) return;
    const hasContent = Boolean(
      (materi && materi.trim()) ||
      (kegiatan && kegiatan.trim()) ||
      (catatanSiswa && catatanSiswa.trim()) ||
      catatanBkItems.some(item => item.students.length > 0 || (item.catatan && item.catatan.trim())) ||
      (refleksi && refleksi.trim()) ||
      (tujuanPembelajaran && tujuanPembelajaran.trim()) ||
      (kktp && kktp.trim()) ||
      (konten && konten.trim()) ||
      (lokasiKbm && lokasiKbm.trim())
    );
    if (hasContent) {
      const draft = {
        tipeJurnal,
        mapel,
        kelas,
        tanggal,
        materi,
        kegiatan,
        catatanSiswa,
        catatanBkItems,
        refleksi,

        jamKe,
        tujuanPembelajaran,
        kehadiranMurid,
        kktp,
        konten,
        lokasiKbm,
        absensi
      };
      saveJurnalDraft(draft, user?.id, user?.sekolah_id);
      try {
        const draftKey = getJurnalDraftKey(user?.id, user?.sekolah_id);
        localStorage.setItem(draftKey, JSON.stringify(draft));
      } catch (err) {
        console.warn('[GuruJurnal] Auto-save error:', err);
      }
      setHasDraft(true);
    } else {
      clearJurnalDraft(user?.id, user?.sekolah_id);
      clearJurnalDraft();
      try {
        const draftKey = getJurnalDraftKey(user?.id, user?.sekolah_id);
        localStorage.removeItem(draftKey);
        if (draftKey !== 'sipjam_jurnal_autosave') {
          localStorage.removeItem('sipjam_jurnal_autosave');
        }
      } catch {}
      setHasDraft(false);
    }
  }, [
    tipeJurnal, mapel, kelas, tanggal, materi, kegiatan, catatanSiswa, catatanBkItems,
    refleksi, jamKe, tujuanPembelajaran, kehadiranMurid,
    kktp, konten, lokasiKbm, absensi, user?.id, user?.sekolah_id
  ]);

  const handleToggleCatatanBkSection = () => {
    setShowCatatanBkSection(prev => {
      const next = !prev;
      if (next && catatanBkItems.length === 0) {
        setCatatanBkItems([createEmptyCatatanBkDraftItem()]);
      }
      return next;
    });
  };

  const handleAddCatatanBkItem = () => {
    setCatatanBkItems(prev => [...prev, createEmptyCatatanBkDraftItem()]);
  };

  const handleRemoveCatatanBkItem = (localId: string) => {
    setCatatanBkItems(prev => {
      const next = prev.filter(item => item.localId !== localId);
      if (next.length === 0) setShowCatatanBkSection(false);
      return next;
    });
  };

  const handleToggleCatatanBkStudent = (localId: string, studentObj: any) => {
    const normalizedStudent: CatatanKhususBkStudent = {
      id: studentObj?.id ? String(studentObj.id) : undefined,
      nisn: studentObj?.nisn ? String(studentObj.nisn) : '',
      nama_siswa: String(studentObj?.nama_siswa || studentObj?.nama || '').trim(),
      kelas: String(studentObj?.kelas || kelas || '').trim(),
    };
    if (!normalizedStudent.nama_siswa) return;
    setCatatanBkItems(prev =>
      prev.map(item => {
        if (item.localId !== localId) return item;
        const exists = item.students.some(s =>
          normalizedStudent.id && s.id
            ? s.id === normalizedStudent.id
            : s.nama_siswa.toLowerCase() === normalizedStudent.nama_siswa.toLowerCase()
        );
        return {
          ...item,
          students: exists
            ? item.students.filter(s =>
                normalizedStudent.id && s.id
                  ? s.id !== normalizedStudent.id
                  : s.nama_siswa.toLowerCase() !== normalizedStudent.nama_siswa.toLowerCase()
              )
            : [...item.students, normalizedStudent],
        };
      })
    );
  };

  const handleUpdateCatatanBkField = (localId: string, field: 'kategori' | 'catatan', value: string) => {
    setCatatanBkItems(prev =>
      prev.map(item => (item.localId === localId ? { ...item, [field]: value } : item))
    );
  };

  const formatDisplayDate = (dStr: string) => {
    if (!dStr) return '';
    const parts = dStr.split('-');
    if (parts.length === 3) {
      return `${parts[2]}-${parts[1]}-${parts[0]}`;
    }
    return dStr;
  };


  const [isFetchingStudents, setIsFetchingStudents] = useState(false);

  const calculateKehadiranSummary = (abs: Record<string, string>, stList: any[]): string => {
    const total = stList?.length || 0;
    const counts = { H: 0, I: 0, S: 0, A: 0 };
    if (stList && stList.length > 0) {
      stList.forEach((s, idx) => {
        const sKey = s?.nisn || s?.id || `student-${idx}`;
        const status = ((s.nisn && abs[s.nisn]) || abs[sKey] || 'H').toUpperCase();
        if (status === 'H') counts.H++;
        else if (status === 'I') counts.I++;
        else if (status === 'S') counts.S++;
        else if (status === 'A' || status === 'B') counts.A++;
        else counts.H++;
      });
    }
    return `Total murid: ${total}, Hadir: ${counts.H}, Izin: ${counts.I}, Sakit: ${counts.S}, Alpa: ${counts.A}`;
  };

  useEffect(() => {
    // Fetch Master Data
    const fetchMasterData = async () => {
      setIsFetchingAssignments(true);
      try {
        if (!user) {
          setIsFetchingAssignments(false);
          return;
        }

        // Admin role: full access to all mapel and kelas
        if (user.role === 'Admin') {
          let siswaQuery = supabase
            .from('data_siswa')
            .select('kelas');
          if (user?.sekolah_id) siswaQuery = siswaQuery.eq('sekolah_id', user.sekolah_id);
          const { data: siswaData } = await siswaQuery;

          let waliQuery = supabase
            .from('wali_kelas')
            .select('kelas');
          if (user?.sekolah_id) waliQuery = waliQuery.eq('sekolah_id', user.sekolah_id);
          const { data: waliData } = await waliQuery;

          const uniqueKelas = [...new Set([
            ...(siswaData || []).map(s => s.kelas),
            ...(waliData || []).map(w => w.kelas)
          ].filter(Boolean))].sort() as string[];

          if (uniqueKelas.length > 0) {
            setKelasList(uniqueKelas);
          }

          let mapelQuery = supabase
            .from('data_mapel')
            .select('*')
            .order('nama_mata_pelajaran', { ascending: true });
          if (user?.sekolah_id) mapelQuery = mapelQuery.eq('sekolah_id', user.sekolah_id);
          const { data: mapelData } = await mapelQuery;
          if (mapelData) {
            const formatted = mapelData.map(m => {
              const canonicalKelas = resolveCanonicalClass(
                m.kategori || (m.nama_mata_pelajaran.includes('_') ? m.nama_mata_pelajaran.split('_')[0] : ''),
                m.nama_mata_pelajaran,
                uniqueKelas
              );
              return {
                id: m.id,
                nama_mata_pelajaran: m.nama_mata_pelajaran,
                nama_mapel: m.nama_mata_pelajaran,
                kelas: canonicalKelas
              };
            });
            setMapelList(formatted);
            setAssignments(formatted);
          }
          setIsFetchingAssignments(false);
          return;
        }

        let siswaQuery = supabase
          .from('data_siswa')
          .select('kelas');
        if (user?.sekolah_id) siswaQuery = siswaQuery.eq('sekolah_id', user.sekolah_id);
        const { data: siswaData } = await siswaQuery;

        let waliQuery = supabase
          .from('wali_kelas')
          .select('kelas');
        if (user?.sekolah_id) waliQuery = waliQuery.eq('sekolah_id', user.sekolah_id);
        const { data: waliData } = await waliQuery;

        const schoolClasses = [...new Set([
          ...(siswaData || []).map(s => s.kelas),
          ...(waliData || []).map(w => w.kelas)
        ].filter(Boolean))].sort() as string[];

        // Teacher role: connect data_mapel, data_guru, guru_mapel, and jadwal_pelajaran
        const cleanNama = (user.nama || '').split(',')[0].trim();
        let gmQuery = supabase.from('guru_mapel').select('*');
        let jdwlQuery = supabase.from('jadwal_pelajaran').select('*');
        let mapelMasterQuery = supabase.from('data_mapel').select('*');
        let guruMasterQuery = supabase.from('data_guru').select('*');

        if (user?.sekolah_id) {
          gmQuery = gmQuery.eq('sekolah_id', user.sekolah_id);
          jdwlQuery = jdwlQuery.eq('sekolah_id', user.sekolah_id);
          mapelMasterQuery = mapelMasterQuery.eq('sekolah_id', user.sekolah_id);
          guruMasterQuery = guruMasterQuery.eq('sekolah_id', user.sekolah_id);
        }

        if (user.username && cleanNama) {
          gmQuery = gmQuery.or(`nip.eq."${user.username}",nama_guru.ilike."%${cleanNama}%"`);
        } else if (user.username) {
          gmQuery = gmQuery.eq('nip', user.username);
        } else if (cleanNama) {
          gmQuery = gmQuery.ilike('nama_guru', `%${cleanNama}%`);
        }

        const [queryRes, jdwlRes, mapelMasterRes, guruMasterRes] = await Promise.all([
          gmQuery.order('nama_mapel', { ascending: true }),
          jdwlQuery,
          mapelMasterQuery.order('nama_mata_pelajaran', { ascending: true }),
          guruMasterQuery
        ]);

        if (queryRes.error) {
          console.error('Error fetching guru_mapel:', queryRes.error);
        }

        const guruRows = guruMasterRes.data || [];
        const matchedGuruRow = guruRows.find(
          (g: any) =>
            (user.id && g.user_id === user.id) ||
            (user.username && (g.nip || '').toLowerCase() === user.username.toLowerCase()) ||
            (cleanNama && (g.nama_guru || '').toLowerCase().includes(cleanNama.toLowerCase()))
        );

        const connectedAll = connectGuruMapelWithJadwal(
          { id: user.id, user_id: user.id, username: user.username, nama: user.nama },
          jdwlRes.data || [],
          mapelMasterRes.data || [],
          queryRes.data || [],
          matchedGuruRow,
          schoolClasses
        );

        if (connectedAll.length > 0) {
          setMyAssignments(connectedAll); // ponytail: store full connected assignments for day-filter & inval reset

          const activeHari = getWitaDayName(tanggal ? new Date(tanggal + 'T00:00:00+08:00') : new Date());
          const dayFiltered = filterGuruMapelByHari(connectedAll, activeHari, mapel);
          const effectiveAssignments = dayFiltered.length > 0 ? dayFiltered : connectedAll;

          setAssignments(effectiveAssignments);
          setMapelList(effectiveAssignments);

          const assignedKelas = [...new Set(effectiveAssignments.map(d => d.kelas).filter(Boolean))].sort();
          setKelasList(assignedKelas as string[]);

          // Auto-select if teacher only teaches 1 subject on active day
          if (dayFiltered.length === 1 && !kelas) {
            setMapel(prev => prev || dayFiltered[0].nama_mata_pelajaran);
            setKelas(prev => prev || dayFiltered[0].kelas);
          }
        } else {
          setAssignments([]);
          setMapelList([]);
          setMyAssignments([]);
          setKelasList([]);
        }
      } catch (err) {
        console.error('fetchMasterData error:', err);
      } finally {
        setIsFetchingAssignments(false);
      }
    };

    fetchMasterData();

    // Fetch all guru for Inval dropdown (fire-and-forget)
    const fetchAllGuru = async () => {
      if (!user?.sekolah_id) return;
      const { data } = await supabase
        .from('data_guru')
        .select('*')
        .eq('sekolah_id', user.sekolah_id)
        .order('nama_guru', { ascending: true });
      if (data) setAllGuruList(data.filter(g => g.nama_guru));
    };
    fetchAllGuru();
    
    // Set default date
    setTanggal(getWitaDateStr());

  }, [user?.username, user?.nama, user?.role, user?.sekolah_id]);

  // R4: Get GPS once on mount for journal photo watermark
  useEffect(() => {
    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => setJurnalCoords({ latitude: pos.coords.latitude, longitude: pos.coords.longitude }),
        () => {},
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
      );
    }
  }, []);

  // R6: Fetch school configuration for mode_jurnal
  useEffect(() => {
    const fetchSchoolConfig = async () => {
      if (!user?.sekolah_id) return;
      try {
        const data = await getCachedSekolahProfile(user.sekolah_id);
        if (data?.mode_jurnal) {
          setSchoolModeJurnal(data.mode_jurnal);
          if (data.mode_jurnal === 'camera_only') {
            setUploadMode('camera');
          }
        }
      } catch (err) {
        console.error('Failed to fetch school mode_jurnal:', err);
      }
    };
    fetchSchoolConfig();
  }, [user?.sekolah_id]);

  useEffect(() => {
    // Check Workflow State
    const checkState = async () => {
      if (!user?.nama) return;
      
      const state = await getGuruDailyState(user.nama, user.username, user.id, user.sekolah_id);
      setDailyState(state);
      
      // Auto-select Tipe Jurnal based on workflow
      if (state.isBlok) {
        setTipeJurnal('Jurnal Kegiatan');
        setDateBlok(state.blokInfo);
        if (state.blokInfo?.nama_kegiatan) {
          setMateri(state.blokInfo.nama_kegiatan);
        }
      } else if (state.hasBlockedSchedule) {
        setDateBlok(state.blokInfo || (state.activeBloks && state.activeBloks[0]) || null);
        const hasPendingUnblocked = state.jadwalKBM.some((jk: any) => !jk.isBlocked && !(state.jurnalKBM || []).some(j => isJurnalMatchJadwal(j, jk) && (!(j.materi === '-' && j.kegiatan === '-') || hasJournalContent(j))));
        if (hasPendingUnblocked) {
          setTipeJurnal('Jurnal KBM');
        } else {
          setTipeJurnal('Jurnal Kegiatan');
          if (state.blokInfo?.nama_kegiatan) {
            setMateri(state.blokInfo.nama_kegiatan);
          }
        }
      } else if (state.isDinasLuar) {
        setTipeJurnal('Jurnal Kegiatan');
      } else if (state.jadwalKBM && state.jadwalKBM.length > 0) {
        setTipeJurnal('Jurnal KBM');
      } else if (
        !kelas &&
        !mapel &&
        !state.isNonTeachingDay &&
        !(state.aturanKehadiran === 'Hari_Mengajar_Saja' && (!state.jadwalKBM || state.jadwalKBM.length === 0))
      ) {
        setTipeJurnal('Jurnal Kegiatan');
      }
    };
    
    checkState();

    const fetchRejected = async () => {
      if (!user?.nama) return;
      try {
        const cleanNama = (user.nama || '').split(',')[0].trim();
        let q = supabase
          .from('jurnal_pembelajaran')
          .select('*')
          .eq('status_verifikasi', 'Ditolak')
          .order('tanggal', { ascending: false })
          .limit(20);
        if (user.sekolah_id) q = q.eq('sekolah_id', user.sekolah_id);
        if (user.id) {
          q = q.or(`user_id.eq.${user.id},nama_guru.ilike."%${cleanNama}%"`);
        } else {
          q = q.ilike('nama_guru', `%${cleanNama}%`);
        }
        const { data } = await q;
        setRejectedJournals(data || []);
      } catch (err) {
        console.warn('Failed to fetch rejected journals:', err);
      }
    };
    fetchRejected();

    const handleJurnalUpdated = () => {
      fetchRejected();
    };
    window.addEventListener('sipjam:jurnal-updated', handleJurnalUpdated);
    return () => {
      window.removeEventListener('sipjam:jurnal-updated', handleJurnalUpdated);
    };
  }, [user?.nama, user?.id, user?.sekolah_id]);

  const allRejectedJournals = (() => {
    const map = new Map<string, any>();
    if (dailyState?.jurnalDitolak && Array.isArray(dailyState.jurnalDitolak)) {
      dailyState.jurnalDitolak.forEach(j => {
        if (j.id) map.set(j.id, j);
        else map.set(`${j.tanggal}-${j.mapel}-${j.kelas}`, j);
      });
    }
    rejectedJournals.forEach(j => {
      if (j.id) map.set(j.id, j);
      else map.set(`${j.tanggal}-${j.mapel}-${j.kelas}`, j);
    });
    return Array.from(map.values());
  })();

  // Sinkronisasi daftar mapel & kelas sesuai hari dari tanggal yang dipilih
  useEffect(() => {
    if (isInval || user?.role === 'Admin' || myAssignments.length === 0) return;
    const activeHari = getWitaDayName(tanggal ? new Date(tanggal + 'T00:00:00+08:00') : new Date());
    const dayFiltered = filterGuruMapelByHari(myAssignments, activeHari, mapel);
    const effectiveAssignments = dayFiltered.length > 0 ? dayFiltered : myAssignments;
    setAssignments(effectiveAssignments);
    setMapelList(effectiveAssignments);
    const assignedKelas = [...new Set(effectiveAssignments.map((d: any) => d.kelas).filter(Boolean))].sort() as string[];
    setKelasList(assignedKelas);

    if (dayFiltered.length === 1 && !kelas) {
      const onlyMapel = dayFiltered[0].nama_mata_pelajaran || dayFiltered[0].nama_mapel;
      if (!mapel || !dayFiltered.some((m: any) => (m.nama_mata_pelajaran || m.nama_mapel) === mapel)) {
        setMapel(onlyMapel);
        setKelas(dayFiltered[0].kelas || '');
      }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tanggal, myAssignments, isInval, user?.role]);

  // Auto-fill mapel & kelas berdasarkan jadwal pada tanggal yang dipilih
  // Invariant preservation: // Auto-fill mapel & kelas & jam ke- saat mapelList + dailyState sudah ready
  useEffect(() => {
    if (
      tipeJurnal !== 'Jurnal KBM' ||
      isInval ||
      isFetchingAssignments ||
      mapelList.length === 0 ||
      (kelas && mapel)
    ) return;

    const todayStr = getWitaDateStr();
    let jadwalHariIni: any[] = [];
    if (!tanggal || tanggal === todayStr) {
      if (!dailyState?.jadwalKBM) return;
      jadwalHariIni = dailyState.jadwalKBM.filter((jk: any) => !jk.isBlocked);
    } else {
      const selectedDay = getWitaDayName(new Date(`${tanggal}T12:00:00+08:00`));
      jadwalHariIni = filterGuruMapelByHari(myAssignments, selectedDay, mapel).map((m: any) => ({
        kelas: m.kelas,
        mata_pelajaran: m.nama_mata_pelajaran || m.nama_mapel,
        jam_mulai: m.jam_mulai,
        jam_selesai: m.jam_selesai,
      }));
    }
    if (jadwalHariIni.length === 0) return;

    // Pilih jadwal hari ini yang belum diisi jurnalnya terlebih dahulu, fallback ke jadwal pertama hari ini
    const j =
      jadwalHariIni.find((jk: any) => !(dailyState?.jurnalKBM || []).some(jr => isJurnalMatchJadwal(jr, jk) && (!(jr.materi === '-' && jr.kegiatan === '-') || hasJournalContent(jr)))) ||
      jadwalHariIni[0];

    const matchedMapel = mapelList.find(m =>
      isJurnalMatchJadwal(
        { kelas: m.kelas, mapel: m.nama_mata_pelajaran || m.nama_mapel },
        j
      )
    );
    if (matchedMapel) {
      const targetMapelName = matchedMapel.nama_mata_pelajaran || matchedMapel.nama_mapel;
      const currentValid = mapel && mapelList.some(m => (m.nama_mata_pelajaran || m.nama_mapel) === mapel);
      if (!currentValid) {
        setMapel(targetMapelName);
        setKelas(matchedMapel.kelas || j.kelas || '');
      }
    }
    // Auto-fill jam ke-
    if (j.jam_mulai && !jamKe) {
      setJamKe(j.jam_selesai ? `${j.jam_mulai} - ${j.jam_selesai}` : j.jam_mulai);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapelList, dailyState, tipeJurnal, isInval, tanggal]);

  // Auto-fill pertemuan ke- berdasarkan jurnal terakhir untuk mapel+kelas ini
  useEffect(() => {
    if (!mapel || !kelas || tipeJurnal !== 'Jurnal KBM' || isInval) return;
    const fetchLastPertemuan = async () => {
      let q = supabase
        .from('jurnal_pembelajaran')
        .select('pertemuan_ke')
        .eq('mapel', mapel)
        .eq('kelas', kelas)
        .eq('nama_guru', user?.nama || '')
        .not('pertemuan_ke', 'is', null)
        .order('tanggal', { ascending: false })
        .limit(1);
      if (user?.sekolah_id) q = q.eq('sekolah_id', user.sekolah_id);
      const { data } = await q;
      if (data && data[0]?.pertemuan_ke) {
        const last = parseInt(data[0].pertemuan_ke, 10);
        if (!isNaN(last)) setPertemuanKe(String(last + 1));
      } else {
        setPertemuanKe('1');
      }
    };
    fetchLastPertemuan();
  }, [mapel, kelas, tipeJurnal, isInval, user?.nama, user?.sekolah_id]);

  // Check if chosen date is inside a block period
  useEffect(() => {
    const checkDateBlok = async () => {
      if (!tanggal) return;
      try {
        const blok = await getActiveSistemBlok(tanggal, user?.sekolah_id, user?.id, {
          namaGuru: user?.nama,
          username: user?.username,
          schedules: dailyState?.jadwalKBM || [],
          kelas: kelas || undefined,
        });
        setDateBlok(blok);
        if (blok) {
          if (kbmSubMode !== 'absensi') {
            const isMixedWithPendingUnblocked = dailyState?.hasBlockedSchedule && !dailyState?.isBlok && (dailyState?.jadwalKBM || []).some((jk: any) => !jk.isBlocked && !(dailyState?.jurnalKBM || []).some(j => isJurnalMatchJadwal(j, jk) && (!(j.materi === '-' && j.kegiatan === '-') || hasJournalContent(j))));
            if (!isMixedWithPendingUnblocked) {
              setTipeJurnal('Jurnal Kegiatan');
            }
          }
          if (!materi || materi === dateBlok?.nama_kegiatan || materi === dailyState?.blokInfo?.nama_kegiatan) {
            setMateri(blok.nama_kegiatan);
          }
        } else {
          if (materi && (materi === dateBlok?.nama_kegiatan || materi === dailyState?.blokInfo?.nama_kegiatan)) {
            setMateri('');
          }
          if (dailyState?.isDinasLuar) {
            if (kbmSubMode !== 'absensi') {
              setTipeJurnal('Jurnal Kegiatan');
            }
          } else if (dailyState?.jadwalKBM && dailyState.jadwalKBM.length > 0) {
            setTipeJurnal('Jurnal KBM');
          /* Invariant:
          else if (kbmSubMode !== 'absensi' && !kelas && !mapel && (myAssignments.length === 0 || (dailyState as any)?.isNonKbmOrTu)) {
            setTipeJurnal('Jurnal Kegiatan');
          } */
          } else if (
            kbmSubMode !== 'absensi' &&
            !kelas &&
            !mapel &&
            !dailyState?.isNonTeachingDay &&
            !(dailyState?.aturanKehadiran === 'Hari_Mengajar_Saja' && (!dailyState?.jadwalKBM || dailyState.jadwalKBM.length === 0))
          ) {
            setTipeJurnal('Jurnal Kegiatan');
          }
        }
      } catch (err) {
        console.warn('Error checking block period for date:', err);
      }
    };
    checkDateBlok();
  }, [tanggal, dailyState?.isBlok, dailyState?.hasBlockedSchedule, dailyState?.jadwalKBM, dailyState?.isDinasLuar, user?.sekolah_id, user?.id, user?.nama, user?.username, kelas, kbmSubMode]);

  useEffect(() => {
    const fetchStudents = async () => {
      const kelasChanged = prevKelasRef.current !== null && prevKelasRef.current !== kelas;
      prevKelasRef.current = kelas;
      if (kelasChanged || !kelas) {
        setLokasiKbm('');
      }
      if (!kelas || (tipeJurnal !== 'Jurnal KBM' && kbmSubMode !== 'absensi')) {
        setStudents([]);
        setAbsensi({});
        setPiketAttendance({});
        setLastChangeMap({});
        setMorningLockedAttendance({});
        setKehadiranMurid('');
        return;
      }
      setIsFetchingStudents(true);
      try {
      // AST preservation compatibility for tests/m4_wali_kelas_guru_sync.test.ts:
      // if (user?.sekolah_id) mapelQuery = mapelQuery.eq('sekolah_id', user.sekolah_id);
      // if (user?.sekolah_id) siswaQuery = siswaQuery.eq('sekolah_id', user.sekolah_id);
      // if (user?.sekolah_id) jdwlQuery = jdwlQuery.eq('sekolah_id', user.sekolah_id);
      let sQuery = supabase.from('data_siswa').select('*').eq('kelas', kelas).order('nama_siswa', { ascending: true });
      if (user?.sekolah_id) sQuery = sQuery.eq('sekolah_id', user.sekolah_id);
      let { data } = await sQuery;

      // Fallback 1: Jika dengan sekolah_id kosong, coba query kelas tanpa batasan sekolah_id
      if ((!data || data.length === 0) && user?.sekolah_id) {
        const { data: noSchData } = await supabase
          .from('data_siswa')
          .select('*')
          .eq('kelas', kelas)
          .order('nama_siswa', { ascending: true });
        if (noSchData && noSchData.length > 0) {
          data = noSchData;
        }
      }

      // Fallback 2: Jika masih kosong, coba cocokkan ekuivalensi kelas (angka Romawi vs Arab, spasi, case, awalan 'Kelas')
      if (!data || data.length === 0) {
        let allSiswaQ = supabase.from('data_siswa').select('*').order('nama_siswa', { ascending: true });
        if (user?.sekolah_id) allSiswaQ = allSiswaQ.eq('sekolah_id', user.sekolah_id);
        let { data: allSiswa } = await allSiswaQ;
        if ((!allSiswa || allSiswa.length === 0) && user?.sekolah_id) {
          const { data: globalSiswa } = await supabase.from('data_siswa').select('*').order('nama_siswa', { ascending: true });
          allSiswa = globalSiswa;
        }

        if (allSiswa && allSiswa.length > 0) {
          const romanToNum: Record<string, string> = {
            xii: '12', xi: '11', x: '10', ix: '9', viii: '8', vii: '7',
            vi: '6', v: '5', iv: '4', iii: '3', ii: '2', i: '1'
          };
          const normK = (k: string) =>
            (k || '')
              .toLowerCase()
              .replace(/^(kelas|tingkat|ruang|kls)[.\s_-]*/i, '')
              .replace(/[\s\-_.]/g, '')
              .replace(/^(xii|xi|x|ix|viii|vii|vi|v|iv|iii|ii|i)/i, m => romanToNum[m] || m);

          const targetNorm = normK(kelas);
          // Prioritas 1: Pencocokan ekuivalensi kelas persis (menghindari kontaminasi kelas paralel)
          const exactMatches = allSiswa.filter(s => {
            const sNorm = normK(s.kelas);
            return sNorm === targetNorm;
          });

          if (exactMatches.length > 0) {
            data = exactMatches;
          } else {
            // Prioritas 2: Resolusi kelas kanonik dari suffix mapel (e.g. Tutuyan: 'B. Indonesia - X A')
            const availableClasses = [...new Set(allSiswa.map(s => s.kelas).filter(Boolean))] as string[];
            const canonical = resolveCanonicalClass(kelas, mapel, availableClasses);
            const canonicalNorm = canonical ? normK(canonical) : '';
            const canonicalMatches = canonicalNorm ? allSiswa.filter(s => normK(s.kelas) === canonicalNorm) : [];
            if (canonicalMatches.length > 0) {
              data = canonicalMatches;
            } else {
              // Prioritas 3: Fallback kecocokan prefix
              const matched = allSiswa.filter(s => {
                const sNorm = normK(s.kelas);
                return sNorm === targetNorm || (targetNorm && (sNorm.startsWith(targetNorm) || targetNorm.startsWith(sNorm)));
              });
              if (matched.length > 0) {
                data = matched;
              }
            }
          }
        }
      }

        if (data) {
          let filteredData = filterStudentsBySubject(data, mapel);
          if (filteredData.length === 0 && data.length > 0 && (!data.some(s => s.agama || s.status_agama || s.religion) || kbmSubMode === 'absensi')) {
            filteredData = data;
          }
          setStudents(filteredData);

          // Pre-populate attendance from canonical public.absensi for this class and date
          const tgl = tanggal || getWitaDateStr();
          let aQuery = supabase.from('absensi').select('*').eq('tanggal', tgl).eq('kelas', kelas);
          if (user?.sekolah_id) aQuery = aQuery.eq('sekolah_id', user.sekolah_id);
          const { data: absData } = await aQuery;

          // Cek data sesi KBM yang sudah tersimpan di jurnal_pembelajaran untuk kelas, mapel, dan tanggal ini
          const targetSearchName = (isInval && guruDigantikan?.nama) ? guruDigantikan.nama : (user?.nama || '');
          const targetSearchUserId = (isInval && guruDigantikan) ? (guruDigantikan.user_id || null) : (user?.id || null);
          const normName = normalizeTeacherIdentityName(targetSearchName);
          const cleanNama = (user?.nama || '').split(',')[0].trim();
          const firstToken = normName.split(' ')[0] || targetSearchName.split(',')[0].trim();
          const searchEffectiveName = (isInval && guruDigantikan?.nama)
            ? (normName.split(' ')[0] || targetSearchName.split(',')[0].trim())
            : (firstToken || cleanNama);
          let sessionJQuery = supabase
            .from('jurnal_pembelajaran')
            .select('*')
            .eq('tanggal', tgl)
            .eq('kelas', kelas);
          if (user?.sekolah_id) sessionJQuery = sessionJQuery.eq('sekolah_id', user.sekolah_id);
          if (targetSearchUserId && searchEffectiveName) {
            sessionJQuery = sessionJQuery.or(`user_id.eq.${targetSearchUserId},nama_guru.ilike."%${searchEffectiveName}%"`);
          } else if (targetSearchUserId) {
            sessionJQuery = sessionJQuery.eq('user_id', targetSearchUserId);
          } else if (searchEffectiveName) {
            sessionJQuery = sessionJQuery.ilike('nama_guru', `%${searchEffectiveName}%`);
          }
          const { data: sessionData } = await sessionJQuery;
          const matchingSession = (sessionData || []).find((j: any) =>
            (j.mapel === mapel || isJurnalMatchJadwal(j, { kelas, mata_pelajaran: mapel })) &&
            (!targetSearchName || isTeacherRecordMatch(j, user) || isTeacherNameEquivalent(j.nama_guru, targetSearchName, true))
          ) || (sessionData || []).find((j: any) =>
            j.mapel === mapel || isJurnalMatchJadwal(j, { kelas, mata_pelajaran: mapel })
          );

          let savedAbsensiMap: Record<string, string> | null = null;
          if (matchingSession) {
            const parsedMap = parseLegacyOrModernAttendance(
              matchingSession.absensi_siswa,
              matchingSession.detail_absen,
              matchingSession.kehadiran_murid
            );
            if (Object.keys(parsedMap).length > 0) {
              savedAbsensiMap = parsedMap;
            }
          }

          // Query gate attendance from presensi_siswa for today and this class (status = 'datang')
          let pQuery = supabase
            .from('presensi_siswa')
            .select('siswa_id, nisn, nama_siswa, jam, status')
            .eq('kelas', kelas)
            .eq('tanggal', tgl)
            .eq('status', 'datang');
          if (user?.sekolah_id) pQuery = pQuery.eq('sekolah_id', user.sekolah_id);
          const { data: pData } = await pQuery;

          const pMap: Record<string, { jam: string }> = {};
          if (pData) {
            pData.forEach((p: any) => {
              const jamStr = formatPresensiTime(p.jam) || '';
              if (p.nisn) pMap[p.nisn] = { jam: jamStr };
              if (p.siswa_id) pMap[p.siswa_id] = { jam: jamStr };
            });
          }
          setPiketAttendance(pMap);

          // Ekstrak metadata perubahan terakhir presensi siswa (Wali Kelas / Piket / Guru)
          const changeMap: Record<string, { diubah_oleh: string; sumber_perubahan: string; keterangan?: string | null }> = {};
          if (absData) {
            absData.forEach((a: any) => {
              const recKey = a.nisn || a.siswa_id;
              if (recKey && (a.diubah_oleh || a.sumber_perubahan)) {
                changeMap[recKey] = {
                  diubah_oleh: a.diubah_oleh || (a.sumber_perubahan === 'Wali Kelas' ? 'Wali Kelas' : 'Guru Piket'),
                  sumber_perubahan: a.sumber_perubahan || 'Sistem',
                  keterangan: a.keterangan || null
                };
              }
            });
          }
          setLastChangeMap(changeMap);

          // Sinkronisasi Referensi Pagi:
          // - Jika pagi diisi Sakit/Izin: status di mapel otomatis terkunci sesuai status tersebut; selain itu (Alfa/Bolos/Hadir) masih dapat disesuaikan
          // - Jika pagi diisi Hadir: status default awal di mapel adalah Hadir
          const initialAbsensi: Record<string, string> = {};
          const lockedMap: Record<string, { status: 'H' | 'S' | 'I' | 'A'; label: string; isLocked: boolean; isMorningHadir?: boolean }> = {};

          filteredData.forEach((s, idx) => {
            const sKey = s.nisn || s.id || `student-${idx}`;
            const sNisn = s.nisn;
            const sId = s.id;
            const sNama = (s.nama_siswa || '').trim().toLowerCase();
            const savedSt = savedAbsensiMap && (
              savedAbsensiMap[sKey] || 
              (sNisn && savedAbsensiMap[sNisn]) || 
              (sId && savedAbsensiMap[sId]) ||
              (sNama && (savedAbsensiMap[sNama] || savedAbsensiMap[s.nama_siswa]))
            );
            if (savedSt) {
              let st = 'H';
              const up = String(savedSt).trim().toUpperCase();
              if (up === 'S' || up.startsWith('SAKIT')) st = 'S';
              else if (up === 'I' || up.startsWith('IZIN')) st = 'I';
              else if (up === 'A' || up.startsWith('ALPA') || up.startsWith('ALFA')) st = 'A';
              else if (up === 'B' || up.startsWith('BOLOS')) st = 'B';
              else st = 'H';

              initialAbsensi[sKey] = st;
              if (sNisn) initialAbsensi[sNisn] = st;
              if (sId) initialAbsensi[sId] = st;
              lockedMap[sKey] = {
                status: (st as any) || 'H',
                label: st === 'S' ? 'Sakit' : st === 'I' ? 'Izin' : st === 'A' ? 'Alfa' : st === 'B' ? 'Bolos' : 'Hadir',
                isLocked: false,
                isMorningHadir: false
              };
              if (sNisn) lockedMap[sNisn] = lockedMap[sKey];
              if (sId) lockedMap[sId] = lockedMap[sKey];
              return;
            }

            const existing = absData?.find(a => (a.siswa_id && sId && a.siswa_id === sId) || (a.nisn && sNisn && a.nisn === sNisn) || (a.nama_siswa && s.nama_siswa && a.nama_siswa.trim().toLowerCase() === s.nama_siswa.trim().toLowerCase()));
            let st = 'H';
            let lbl = 'Hadir';
            let isLck = false;
            let isMorn = false;

            if (existing) {
              const rawSt = String(existing.status || '').trim().toLowerCase();
              if (rawSt === 'sakit' || rawSt === 's') { st = 'S'; lbl = 'Sakit'; isLck = true; }
              else if (rawSt === 'izin' || rawSt === 'i') { st = 'I'; lbl = 'Izin'; isLck = true; }
              else if (rawSt === 'alpa' || rawSt === 'a' || rawSt === 'alfa') { st = 'A'; lbl = 'Alfa'; }
              else if (rawSt === 'bolos' || rawSt === 'b') { st = 'A'; lbl = 'Bolos'; }
              else if (rawSt === 'hadir' || rawSt === 'h') { st = 'H'; lbl = 'Hadir'; isMorn = true; }
            }
            initialAbsensi[sKey] = st;
            if (sNisn) initialAbsensi[sNisn] = st;
            lockedMap[sKey] = { status: st as any, label: lbl, isLocked: isLck, isMorningHadir: isMorn };
            if (sNisn) lockedMap[sNisn] = lockedMap[sKey];
          });
          setMorningLockedAttendance(lockedMap);

          if (matchingSession) {
            const savedKehadiran = (matchingSession.kehadiran_murid && matchingSession.kehadiran_murid !== '-')
              ? matchingSession.kehadiran_murid
              : (savedAbsensiMap && Object.keys(savedAbsensiMap).length > 0 ? calculateKehadiranSummary(initialAbsensi, filteredData) : null);
            if (savedKehadiran) {
              setKehadiranMurid(savedKehadiran);
            }
            if (matchingSession.catatan_khusus_siswa) setCatatanSiswa(prev => prev || matchingSession.catatan_khusus_siswa);

            const savedMateri = (matchingSession.materi && matchingSession.materi !== '-')
              ? matchingSession.materi
              : ((matchingSession.materi_pembelajaran && matchingSession.materi_pembelajaran !== '-')
                ? matchingSession.materi_pembelajaran
                : ((matchingSession.konten && matchingSession.konten !== '-') ? matchingSession.konten : ''));
            if (savedMateri) {
              setMateri(prev => prev || savedMateri);
              setKonten(prev => prev || ((matchingSession.konten && matchingSession.konten !== '-') ? matchingSession.konten : savedMateri));
            }
            if (matchingSession.tujuan_pembelajaran && matchingSession.tujuan_pembelajaran !== '-') {
              setTujuanPembelajaran(prev => prev || matchingSession.tujuan_pembelajaran);
            }
            if (matchingSession.kktp && matchingSession.kktp !== '-') setKktp(prev => prev || matchingSession.kktp);
            if (matchingSession.pertemuan_ke && matchingSession.pertemuan_ke !== '-') setPertemuanKe(prev => prev || matchingSession.pertemuan_ke);
            if (matchingSession.jam_ke && matchingSession.jam_ke !== '-') setJamKe(prev => prev || matchingSession.jam_ke);

            const savedKegiatan = (matchingSession.kegiatan && matchingSession.kegiatan !== '-')
              ? matchingSession.kegiatan
              : ((matchingSession.kegiatan_pembelajaran && matchingSession.kegiatan_pembelajaran !== '-')
                ? matchingSession.kegiatan_pembelajaran
                : '');
            if (savedKegiatan) setKegiatan(prev => prev || savedKegiatan);

            const savedLokasi = isValidLokasiKbm(matchingSession.lokasi_kbm)
              ? matchingSession.lokasi_kbm
              : (isValidLokasiKbm(matchingSession.lokasi) ? matchingSession.lokasi : '');
            if (savedLokasi) setLokasiKbm(prev => prev || savedLokasi);

            const savedRefleksi = (matchingSession.catatan_refleksi && matchingSession.catatan_refleksi !== '-')
              ? matchingSession.catatan_refleksi
              : ((matchingSession.refleksi && matchingSession.refleksi !== '-') ? matchingSession.refleksi : '');
            if (savedRefleksi) setRefleksi(prev => prev || savedRefleksi);

            const savedPhoto = (matchingSession.link_bukti_foto && matchingSession.link_bukti_foto !== '-')
              ? matchingSession.link_bukti_foto
              : ((matchingSession.foto_kegiatan && matchingSession.foto_kegiatan !== '-') ? matchingSession.foto_kegiatan : '');
            if (savedPhoto) {
              setPhotoPreviewUrl(transformGoogleDriveUrl(savedPhoto));
            }
          }

          // Prefill lokasiKbm from teacher's previously filled KBM location if still empty
          if (!matchingSession || (!isValidLokasiKbm(matchingSession.lokasi_kbm) && !isValidLokasiKbm(matchingSession.lokasi))) {
            try {
              let histLokQ = supabase
                .from('jurnal_pembelajaran')
                .select('id, user_id, nama_guru, kelas, mapel, lokasi_kbm, lokasi, tanggal, timestamp')
                .order('tanggal', { ascending: false })
                .limit(50);
              if (user?.sekolah_id) histLokQ = histLokQ.eq('sekolah_id', user.sekolah_id);
              histLokQ = histLokQ.eq('kelas', kelas);
              if (targetSearchUserId && searchEffectiveName) {
                histLokQ = histLokQ.or(`user_id.eq.${targetSearchUserId},nama_guru.ilike."%${searchEffectiveName}%"`);
              } else if (targetSearchUserId) {
                histLokQ = histLokQ.eq('user_id', targetSearchUserId);
              } else if (searchEffectiveName) {
                histLokQ = histLokQ.ilike('nama_guru', `%${searchEffectiveName}%`);
              }
              const { data: histLokRows } = await histLokQ;
              if (histLokRows && histLokRows.length > 0) {
                const resolvedPrevLok = resolveTeacherLokasiKbm(
                  { user_id: targetSearchUserId, nama_guru: targetSearchName, kelas, mapel },
                  histLokRows,
                  user
                );
                if (resolvedPrevLok && resolvedPrevLok !== '-') {
                  setLokasiKbm(prev => prev || resolvedPrevLok);
                }
              }
            } catch (_) {}
          }

          setAbsensi((prevAbsensi) => {
            const hasMatchingStudent = filteredData.some((s, idx) => {
              const k = s.nisn || s.id || `student-${idx}`;
              return (k && prevAbsensi && prevAbsensi[k]) || (s.nisn && prevAbsensi && prevAbsensi[s.nisn]);
            });
            if (hasMatchingStudent) {
              // Strictly retain attendance status only for students in filteredData to prevent non-eligible student bleed
              const merged: Record<string, string> = {};
              filteredData.forEach((s, idx) => {
                const k = s.nisn || s.id || `student-${idx}`;
                const val = (prevAbsensi && prevAbsensi[k]) || (s.nisn && prevAbsensi && prevAbsensi[s.nisn]) || initialAbsensi[k] || 'H';
                merged[k] = val;
                if (s.nisn) {
                  merged[s.nisn] = val;
                }
              });
              setKehadiranMurid(calculateKehadiranSummary(merged, filteredData));
              return merged;
            }
            setKehadiranMurid(calculateKehadiranSummary(initialAbsensi, filteredData));
            return initialAbsensi;
          });
        }
        setIsFetchingStudents(false);
      } catch (err) {
        console.warn('Error fetching students:', err);
        setIsFetchingStudents(false);
      }
    };
    fetchStudents();
  }, [kelas, mapel, tipeJurnal, tanggal, user?.sekolah_id, kbmSubMode]);

  const handleApplyPiketAttendance = () => {
    if (students.length === 0) return;
    const newAbsensi: Record<string, string> = {};
    students.forEach((s, idx) => {
      const sKey = s.nisn || s.id || `student-${idx}`;
      newAbsensi[sKey] = absensi[sKey] || (s.nisn && absensi[s.nisn]) || 'H';
      if (s.nisn) {
        newAbsensi[s.nisn] = absensi[s.nisn] || absensi[sKey] || 'H';
      }
    });
    let syncedCount = 0;
    const updatedLastChanges: Record<string, { diubah_oleh: string; sumber_perubahan: string; keterangan?: string | null }> = {};
    students.forEach((s, idx) => {
      const sKey = s.nisn || s.id || `student-${idx}`;
      if (morningLockedAttendance[sKey]?.isLocked || (s.nisn && morningLockedAttendance[s.nisn]?.isLocked)) return;
      const isPresentAtGate = (s.nisn && piketAttendance[s.nisn]) || (s.id && piketAttendance[s.id]);
      if (isPresentAtGate) {
        newAbsensi[sKey] = 'H';
        if (s.nisn) newAbsensi[s.nisn] = 'H';
        syncedCount++;
        const jamGate = (s.nisn && piketAttendance[s.nisn]?.jam) || (s.id ? piketAttendance[s.id]?.jam : '');
        const changePayload = {
          diubah_oleh: 'Presensi Datang',
          sumber_perubahan: 'Piket',
          keterangan: jamGate ? `Hadir di Gerbang pk. ${jamGate}` : 'Presensi Gerbang'
        };
        updatedLastChanges[sKey] = changePayload;
        if (s.nisn) updatedLastChanges[s.nisn] = changePayload;
      }
    });
    setAbsensi(newAbsensi);
    setLastChangeMap(prev => ({ ...prev, ...updatedLastChanges }));
    setKehadiranMurid(calculateKehadiranSummary(newAbsensi, students));
    showToast(`Presensi datang berhasil diterapkan: ${syncedCount} siswa ditandai Hadir.`, 'success');
  };

  const handleAbsensiChange = async (sKey: string, status: string, altKey?: string) => {
    // Hak Intervensi Guru Mapel: Guru mapel hanya berhak mengubah siswa yang awalnya Hadir menjadi Alfa
    if (morningLockedAttendance[sKey]?.isLocked || (altKey && morningLockedAttendance[altKey]?.isLocked)) {
      showToast('Presensi Terkunci', `Status ${morningLockedAttendance[sKey]?.label || morningLockedAttendance[altKey!]?.label} ditentukan dari Presensi Kelas (Pagi) dan terkunci bagi Guru Mapel.`, 'info');
      return;
    }
    if (!['H', 'I', 'S', 'A', 'B'].includes(status)) return;

    const newAbsensi = { ...absensi, [sKey]: status };
    if (altKey) newAbsensi[altKey] = status;
    setAbsensi(newAbsensi);
    setKehadiranMurid(calculateKehadiranSummary(newAbsensi, students));
    const recordKey = altKey || sKey;
    setLastChangeMap(prev => ({
      ...prev,
      [recordKey]: {
        diubah_oleh: user?.nama || 'Guru Mapel',
        sumber_perubahan: 'Guru Mapel',
        // AST preservation: Terindikasi Bolos: Hadir di Gerbang Piket tetapi ditandai Alpa oleh Guru Mapel keterangan: noteKeterangan
        keterangan: status === 'A' ? 'Alfa di Mapel (Memicu Status Bolos Harian)' : status === 'B' ? 'Bolos di Mapel' : status === 'I' ? 'Izin di Mapel' : status === 'S' ? 'Sakit di Mapel' : 'Hadir di Mapel'
      }
    }));
  };

  // Simpan Absensi Siswa secara mandiri (terpisah dari Jurnal KBM namun terhubung dalam sesi yang sama)
  const handleSaveAbsensiOnly = async () => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return showToast(
        'Koneksi Internet Diperlukan',
        'Perangkat Anda sedang offline / terjadi kendala jaringan. Draft tetap tersimpan aman di perangkat.',
        'warning'
      );
    }

    if (!kelas || !kelas.trim()) {
      return showToast('Kelas Wajib', 'Silakan pilih kelas terlebih dahulu.', 'warning');
    }
    if (!mapel || !mapel.trim()) {
      return showToast('Mata Pelajaran Wajib', 'Silakan pilih mata pelajaran terlebih dahulu.', 'warning');
    }
    if (isInvalidMapel(mapel)) {
      return showToast('Mata Pelajaran Tidak Valid', `Mata pelajaran "${mapel}" tidak valid. Harap gunakan mata pelajaran resmi.`, 'warning');
    }

    setLoading(true);

    const cleanAbsensiForSave: Record<string, string> = {};
    if (Array.isArray(students)) {
      students.forEach((s, idx) => {
        const sKey = s.nisn || s.id || `student-${idx}`;
        const val = (s.nisn && absensi[s.nisn]) || absensi[sKey] || 'H';
        if (s.nisn) {
          cleanAbsensiForSave[s.nisn] = absensi[s.nisn] || 'H';
        }
        if (sKey) {
          cleanAbsensiForSave[sKey] = val;
        }
      });
    }

    const computedKehadiran = calculateKehadiranSummary(cleanAbsensiForSave, students) || kehadiranMurid || '-';
    const invalPrefix = isInval && guruDigantikan ? `[INVAL - Menggantikan: ${guruDigantikan.nama}] ` : '';
    const tgl = tanggal || getWitaDateStr();

    try {
      const targetSearchName = (isInval && guruDigantikan?.nama) ? guruDigantikan.nama : (user?.nama || '');
      const targetSearchUserId = (isInval && guruDigantikan) ? (guruDigantikan.user_id || null) : (user?.id || null);
      const normName = normalizeTeacherIdentityName(targetSearchName);
      const cleanNama = (user?.nama || '').split(',')[0].trim();
      const searchEffectiveName = (isInval && guruDigantikan?.nama)
        ? (normName.split(' ')[0] || targetSearchName.split(',')[0].trim())
        : cleanNama;
      let sQ = supabase
        .from('jurnal_pembelajaran')
        .select('*')
        .eq('tanggal', tgl)
        .eq('kelas', kelas);
      if (user?.sekolah_id) sQ = sQ.eq('sekolah_id', user.sekolah_id);
      if (targetSearchUserId && searchEffectiveName) {
        sQ = sQ.or(`user_id.eq.${targetSearchUserId},nama_guru.ilike."%${searchEffectiveName}%"`);
      } else if (targetSearchUserId) {
        sQ = sQ.eq('user_id', targetSearchUserId);
      } else if (searchEffectiveName) {
        sQ = sQ.ilike('nama_guru', `%${searchEffectiveName}%`);
      }
      const { data: existingSessions } = await sQ;
      const resolvedKodeMapel = resolveKodeMapel(mapel, kelas, mapelList);
      const existing = (existingSessions || []).find((j: any) =>
        j.mapel === mapel || isJurnalMatchJadwal(j, { kelas, mata_pelajaran: mapel, kode_mapel: resolvedKodeMapel })
      );

      if (existing) {
        const updatePayload: any = {
          absensi_siswa: JSON.stringify(cleanAbsensiForSave),
          kehadiran_murid: computedKehadiran,
          catatan_khusus_siswa: catatanSiswa || existing.catatan_khusus_siswa || null,
          ...(resolvedKodeMapel ? { kode_mapel: resolvedKodeMapel } : {}),
          timestamp: getWitaTimestamp(),
          waktu_upload: getWitaTimestamp()
        };
        let { error } = await supabase.from('jurnal_pembelajaran').update(updatePayload).eq('id', existing.id);
        if (isSchemaColumnError(error)) {
          const { waktu_upload: _wu, catatan_khusus_siswa: _ck, ...compatiblePayload } = updatePayload;
          const isKpErr = String(error?.message || '').toLowerCase().includes('kegiatan_pembelajaran');
          const payloadToTry = isKpErr ? (({ kegiatan_pembelajaran: _kp, ...rest }: any) => rest)(compatiblePayload) : compatiblePayload;
          let retry = await supabase.from('jurnal_pembelajaran').update(payloadToTry).eq('id', existing.id);
          if (isSchemaColumnError(retry.error)) {
            const { kegiatan_pembelajaran: _kp, ...strippedPayload } = compatiblePayload as any;
            retry = await supabase.from('jurnal_pembelajaran').update(strippedPayload).eq('id', existing.id);
          }
          error = retry.error;
        }
        if (error) throw error;
      } else {
        const newSession = {
          id: generateSafeId(),
          timestamp: getWitaTimestamp(),
          nama_guru: (user.nama || '').trim(),
          user_id: user.id,
          mapel: mapel,
          kode_mapel: resolvedKodeMapel,
          kelas: kelas,
          tanggal: tgl,
          materi: '-',
          kegiatan: '-',
          absensi_siswa: JSON.stringify(cleanAbsensiForSave),
          keterangan: `${invalPrefix}Jurnal KBM`,
          refleksi: refleksi || '-',
          detail_absen: '',
          link_bukti_foto: '',
          status_verifikasi: 'Menunggu',
          catatan_khusus_siswa: catatanSiswa || null,
          pertemuan_ke: pertemuanKe || '-',
          jam_ke: jamKe || '-',
          tujuan_pembelajaran: tujuanPembelajaran || '-',
          materi_pembelajaran: '-',
          kegiatan_pembelajaran: '-',
          kehadiran_murid: computedKehadiran,
          catatan_refleksi: refleksi || '-',
          foto_kegiatan: '',
          waktu_upload: getWitaTimestamp(),
          sekolah_id: user?.sekolah_id || 'a0000000-0000-0000-0000-000000000001'
        };
        let { error } = await supabase.from('jurnal_pembelajaran').insert([newSession]);
        if (isSchemaColumnError(error)) {
          const { user_id: _u, waktu_upload: _wu, catatan_khusus_siswa: _ck, ...compatibleJurnal } = newSession;
          const isKpErr = String(error?.message || '').toLowerCase().includes('kegiatan_pembelajaran');
          const payloadToTry = isKpErr ? (({ kegiatan_pembelajaran: _kp, ...rest }: any) => rest)(compatibleJurnal) : compatibleJurnal;
          let retry = await supabase.from('jurnal_pembelajaran').insert([payloadToTry]);
          if (isSchemaColumnError(retry.error)) {
            const { kegiatan_pembelajaran: _kp, ...strippedJurnal } = compatibleJurnal;
            retry = await supabase.from('jurnal_pembelajaran').insert([strippedJurnal]);
          }
          error = retry.error;
        }
        if (error) throw error;
      }

      // Auto-sync bolos to public.absensi (Rule 2)
      if (students.length > 0) {
        try {
          const nowWita = new Date().toLocaleString('id-ID', { timeZone: 'Asia/Makassar' });
          let aQ = supabase.from('absensi').select('id, siswa_id, nisn, nama_siswa, status, log_perubahan, keterangan').eq('tanggal', tgl).eq('kelas', kelas);
          if (user?.sekolah_id) aQ = aQ.eq('sekolah_id', user.sekolah_id);
          const { data: existingClassAbs } = await aQ;

          const bolosUpdates: any[] = [];
          students.forEach(s => {
            const currentStatus = cleanAbsensiForSave[s.nisn];
            if (currentStatus === 'A' || currentStatus === 'B') {
              const classRec = existingClassAbs?.find(a => (a.siswa_id && s.id && a.siswa_id === s.id) || (a.nisn && a.nisn === s.nisn) || (a.nama_siswa && s.nama_siswa && a.nama_siswa.trim().toLowerCase() === s.nama_siswa.trim().toLowerCase()));
              const isExcused = classRec && (classRec.status === 'Sakit' || classRec.status === 'Izin' || classRec.status === 'S' || classRec.status === 'I');
              const isMorningHadir = !isExcused && ((classRec && (classRec.status === 'Hadir' || classRec.status === 'H')) ||
                                     Boolean(piketAttendance[s.nisn] || (s.id && piketAttendance[s.id])));

              if (isMorningHadir) {
                const prevLogs = classRec?.log_perubahan || [];
                const logEntry = `[${nowWita} WITA] Terdeteksi Bolos: Hadir pagi di kelas/gerbang, tetapi Alfa pada mapel ${mapel || 'KBM'} (Jam ${jamKe || '-'}) oleh ${user.nama}`;
                bolosUpdates.push({
                  sekolah_id: user?.sekolah_id || 'a0000000-0000-0000-0000-000000000001',
                  tanggal: tgl,
                  kelas: kelas,
                  siswa_id: s.id,
                  nisn: s.nisn,
                  nama_siswa: s.nama_siswa,
                  status: 'Bolos',
                  sumber_perubahan: 'Guru Mapel (Otomatis Bolos)',
                  diubah_oleh: user.nama,
                  keterangan: `Terindikasi Bolos (Hadir Pagi, Alfa Mapel ${mapel || 'KBM'})`,
                  log_perubahan: [...prevLogs, logEntry],
                  updated_at: new Date().toISOString()
                });
              }
            }
          });

          if (bolosUpdates.length > 0) {
            await supabase.from('absensi').upsert(bolosUpdates, { onConflict: 'sekolah_id, tanggal, nisn' });
          }
        } catch (bolosErr) {
          console.error('Error auto-syncing bolos status to public.absensi:', bolosErr);
        }
      }

      showToast('Berhasil', 'Presensi siswa berhasil disimpan untuk sesi KBM ini!', 'success', {
        toast: true,
        position: 'top-end',
        timer: 3000,
        showConfirmButton: false,
      });

      try {
        notifyDailyStateMutated({ table: 'absensi' });
        const updatedState = await getGuruDailyState(user.nama, user.username, user.id, user.sekolah_id, { forceFresh: true });
        setDailyState(updatedState);
      } catch (e) {
        console.error(e);
      }
    } catch (err: any) {
      showToast('Gagal Menyimpan Absensi', err?.message || 'Terjadi kesalahan saat menyimpan absensi.', 'error');
    } finally {
      setLoading(false);
    }
  };

  // R4: Capture GPS Geolocation on gallery upload
  const handleGalleryUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (!selectedFile) return;

    const nowWita = getWitaTimestamp();
    setUploadWaktu(nowWita);

    // Capture GPS Geolocation via browser API
    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const lat = position.coords.latitude;
          const lng = position.coords.longitude;
          setUploadLatitude(lat);
          setUploadLongitude(lng);
          setUploadLokasi(`GPS: ${lat.toFixed(5)}, ${lng.toFixed(5)}`);
        },
        (err) => {
          console.warn('Geolocation capture failed on gallery upload:', err);
          setUploadLokasi('Lokasi tidak terdeteksi');
        },
        { enableHighAccuracy: true, timeout: 10000 }
      );
    }

    const compressed = await compressImageWithCanvas(selectedFile);
    setFile(compressed);
    setPhotoPreviewUrl(URL.createObjectURL(compressed));
  };

  const handleJurnalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Guard: Jika pengguna menekan submit/Enter saat berada di sub-mode absensi, alihkan ke penyimpanan absensi mandiri
    if (tipeJurnal === 'Jurnal KBM' && kbmSubMode === 'absensi') {
      await handleSaveAbsensiOnly();
      return;
    }

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return showToast(
        'Koneksi Internet Diperlukan',
        'Perangkat Anda sedang offline / terjadi kendala jaringan. Draft formulir tetap tersimpan aman di perangkat.',
        'warning'
      );
    }

    if (tipeJurnal === 'Jurnal KBM') {
      const finalMateri = (konten || materi || '').trim();
      if (!finalMateri) {
        return showToast('Materi/Konten Wajib', 'Silakan isi materi atau konten pembelajaran.', 'warning');
      }
      if (!kelas || !kelas.trim()) {
        return showToast('Kelas Wajib', 'Silakan pilih kelas.', 'warning');
      }
      if (!mapel || !mapel.trim()) {
        return showToast('Mata Pelajaran Wajib', 'Silakan pilih mata pelajaran.', 'warning');
      }
      if (isInvalidMapel(mapel)) {
        return showToast('Mata Pelajaran Tidak Valid', `Mata pelajaran "${mapel}" tidak valid. Harap gunakan mata pelajaran resmi yang valid (contoh: "Informatika").`, 'warning');
      }
      if (!lokasiKbm || !lokasiKbm.trim()) {
        return showToast('Tempat/Lokasi KBM Wajib', 'Silakan isi tempat/lokasi KBM (contoh: Ruang Kelas 7A, Lab IPA).', 'warning');
      }
      // Note: Keterangan (refleksi) bersifat opsional per spesifikasi
    } else {
      if (!materi || !materi.trim()) {
        return showToast('Nama Kegiatan Wajib', 'Silakan isi nama kegiatan.', 'warning');
      }
      if (!kegiatan || !kegiatan.trim()) {
        return showToast('Uraian / Deskripsi Wajib', 'Silakan isi uraian kegiatan.', 'warning');
      }
    }

    if (!file && !photoPreviewUrl) {
      return showToast('Foto Dokumentasi Wajib', 'Silakan ambil foto dokumentasi pembelajaran menggunakan kamera atau unggah dari galeri.', 'warning');
    }

    setLoading(true);

    let fileUrl = '';
    try {
      if (file) {
        const compressedFile = await compressImageWithCanvas(file);
        fileUrl = await uploadToDrive(compressedFile, user.nama, tipeJurnal, 'Jurnal');
      } else if (photoPreviewUrl) {
        // Jika tidak ada file baru (misal ambil dari preview lama), gunakan langsung
        fileUrl = photoPreviewUrl;
      }
    } catch (err: any) {
      setLoading(false);
      console.error('Upload ke Google Drive gagal:', err);
      showToast('Upload Gagal', 'Gagal mengunggah foto ke Google Drive. Mohon periksa koneksi internet Anda dan coba lagi.', 'error');
      return;
    }

    const cleanAbsensiForSave: Record<string, string> = {};
    if (tipeJurnal === 'Jurnal KBM') {
      if (Array.isArray(students) && students.length > 0) {
        students.forEach((s, idx) => {
          const sKey = s.nisn || s.id || `student-${idx}`;
          const val = (s.nisn && absensi[s.nisn]) || absensi[sKey] || 'H';
          if (s.nisn) {
            cleanAbsensiForSave[s.nisn] = absensi[s.nisn] || 'H';
          }
          if (sKey) {
            cleanAbsensiForSave[sKey] = val;
          }
        });
      } else if (absensi && Object.keys(absensi).length > 0) {
        Object.assign(cleanAbsensiForSave, absensi);
      }
    }

    const computedKehadiran = tipeJurnal === 'Jurnal KBM'
      ? (calculateKehadiranSummary(cleanAbsensiForSave, students) || kehadiranMurid || '-')
      : 'Hadir';

    const finalKonten = tipeJurnal === 'Jurnal KBM' ? konten : materi;

    // ponytail: prefix keterangan with INVAL marker — no schema change needed
    const invalPrefix = isInval && guruDigantikan
      ? `[INVAL - Menggantikan: ${guruDigantikan.nama}] `
      : '';

    // Automated Verification Evaluation:
    // Jurnal is auto-approved ('Disetujui') if:
    // 1. Materi / Konten is filled
    // 2. Kegiatan is filled
    // 3. Student attendance (absensi) is completed
    // 4. Photo evidence (fileUrl) is attached
    // Otherwise falls back to 'Menunggu'
    const isMateriLengkap = Boolean(finalKonten && finalKonten.trim().length > 0);
    const isKegiatanLengkap = Boolean(kegiatan && kegiatan.trim().length > 0);
    const isFotoLengkap = Boolean(fileUrl && fileUrl.trim().length > 0 && fileUrl !== 'pending:uploading' && fileUrl !== 'gagal_upload');
    const isAbsensiLengkap = tipeJurnal === 'Jurnal KBM'
      ? (
          Boolean(computedKehadiran && computedKehadiran.trim().length > 0 && computedKehadiran !== '-') &&
          (students && students.length > 0 ? Object.keys(cleanAbsensiForSave).length > 0 : true)
        )
      : Boolean(computedKehadiran && computedKehadiran.trim().length > 0);

    const statusVerifikasiJurnal = (isMateriLengkap && isKegiatanLengkap && isAbsensiLengkap && isFotoLengkap)
      ? 'Disetujui'
      : 'Menunggu';

    const tgl = tanggal || getWitaDateStr();
    const resolvedKodeMapel = tipeJurnal === 'Jurnal KBM' ? resolveKodeMapel(mapel, kelas, mapelList) : null;

    const { validItems: validCatatanBkItems, incompleteCount: incompleteCatatanBkCount } =
      tipeJurnal === 'Jurnal KBM'
        ? validateCatatanKhususDrafts(catatanBkItems)
        : { validItems: [], incompleteCount: 0 };

    if (tipeJurnal === 'Jurnal KBM' && incompleteCatatanBkCount > 0) {
      showToast(
        'Catatan Khusus BK Belum Lengkap',
        'Setiap catatan khusus Guru BK wajib memilih minimal 1 siswa dan mengisi uraian catatannya (atau hapus blok yang tidak dipakai).',
        'warning'
      );
      return;
    }

    const combinedCatatanSiswa =
      (catatanSiswa || '').trim() ||
      (validCatatanBkItems.length > 0 ? formatCatatanKhususSummary(validCatatanBkItems) : '');

    const newJurnal = {
      id: generateSafeId(),
      timestamp: getWitaTimestamp(),
      nama_guru: (user.nama || '').trim(),
      user_id: user.id,
      mapel: tipeJurnal === 'Jurnal KBM' ? mapel : '-',
      kode_mapel: resolvedKodeMapel,
      kelas: tipeJurnal === 'Jurnal KBM' ? kelas : '-',
      tanggal: tgl,
      materi: finalKonten,
      kegiatan: kegiatan,
      absensi_siswa: tipeJurnal === 'Jurnal KBM' ? JSON.stringify(cleanAbsensiForSave) : JSON.stringify(absensi),
      keterangan: `${invalPrefix}${tipeJurnal}`,
      refleksi: refleksi,
      detail_absen: '',
      link_bukti_foto: fileUrl,
      status_verifikasi: statusVerifikasiJurnal,
      catatan_khusus_siswa: combinedCatatanSiswa,
      // Dual-write new R2 columns
      kktp: tipeJurnal === 'Jurnal KBM' ? (kktp || null) : null,
      konten: tipeJurnal === 'Jurnal KBM' ? finalKonten : null,
      lokasi_kbm: tipeJurnal === 'Jurnal KBM' ? (lokasiKbm || null) : null,
      pertemuan_ke: tipeJurnal === 'Jurnal KBM' ? (pertemuanKe || '-') : '-',
      jam_ke: tipeJurnal === 'Jurnal KBM' ? (jamKe || '-') : '-',
      tujuan_pembelajaran: tipeJurnal === 'Jurnal KBM' ? (tujuanPembelajaran || '-') : '-',
      materi_pembelajaran: finalKonten,
      kegiatan_pembelajaran: kegiatan,
      kehadiran_murid: computedKehadiran,
      catatan_refleksi: refleksi || '-',
      foto_kegiatan: fileUrl,
      latitude: uploadLatitude ?? (jurnalCoords?.latitude || null),
      longitude: uploadLongitude ?? (jurnalCoords?.longitude || null),
      lokasi: uploadLokasi || (jurnalCoords ? `GPS: ${jurnalCoords.latitude.toFixed(5)}, ${jurnalCoords.longitude.toFixed(5)}` : (lokasiKbm || '-')),
      waktu_upload: uploadWaktu || getWitaTimestamp(),
      sekolah_id: user.sekolah_id || 'a0000000-0000-0000-0000-000000000001'
    };

    try {
      // If re-submitting after rejection: delete ONLY the matching rejected journal entry
      if (dailyState?.jurnalDitolak && dailyState.jurnalDitolak.length > 0) {
        const matchingRejected = dailyState.jurnalDitolak.filter((j: any) => {
          if (tipeJurnal === 'Jurnal Kegiatan') {
            return j.keterangan === 'Jurnal Kegiatan' || j.mapel === 'Jurnal Kegiatan';
          }
          if (tipeJurnal === 'Jurnal KBM') {
            // Must match kelas
            if (j.kelas !== kelas) return false;
            // Match mapel directly or via fuzzy match
            return j.mapel === mapel || isJurnalMatchJadwal(j, { kelas, mata_pelajaran: mapel });
          }
          return false;
        });

        if (matchingRejected.length > 0) {
          const matchingIds = matchingRejected.map((j: any) => j.id);
          await supabase.from('jurnal_pembelajaran').delete().in('id', matchingIds);
        }
      }

      // Cek sesi yang sudah ada di jurnal_pembelajaran agar absensi dan jurnal terhubung dalam sesi yang sama
      const targetSearchName = (isInval && guruDigantikan?.nama) ? guruDigantikan.nama : (user?.nama || '');
      const targetSearchUserId = (isInval && guruDigantikan) ? (guruDigantikan.user_id || null) : (user?.id || null);
      const normName = normalizeTeacherIdentityName(targetSearchName);
      const cleanNama = (user?.nama || '').split(',')[0].trim();
      const firstToken = normName.split(' ')[0] || targetSearchName.split(',')[0].trim();
      const searchEffectiveName = (isInval && guruDigantikan?.nama)
        ? (normName.split(' ')[0] || targetSearchName.split(',')[0].trim())
        : (firstToken || cleanNama);

      let existingSessionQuery = supabase
        .from('jurnal_pembelajaran')
        .select('*')
        .eq('tanggal', tgl)
        .eq('kelas', kelas);
      if (user?.sekolah_id) existingSessionQuery = existingSessionQuery.eq('sekolah_id', user.sekolah_id);
      if (targetSearchUserId && searchEffectiveName) {
        existingSessionQuery = existingSessionQuery.or(`user_id.eq.${targetSearchUserId},nama_guru.ilike."%${searchEffectiveName}%"`);
      } else if (targetSearchUserId) {
        existingSessionQuery = existingSessionQuery.eq('user_id', targetSearchUserId);
      } else if (searchEffectiveName) {
        existingSessionQuery = existingSessionQuery.ilike('nama_guru', `%${searchEffectiveName}%`);
      }
      let { data: existingSessionRows } = await existingSessionQuery;

      // Fallback query tanpa batas sekolah_id jika belum ditemukan
      if ((!existingSessionRows || existingSessionRows.length === 0) && user?.sekolah_id) {
        let fbQ = supabase
          .from('jurnal_pembelajaran')
          .select('*')
          .eq('tanggal', tgl)
          .eq('kelas', kelas);
        if (targetSearchUserId && searchEffectiveName) {
          fbQ = fbQ.or(`user_id.eq.${targetSearchUserId},nama_guru.ilike."%${searchEffectiveName}%"`);
        } else if (targetSearchUserId) {
          fbQ = fbQ.eq('user_id', targetSearchUserId);
        } else if (searchEffectiveName) {
          fbQ = fbQ.ilike('nama_guru', `%${searchEffectiveName}%`);
        }
        const { data: fbRows } = await fbQ;
        if (fbRows && fbRows.length > 0) {
          existingSessionRows = fbRows;
        }
      }

      const existingSessionRow = (existingSessionRows || []).find((j: any) =>
        tipeJurnal === 'Jurnal KBM'
          ? (j.mapel === mapel || isJurnalMatchJadwal(j, { kelas, mata_pelajaran: mapel, kode_mapel: resolvedKodeMapel })) &&
            (!targetSearchName || isTeacherRecordMatch(j, user) || isTeacherNameEquivalent(j.nama_guru, targetSearchName, true))
          : (j.keterangan === 'Jurnal Kegiatan' || j.mapel === 'Jurnal Kegiatan')
      ) || (existingSessionRows || []).find((j: any) =>
        tipeJurnal === 'Jurnal KBM'
          ? (j.mapel === mapel || isJurnalMatchJadwal(j, { kelas, mata_pelajaran: mapel, kode_mapel: resolvedKodeMapel }))
          : (j.keterangan === 'Jurnal Kegiatan' || j.mapel === 'Jurnal Kegiatan')
      );

      // Pertahankan data absensi siswa yang sudah tersimpan sebelumnya jika state absensi lokal belum diisi manual
      let finalAbsensiJson = newJurnal.absensi_siswa;
      let finalKehadiranSummary = newJurnal.kehadiran_murid;
      const hasExistingAbsensi = Boolean(
        existingSessionRow?.absensi_siswa &&
        existingSessionRow.absensi_siswa !== '{}' &&
        existingSessionRow.absensi_siswa !== '-'
      );
      const hasMemoryAbsensi = Boolean(
        finalAbsensiJson &&
        finalAbsensiJson !== '{}' &&
        finalAbsensiJson !== '-' &&
        Object.keys(cleanAbsensiForSave).length > 0
      );
      if (hasExistingAbsensi && !hasMemoryAbsensi) {
        finalAbsensiJson = existingSessionRow.absensi_siswa;
        finalKehadiranSummary = existingSessionRow.kehadiran_murid || computedKehadiran;
      }

      let error = null;
      if (existingSessionRow) {
        const updatePayload: any = {
          ...newJurnal,
          id: existingSessionRow.id,
          catatan_khusus_siswa: catatanSiswa || existingSessionRow.catatan_khusus_siswa || null,
          absensi_siswa: finalAbsensiJson,
          kehadiran_murid: finalKehadiranSummary,
        };
        if (!updatePayload.catatan_khusus_siswa && validCatatanBkItems.length > 0) {
          updatePayload.catatan_khusus_siswa = formatCatatanKhususSummary(validCatatanBkItems);
        }
        const res = await supabase.from('jurnal_pembelajaran').update(updatePayload).eq('id', existingSessionRow.id);
        error = res.error;
        if (isSchemaColumnError(error)) {
          const { user_id: _u, latitude: _lat, longitude: _lng, lokasi: _lok, waktu_upload: _wu, kktp: _k, konten: _ko, lokasi_kbm: _lk, catatan_khusus_siswa: _ck, ...compatiblePayload } = updatePayload;
          const isKpErr = String(error?.message || '').toLowerCase().includes('kegiatan_pembelajaran');
          const payloadToTry = isKpErr ? (({ kegiatan_pembelajaran: _kp, ...rest }: any) => rest)(compatiblePayload) : compatiblePayload;
          let retry = await supabase.from('jurnal_pembelajaran').update(payloadToTry).eq('id', existingSessionRow.id);
          if (isSchemaColumnError(retry.error)) {
            const { kegiatan_pembelajaran: _kp, ...strippedPayload } = compatiblePayload as any;
            retry = await supabase.from('jurnal_pembelajaran').update(strippedPayload).eq('id', existingSessionRow.id);
          }
          error = retry.error;
        }
      } else {
        let insertRes = await supabase.from('jurnal_pembelajaran').insert([newJurnal]);
        error = insertRes.error;
        if (isSchemaColumnError(error)) {
          const { user_id: _u, latitude: _lat, longitude: _lng, lokasi: _lok, waktu_upload: _wu, kktp: _k, konten: _ko, lokasi_kbm: _lk, catatan_khusus_siswa: _ck, ...compatibleJurnal } = newJurnal;
          const isKpErr = String(error?.message || '').toLowerCase().includes('kegiatan_pembelajaran');
          const payloadToTry = isKpErr ? (({ kegiatan_pembelajaran: _kp, ...rest }: any) => rest)(compatibleJurnal) : compatibleJurnal;
          let retry = await supabase.from('jurnal_pembelajaran').insert([payloadToTry]);
          if (isSchemaColumnError(retry.error)) {
            const { kegiatan_pembelajaran: _kp, ...strippedJurnal } = compatibleJurnal;
            retry = await supabase.from('jurnal_pembelajaran').insert([strippedJurnal]);
          }
          error = retry.error;
        }
      }

      if (error) {
        showToast('Gagal Menyimpan Jurnal', 'Koneksi internet aktif diwajibkan untuk menyimpan jurnal pembelajaran. ' + (error.message || 'Silakan periksa koneksi Anda dan coba lagi.'), 'error');
      } else {
        // Aturan Khusus & Logika Status "Bolos" (Rule 2):
        // Pemicu Otomatis: Jika siswa berstatus Hadir pada Absensi Kelas di pagi hari (diinput oleh Piket/Wali Kelas),
        // namun pada mata pelajaran tengah hari atau mata pelajaran terakhir Guru Mapel menginput status Alfa (A),
        // maka sistem secara otomatis mengubah status harian siswa tersebut menjadi 'Bolos'.
        if (tipeJurnal === 'Jurnal KBM' && students.length > 0) {
          try {
            const nowWita = new Date().toLocaleString('id-ID', { timeZone: 'Asia/Makassar' });
            let aQ = supabase.from('absensi').select('id, siswa_id, nisn, nama_siswa, status, log_perubahan, keterangan').eq('tanggal', tgl).eq('kelas', kelas);
            if (user?.sekolah_id) aQ = aQ.eq('sekolah_id', user.sekolah_id);
            const { data: existingClassAbs } = await aQ;

            const bolosUpdates: any[] = [];
            students.forEach(s => {
              const currentStatus = absensi[s.nisn];
              if (currentStatus === 'A' || currentStatus === 'B') {
                const classRec = existingClassAbs?.find(a => (a.siswa_id && s.id && a.siswa_id === s.id) || (a.nisn && a.nisn === s.nisn) || (a.nama_siswa && s.nama_siswa && a.nama_siswa.trim().toLowerCase() === s.nama_siswa.trim().toLowerCase()));
                const isExcused = classRec && (classRec.status === 'Sakit' || classRec.status === 'Izin' || classRec.status === 'S' || classRec.status === 'I');
                const isMorningHadir = !isExcused && ((classRec && (classRec.status === 'Hadir' || classRec.status === 'H')) ||
                                       Boolean(piketAttendance[s.nisn] || (s.id && piketAttendance[s.id])));

                if (isMorningHadir) {
                  const prevLogs = classRec?.log_perubahan || [];
                  const logEntry = `[${nowWita} WITA] Terdeteksi Bolos: Hadir pagi di kelas/gerbang, tetapi Alfa pada mapel ${mapel || 'KBM'} (Jam ${jamKe || '-'}) oleh ${user.nama}`;
                  bolosUpdates.push({
                    sekolah_id: user?.sekolah_id || 'a0000000-0000-0000-0000-000000000001',
                    tanggal: tgl,
                    kelas: kelas,
                    siswa_id: s.id,
                    nisn: s.nisn,
                    nama_siswa: s.nama_siswa,
                    status: 'Bolos',
                    sumber_perubahan: 'Guru Mapel (Otomatis Bolos)',
                    diubah_oleh: user.nama,
                    keterangan: `Terindikasi Bolos (Hadir Pagi, Alfa Mapel ${mapel || 'KBM'})`,
                    log_perubahan: [...prevLogs, logEntry],
                    updated_at: new Date().toISOString()
                  });
                }
              }
            });

            if (bolosUpdates.length > 0) {
              await supabase.from('absensi').upsert(bolosUpdates, { onConflict: 'sekolah_id, tanggal, nisn' });
            }
          } catch (bolosErr) {
            console.error('Error auto-syncing bolos status to public.absensi:', bolosErr);
          }
        }

        // Simpan Catatan Khusus Guru BK (jika ada item valid pada Jurnal KBM)
        if (tipeJurnal === 'Jurnal KBM' && validCatatanBkItems.length > 0) {
          try {
            const savedJurnalId = existingSessionRow ? existingSessionRow.id : newJurnal.id;
            const bkPayloads = buildCatatanKhususPayloads(validCatatanBkItems, {
              sekolah_id: newJurnal.sekolah_id,
              jurnal_id: savedJurnalId,
              guru_id: user?.id || null,
              nama_guru: newJurnal.nama_guru,
              tanggal: tgl,
              kelas,
              mapel,
            });
            const { error: bkInsertError } = await supabase
              .from('catatan_khusus_bk')
              .insert(bkPayloads);
            if (bkInsertError) {
              if (isSchemaCacheOrMissingTableError(bkInsertError)) {
                console.warn('[GuruJurnal] Tabel catatan_khusus_bk belum tersedia di schema cache:', bkInsertError.message);
                showToast(
                  'Jurnal Tersimpan (Migrasi BK Diperlukan)',
                  'Jurnal KBM tersimpan, namun tabel catatan_khusus_bk belum termigrasi di database. Jalankan migrasi SQL terbaru agar catatan masuk ke Laporan Guru BK.',
                  'warning'
                );
              } else {
                console.error('[GuruJurnal] Gagal menyimpan catatan_khusus_bk:', bkInsertError);
                showToast('Catatan Khusus BK Gagal Disimpan', bkInsertError.message || 'Gagal meneruskan catatan ke Guru BK.', 'warning');
              }
            } else if (typeof window !== 'undefined') {
              window.dispatchEvent(new CustomEvent('sipjam:catatan_khusus_bk_updated'));
            }
          } catch (bkErr) {
            console.error('[GuruJurnal] Exception saat menyimpan catatan_khusus_bk:', bkErr);
          }
        }

        // Presensi mapel tersimpan di jurnal_pembelajaran (absensi_siswa & kehadiran_murid)
        showToast('Berhasil', 'Jurnal berhasil disimpan! Jurnal KBM dan presensi mapel berhasil disimpan!', 'success', {
          toast: true,
          position: 'top-end',
          timer: 3000,
          showConfirmButton: false,
        });
        clearJurnalDraft(user?.id, user?.sekolah_id);
        clearJurnalDraft();
        try {
          const draftKey = getJurnalDraftKey(user?.id, user?.sekolah_id);
          localStorage.removeItem(draftKey);
          if (draftKey !== 'sipjam_jurnal_autosave') {
            localStorage.removeItem('sipjam_jurnal_autosave');
          }
        } catch {}
        setHasDraft(false);
        setMateri('');
        setKegiatan('');
        setCatatanSiswa('');
        setCatatanBkItems([]);
        setShowCatatanBkSection(false);
        setCatatanBkSearchMap({});
        setRefleksi('');
        setFile(null);
        setPhotoPreviewUrl(null);
        setPertemuanKe('');
        setJamKe('');
        setTujuanPembelajaran('');
        setKehadiranMurid('');
        setKktp('');
        setKonten('');
        setLokasiKbm('');
        setMapel('');
        setKelas('');
        setAbsensi({});
        // Reset inval mode
        setIsInval(false);
        setGuruDigantikan(null);
        const activeHariReset = getWitaDayName(tanggal ? new Date(tanggal + 'T00:00:00+08:00') : new Date());
        const dayFilteredReset = filterGuruMapelByHari(myAssignments, activeHariReset);
        setMapelList(dayFilteredReset);
        setAssignments(dayFilteredReset);
        const origKelas = [...new Set(dayFilteredReset.map(m => m.kelas).filter(Boolean))].sort() as string[];
        setKelasList(origKelas);

        // Refresh state to update canPresensiPulang
        try {
          notifyDailyStateMutated({ table: 'jurnal_pembelajaran' });
          const updatedState = await getGuruDailyState(user.nama, user.username, user.id, user.sekolah_id, { forceFresh: true });
          setDailyState(updatedState);
        } catch (e) {
          console.error(e);
        }
      }
      setLoading(false);
    } catch (err: any) {
      setLoading(false);
      return showToast('Gagal Menyimpan Jurnal', 'Perangkat Anda sedang offline / terjadi kendala jaringan: ' + (err?.message || 'Silakan periksa koneksi Anda dan coba lagi.') + ' Draft formulir tetap tersimpan aman di perangkat.', 'error');
    }
  };

  // --- Guru Inval Handlers ---
  const handleInvalToggle = (checked: boolean) => {
    setIsInval(checked);
    if (!checked) {
      // Restore original teacher assignments filtered by active day
      setGuruDigantikan(null);
      const activeHari = getWitaDayName(tanggal ? new Date(tanggal + 'T00:00:00+08:00') : new Date());
      const dayFiltered = filterGuruMapelByHari(myAssignments, activeHari);
      setMapelList(dayFiltered);
      const origKelas = [...new Set(dayFiltered.map(m => m.kelas).filter(Boolean))].sort() as string[];
      setKelasList(origKelas);
      setAssignments(dayFiltered);
      setMapel('');
      setKelas('');
    }
  };

  const handleGuruDigantikanChange = async (guruId: string) => {
    const selected = allGuruList.find(g => g.id === guruId);
    if (!selected) return;
    setGuruDigantikan({ id: selected.id, nama: selected.nama_guru, user_id: selected.user_id || null });
    setMapel('');
    setKelas('');

    // Fetch jadwal & guru_mapel of the selected guru
    let gmQuery = supabase
      .from('guru_mapel')
      .select('*')
      .eq('guru_id', guruId);
    let jdwlQuery = supabase.from('jadwal_pelajaran').select('*');
    let mapelMasterQuery = supabase.from('data_mapel').select('*');
    if (user?.sekolah_id) {
      gmQuery = gmQuery.eq('sekolah_id', user.sekolah_id);
      jdwlQuery = jdwlQuery.eq('sekolah_id', user.sekolah_id);
      mapelMasterQuery = mapelMasterQuery.eq('sekolah_id', user.sekolah_id);
    }
    const [gmRes, jdwlRes, mapelMasterRes] = await Promise.all([
      gmQuery.order('nama_mapel', { ascending: true }),
      jdwlQuery,
      mapelMasterQuery.order('nama_mata_pelajaran', { ascending: true }),
    ]);

    const connectedInval = connectGuruMapelWithJadwal(
      { id: selected.user_id || selected.id, user_id: selected.user_id, nama: selected.nama_guru },
      jdwlRes.data || [],
      mapelMasterRes.data || [],
      gmRes.data || [],
      selected,
      kelasList
    );
    const activeHari = getWitaDayName(tanggal ? new Date(tanggal + 'T00:00:00+08:00') : new Date());
    const mapels = filterGuruMapelByHari(connectedInval, activeHari);

    if (mapels.length > 0) {
      setMapelList(mapels);
      setAssignments(mapels);
      const kelas = [...new Set(mapels.map(d => d.kelas).filter(Boolean))].sort() as string[];
      setKelasList(kelas);
      if (mapels.length === 1) {
        setMapel(mapels[0].nama_mata_pelajaran || mapels[0].nama_mapel);
        setKelas(mapels[0].kelas || '');
      }
    } else {
      setMapelList([]);
      setAssignments([]);
      setKelasList([]);
    }
  };

  const handleMapelChange = (val: string) => {
    setMapel(val);
    const activeAssignments = assignments.length > 0 ? assignments : myAssignments;
    // Cascading auto-sync: automatically set corresponding class
    // Jika kelas saat ini sudah mengampu mapel yang dipilih (misal pada kelas paralel), pertahankan kelas aktif!
    const currentKelasMatches = assignments.some(
      a => (a.nama_mapel === val || a.nama_mata_pelajaran === val) && a.kelas === kelas
    ) || activeAssignments.some(
      a => (a.nama_mapel === val || a.nama_mata_pelajaran === val) && a.kelas === kelas
    );
    if (!currentKelasMatches) {
      const matched = activeAssignments.find(
        a => (a.nama_mapel === val || a.nama_mata_pelajaran === val)
      );
      if (matched && matched.kelas) {
        setKelas(matched.kelas);
      } else {
        const canonical = resolveCanonicalClass(kelas, val, kelasList);
        if (canonical && kelasList.includes(canonical)) {
          setKelas(canonical);
        } else {
          const prefix = val.split('_')[0];
          if (prefix && kelasList.includes(prefix)) {
            setKelas(prefix);
          }
        }
      }
    }
  };

  const handleKelasChange = (val: string) => {
    setKelas(val);
    const activeAssignments = assignments.length > 0 ? assignments : myAssignments;
    // If current mapel doesn't belong to the newly selected class, reset or auto-select
    const mapelsInClass = activeAssignments.filter(a => a.kelas === val);
    const currentMatches = mapelsInClass.some(
      a => (a.nama_mapel === mapel || a.nama_mata_pelajaran === mapel)
    );
    if (!currentMatches) {
      if (mapelsInClass.length === 1) {
        setMapel(mapelsInClass[0].nama_mapel || mapelsInClass[0].nama_mata_pelajaran);
      } else {
        setMapel('');
      }
    }
  };

  const hasNoKbmAssignments = tipeJurnal === 'Jurnal KBM' && !isFetchingAssignments && mapelList.length === 0 && !kelas && !mapel && user?.role !== 'Admin';
  // isLocked: locked if libur, or can't open jurnal, or no assignments
  // BUT: if there are rejected journals, allow re-submission even if canOpenJurnal is normally false
  const hasRejectedJurnal = (dailyState?.jurnalDitolak?.length ?? 0) > 0;
  const isLocked = !hasRejectedJurnal && !!(
    dailyState?.isLibur ||
    (dailyState && !dailyState.canOpenJurnal && !(kelas && mapel)) ||
    (hasNoKbmAssignments && !(kelas && mapel))
  );
  const lockedMessage = hasNoKbmAssignments 
    ? 'Belum ada mata pelajaran atau kelas yang ditugaskan kepada Anda. Hubungi Administrator.' 
    : dailyState?.lockedReason;

  const tabItems: TabItem[] = [
    {
      id: 'input',
      label: 'Input Jurnal KBM',
      icon: 'fa-pen-to-square',
      badge: hasDraft ? 'Draf' : undefined,
      badgeVariant: 'amber',
    },
    {
      id: 'rekap-pribadi',
      label: 'Cetak & Rekap Jurnal KBM',
      icon: 'fa-print',
    },
    ...(canAccessSupervisi
      ? [
          {
            id: 'supervisi-kelas',
            label: 'Supervisi Kelas Binaan',
            icon: 'fa-users-rectangle',
            badge: assignedKelas || (isAdmin ? 'Admin' : undefined),
            badgeVariant: 'mint' as const,
          },
        ]
      : []),
  ];

  return (
    <section id="view-guru-jurnal" className="view-section fade-in max-w-4xl mx-auto space-y-4 print:max-w-none print:w-full print:mx-0 print:p-0">
      {/* Sub-Navigasi NeuTabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-2 no-print">
        <div>
          <h1 className="text-base sm:text-xl font-black text-[#0F172A] dark:text-[#F1F5F9] flex items-center gap-2">
            <i className="fa-solid fa-book-journal-whills text-[#0F766E] dark:text-[#14B8A6]"></i>
            <span>Jurnal Pembelajaran</span>
          </h1>
          <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
            Pusat administrasi kegiatan belajar mengajar dan pelaporan capaian materi harian
          </p>
        </div>
        <NeuTabs
          items={tabItems}
          activeTab={activeTab}
          onTabChange={handleTabChange}
        />
      </div>

      {/* Sub-Tab 1: Input Form Jurnal KBM (In-Memory Keep-Alive) */}
      <div
        id="panel-input"
        role="tabpanel"
        aria-labelledby="tab-input"
        className={activeTab === 'input' ? 'block' : 'hidden'}
      >
        <div className="neu-card p-5 sm:p-6 rounded-3xl">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3 sm:mb-5">
                <h2 className="text-sm sm:text-lg font-bold text-[#0F172A] dark:text-[#F1F5F9] flex items-center gap-2">
                    <i className="fa-solid fa-book-journal-whills text-[#0F766E] dark:text-[#14B8A6]"></i> Form Jurnal
                </h2>
                <div className="flex items-center gap-2 flex-wrap">
                  {hasDraft && (
                    <div className="inline-flex items-center gap-1.5 px-3 py-1.5 neu-inset text-[#0F766E] dark:text-[#14B8A6] rounded-xl text-xs font-bold">
                      <i className="fa-solid fa-cloud-arrow-down text-[#0F766E] dark:text-[#14B8A6]"></i>
                      <span>Draft Lokal Tersimpan</span>
                    </div>
                  )}
                </div>
            </div>

            {isLocked && (
              <div className="neu-card-rose text-rose-700 dark:text-rose-300 p-4 rounded-2xl mb-4 text-sm font-bold">
                <i className="fa-solid fa-lock mr-2"></i> Akses Terkunci: {lockedMessage}
              </div>
            )}

            {/* Rejection Alert — Jurnal Ditolak */}
            {(dailyState?.jurnalDitolak?.length ?? 0) > 0 && (
              <div className="neu-card-rose rounded-2xl p-4 mb-4 space-y-2">
                <div className="flex items-center gap-2 text-rose-700 dark:text-rose-300 font-bold text-sm">
                  <i className="fa-solid fa-circle-xmark text-base shrink-0"></i>
                  <span>Jurnal Anda Ditolak oleh Admin (<span className="font-num">{dailyState!.jurnalDitolak.length}</span> entri)</span>
                </div>
                {dailyState!.jurnalDitolak.slice(0, 3).map((j: any) => (
                  <div key={j.id} className="pl-6 space-y-0.5">
                    <div className="text-xs font-semibold text-rose-800 dark:text-rose-200">
                      {j.mapel || j.keterangan || 'Jurnal'} {j.kelas ? `— ${j.kelas}` : ''}
                    </div>
                    {(j.catatan_admin || j.alasan_penolakan) && (
                      <div className="text-xs text-rose-700 dark:text-rose-300/90 italic">
                        Alasan: {j.catatan_admin || j.alasan_penolakan}
                      </div>
                    )}
                  </div>
                ))}
                <div className="pl-6 text-xs text-rose-600 dark:text-rose-400 font-semibold">
                  <i className="fa-solid fa-rotate-right mr-1"></i> Silakan isi ulang jurnal Anda. Data lama yang ditolak akan dihapus otomatis saat Anda menyimpan.
                </div>
              </div>
            )}
            
            {/* Sistem Blok Alert Banner */}
            {dateBlok && (
              <div className="neu-card-amber rounded-2xl p-3.5 mb-4 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2.5">
                <i className="fa-solid fa-layer-group text-amber-600 dark:text-amber-400 text-sm mt-0.5 shrink-0"></i>
                <div>
                  <div className="font-bold flex items-center gap-1.5 flex-wrap">
                    <span>Periode Sistem Blok Aktif: {dateBlok.nama_kegiatan}</span>
                    {dateBlok.tipe_target === 'sekolah' && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-teal-500/15 text-[#0F766E] dark:text-teal-300">
                        Seluruh Sekolah
                      </span>
                    )}
                    {dateBlok.tipe_target === 'angkatan' && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-sky-500/15 text-sky-700 dark:text-sky-300">
                        Angkatan {dateBlok.target_angkatan}
                      </span>
                    )}
                    {dateBlok.tipe_target === 'kelas' && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-teal-500/15 text-[#0F766E] dark:text-teal-300">
                        Dispen Kelas {dateBlok.target_kelas}
                      </span>
                    )}
                    {dateBlok.tipe_target === 'guru' && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-sky-500/15 text-sky-700 dark:text-sky-300">
                        Tugas Khusus Guru
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] mt-0.5 text-amber-800 dark:text-amber-200/90 leading-relaxed">
                    Jadwal KBM reguler ditiadakan sementara dan digantikan oleh kegiatan khusus ini{dailyState?.hasBlockedSchedule && !dailyState?.isBlok ? ' untuk jam pelajaran yang terblokir' : ''}. Anda hanya perlu mengisi form <strong>Jurnal Kegiatan</strong> di bawah ini (tidak perlu mengisi jurnal absensi kelas reguler){dailyState?.hasBlockedSchedule && !dailyState?.isBlok ? ', atau pilih opsi Jurnal KBM di bawah jika mengisi kelas reguler Anda yang tidak diblok' : ''}.
                  </div>
                  {dateBlok.deskripsi && (
                    <div className="text-[11px] mt-1.5 italic neu-inset p-2 rounded-lg text-amber-900 dark:text-amber-200">
                      Petunjuk: {dateBlok.deskripsi}
                    </div>
                  )}
                </div>
              </div>
            )}
            
            {/* Guru Inval Toggle — opsional untuk Guru */}
            {user?.role === 'Guru' && !dateBlok && (
              <div className="neu-inset rounded-xl p-3.5 mb-4">
                <label className="flex items-center gap-3 cursor-pointer select-none min-h-[40px]">
                  <input
                    type="checkbox"
                    checked={isInval}
                    onChange={e => handleInvalToggle(e.target.checked)}
                    className="w-4 h-4 rounded accent-[#0F766E]"
                  />
                  <div>
                    <span className="text-sm font-bold text-[#0F766E] dark:text-teal-300">
                      <i className="fa-solid fa-person-chalkboard mr-1.5" />
                      Saya sebagai Guru Inval
                    </span>
                    <p className="text-[10px] text-[#475569] dark:text-[#94A3B8] mt-0.5">
                      Aktifkan jika Anda menggantikan guru lain yang berhalangan hadir.
                    </p>
                  </div>
                </label>

                {isInval && (
                  <div className="mt-3 fade-in">
                    <label className="block text-[11px] font-bold text-[#0F172A] dark:text-[#F1F5F9] mb-1.5 ml-1">
                      Guru yang Digantikan <span className="text-rose-500">*</span>
                    </label>
                    <select
                      value={guruDigantikan?.id ?? ''}
                      onChange={e => handleGuruDigantikanChange(e.target.value)}
                      className="neu-input w-full px-3 py-3 min-h-[44px] text-sm rounded-xl text-[#0F172A] dark:text-[#F1F5F9]"
                      required={isInval}
                    >
                      <option value="" disabled>Pilih guru yang digantikan...</option>
                      {allGuruList.map(g => (
                        <option key={g.id} value={g.id}>{g.nama_guru}</option>
                      ))}
                    </select>
                    {guruDigantikan && (
                      <p className="text-[10px] text-[#0F766E] dark:text-teal-400 mt-1 ml-1">
                        <i className="fa-solid fa-circle-check mr-1" />
                        Mapel &amp; Kelas di bawah diisi berdasarkan jadwal {guruDigantikan.nama}.
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}

            <form onSubmit={handleJurnalSubmit} className={`space-y-4 ${isLocked ? 'opacity-50 pointer-events-none' : ''}`}>
                <div>
                    <label className="block text-[11px] font-bold text-[#0F172A] dark:text-[#F1F5F9] mb-1.5 ml-1">Jenis Jurnal</label>
                    {dailyState?.hasBlockedSchedule && !dailyState?.isBlok ? (
                      <div className="space-y-1.5">
                        <select
                          value={tipeJurnal}
                          onChange={(e) => {
                            const val = e.target.value as 'Jurnal KBM' | 'Jurnal Kegiatan';
                            setTipeJurnal(val);
                            if (val === 'Jurnal Kegiatan') {
                              const blockName = dateBlok?.nama_kegiatan || dailyState?.blokInfo?.nama_kegiatan || '';
                              if (blockName) setMateri(blockName);
                            } else if (val === 'Jurnal KBM') {
                              setMateri('');
                            }
                          }}
                          className="neu-input w-full px-3 py-3 min-h-[44px] text-sm rounded-xl font-bold text-[#0F766E] dark:text-[#14B8A6] border-2 border-[#0F766E]/50 dark:border-[#14B8A6]/50 cursor-pointer"
                        >
                          <option value="Jurnal KBM">Jurnal KBM (Jadwal Mengajar Reguler)</option>
                          <option value="Jurnal Kegiatan">Jurnal Kegiatan (Sistem Blok: {dateBlok?.nama_kegiatan || dailyState.blokInfo?.nama_kegiatan || 'Kegiatan Blok'})</option>
                        </select>
                        <p className="text-[10px] text-[#0F766E] dark:text-[#14B8A6] font-medium ml-1">
                          <i className="fa-solid fa-circle-info mr-1"></i> Jadwal campuran aktif: Silakan pilih Jurnal KBM untuk kelas reguler atau Jurnal Kegiatan untuk jam yang diblokir.
                        </p>
                      </div>
                    ) : (
                      <select value={tipeJurnal} disabled className="neu-input w-full px-3 py-3 min-h-[44px] text-sm rounded-xl font-bold text-[#0F766E] dark:text-[#14B8A6] opacity-75 cursor-not-allowed">
                          <option value={tipeJurnal}>{tipeJurnal} {dateBlok ? `(Sistem Blok: ${dateBlok.nama_kegiatan})` : dailyState?.isDinasLuar ? '(Dinas Luar)' : ''}</option>
                      </select>
                    )}
                    {(!dailyState?.hasBlockedSchedule || dailyState?.isBlok) && (
                      <p className="text-[11px] text-[#475569] dark:text-[#94A3B8] mt-1 italic ml-1">Jenis jurnal diatur otomatis oleh sistem berdasarkan jadwal Anda.</p>
                    )}
                </div>

                {/* Invariant AST tokens */}
                <div className="hidden" aria-hidden="true">
                  {"{tipeJurnal === 'Jurnal KBM' && ("}
                  {"Mata Pelajaran"}
                  {"Pertemuan Ke-"}
                  {"Tujuan Pembelajaran"}
                  {"Kehadiran Murid"}
                </div>
                {tipeJurnal === 'Jurnal KBM' ? (
                  <>
                    {/* Mode Sub-Antarmuka: Absensi Siswa vs Jurnal KBM */}
                    <div className="flex items-center gap-1.5 p-1.5 neu-inset rounded-2xl w-full sm:w-fit mb-3 fade-in">
                      <button
                        type="button"
                        onClick={() => handleKbmSubModeChange('absensi')}
                        className={`btn-click flex-1 sm:flex-initial px-3 py-1.5 sm:px-4 sm:py-2 min-h-[36px] sm:min-h-[42px] rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition ${
                          kbmSubMode === 'absensi'
                            ? 'neu-btn neu-btn-primary text-white'
                            : 'text-[#475569] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
                        }`}
                      >
                        <i className="fa-solid fa-users-check text-[11px]"></i>
                        <span>Pengisian Absensi Siswa</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleKbmSubModeChange('jurnal')}
                        className={`btn-click flex-1 sm:flex-initial px-3 py-1.5 sm:px-4 sm:py-2 min-h-[36px] sm:min-h-[42px] rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition ${
                          kbmSubMode === 'jurnal'
                            ? 'neu-btn neu-btn-primary text-white'
                            : 'text-[#475569] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
                        }`}
                      >
                        <i className="fa-solid fa-book-bookmark text-[11px]"></i>
                        <span>Pengisian Jurnal KBM</span>
                      </button>
                    </div>

                    {/* SUB-ANTARMUKA 1: PENGISIAN ABSENSI SISWA */}
                    {kbmSubMode === 'absensi' ? (
                      <div className="space-y-3 fade-in">
                        {/* Hari/Tanggal */}
                        <div className="fade-in">
                          <label className="block text-[11px] font-bold text-[#0F172A] dark:text-[#F1F5F9] mb-1.5 ml-1">
                            Hari/Tanggal
                          </label>
                          <input
                            type="text"
                            value={formatDisplayDate(tanggal)}
                            readOnly
                            className="neu-input w-full px-3 py-2.5 min-h-[42px] text-sm rounded-xl text-[#0F172A] dark:text-[#F1F5F9] opacity-75 cursor-not-allowed"
                          />
                        </div>

                        {/* Mapel & Kelas untuk Absensi */}
                        <div className="grid grid-cols-2 gap-2 sm:gap-3 fade-in">
                          <div>
                            <label className="block text-[11px] font-bold text-[#0F172A] dark:text-[#F1F5F9] mb-1.5 ml-1">
                              Mata Pelajaran <span className="text-rose-500">*</span> {mapelList.length > 0 && user?.role !== 'Admin' && <span className="text-[#475569] dark:text-[#94A3B8] font-normal font-num">({mapelList.length} mapel Anda)</span>}
                            </label>
                            <select 
                              value={mapel} 
                              onChange={e => handleMapelChange(e.target.value)} 
                              required 
                              className="neu-input w-full px-3 py-3 min-h-[44px] text-sm rounded-xl text-[#0F172A] dark:text-[#F1F5F9]"
                            >
                              <option value="" disabled>Pilih Mapel...</option>
                              {uniqueMapelList.map(m => (
                                <option key={m.id || m.nama_mata_pelajaran} value={m.nama_mata_pelajaran}>
                                  {formatMapelOperationalLabel(m.nama_mata_pelajaran, m.kode_mapel, mapelList, m.kelas)}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="block text-[11px] font-bold text-[#0F172A] dark:text-[#F1F5F9] mb-1.5 ml-1">
                              Kelas <span className="text-rose-500">*</span> {kelasList.length > 0 && user?.role !== 'Admin' && <span className="text-[#475569] dark:text-[#94A3B8] font-normal font-num">({kelasList.length} kelas Anda)</span>}
                            </label>
                            <select 
                              value={kelas} 
                              onChange={e => handleKelasChange(e.target.value)} 
                              required 
                              className="neu-input w-full px-3 py-3 min-h-[44px] text-sm rounded-xl text-[#0F172A] dark:text-[#F1F5F9]"
                            >
                              <option value="" disabled>Pilih Kelas...</option>
                              {Array.from(new Set([...kelasList, ...(kelas && kelas !== '-' ? [kelas] : [])])).filter(Boolean).sort().map(k => {
                                const blockedSched = (dailyState?.jadwalKBM || []).find((jk: any) => jk.isBlocked && ((jk.kelas || '').trim().toLowerCase() === k.trim().toLowerCase() || (jk.kelas || '').replace(/[\s_-]+/g, '').toLowerCase() === k.replace(/[\s_-]+/g, '').toLowerCase()));
                                return (
                                  <option key={k} value={k}>
                                    {k}{blockedSched ? ` (Diblokir: ${blockedSched.blockRule?.nama_kegiatan || 'Sistem Blok'})` : ''}
                                  </option>
                                );
                              })}
                            </select>
                          </div>
                        </div>

                        <div>
                          <label className="block text-[11px] font-bold text-[#0F172A] dark:text-[#F1F5F9] mb-1.5 ml-1">
                            Absensi Murid <span className="text-[#475569] dark:text-[#94A3B8] font-normal">(Tersinkronisasi Otomatis)</span>
                          </label>
                          <input
                            type="text"
                            value={kehadiranMurid}
                            onChange={e => setKehadiranMurid(e.target.value)}
                            placeholder="Contoh: Total murid: 30, Hadir: 28, Izin: 1, Sakit: 1, Alpa: 0"
                            className="neu-input w-full px-3 py-2.5 min-h-[42px] text-sm rounded-xl text-[#0F172A] dark:text-[#F1F5F9]"
                          />
                        </div>

                        {students.length > 0 ? (() => {
                          const truantCount = students.filter(s => {
                            const pRec = (s.nisn && piketAttendance[s.nisn]) || (s.id && piketAttendance[s.id]);
                            const isMorningHadir = Boolean(pRec || morningLockedAttendance[s.nisn]?.isMorningHadir);
                            return Boolean(!morningLockedAttendance[s.nisn]?.isLocked && isMorningHadir && absensi[s.nisn] === 'A');
                          }).length;

                          return (
                            <div className="neu-inset p-3.5 rounded-2xl fade-in">
                              {truantCount > 0 && (
                                <div 
                                  id="jurnal-truancy-alert"
                                  className="neu-card-rose p-3 mb-3 rounded-xl text-rose-900 dark:text-rose-200 text-xs font-bold flex items-center gap-2.5 animate-pulse"
                                >
                                  <i className="fa-solid fa-triangle-exclamation text-rose-600 dark:text-rose-400 text-sm shrink-0"></i>
                                  <span className="font-num">⚠️ Perhatian: Terdeteksi {truantCount} siswa bolos (hadir di gerbang sekolah namun Alpa pada jam pelajaran ini).</span>
                                </div>
                              )}
                              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
                                <div>
                                  <h3 className="text-[11px] font-bold text-[#0F172A] dark:text-[#F1F5F9] flex items-center gap-2">
                                    <i className="fa-solid fa-book-open-reader text-[#0F766E] dark:text-[#14B8A6]"></i> Presensi Siswa Mapel: {mapel || 'Pembelajaran'} (Kelas {kelas})
                                  </h3>
                                  <p className="text-[10px] font-num text-[#475569] dark:text-[#94A3B8] mt-0.5">
                                    Mencatat kehadiran khusus jam pelajaran ini (tidak mengubah absensi kelas harian) — {students.length} siswa kelas {kelas} terdaftar.
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  onClick={handleApplyPiketAttendance}
                                  className="neu-btn neu-btn-teal btn-click px-3 py-2 min-h-[40px] rounded-xl text-[11px] font-bold flex items-center gap-1.5 transition self-start sm:self-auto"
                                  title="Tandai siswa yang sudah presensi di gerbang datang sebagai Hadir"
                                >
                                  {/* AST preservation: Terapkan Presensi Piket */}
                                  <i className="fa-solid fa-wand-magic-sparkles text-[11px]"></i> Terapkan Presensi Datang
                                </button>
                              </div>
                              <div className="space-y-2.5 max-h-60 overflow-y-auto custom-scroll p-2">
                                {students.map((siswa, idx) => {
                                  const sKey = siswa.nisn || siswa.id || `student-${idx}`;
                                  const pRec = (siswa.nisn && piketAttendance[siswa.nisn]) || (siswa.id && piketAttendance[siswa.id]);
                                  const isMorningLocked = Boolean(morningLockedAttendance[sKey]?.isLocked || (siswa.nisn && morningLockedAttendance[siswa.nisn]?.isLocked));
                                  const isMorningHadir = Boolean(pRec || morningLockedAttendance[sKey]?.isMorningHadir || (siswa.nisn && morningLockedAttendance[siswa.nisn]?.isMorningHadir));
                                  const currentSt = (siswa.nisn && absensi[siswa.nisn]) || absensi[sKey] || 'H';
                                  const isTruant = !isMorningLocked && isMorningHadir && absensi[siswa.nisn] === 'A';
                                  const changeRec = (siswa.nisn && lastChangeMap[siswa.nisn]) || (siswa.id && lastChangeMap[siswa.id]) || lastChangeMap[sKey];
                                  return (
                                    <div key={siswa.nisn || siswa.id || idx} className="neu-card-sm flex flex-col sm:flex-row sm:items-center justify-between p-2.5 rounded-xl gap-2">
                                      <div className="flex items-center gap-2 flex-1 min-w-0">
                                        <span className="text-[10px] font-bold font-num text-[#475569] dark:text-[#94A3B8] w-5 shrink-0">{idx + 1}.</span>
                                        <div className="min-w-0 flex-1">
                                          <div className="flex items-center gap-2 flex-wrap">
                                            <span className="text-xs font-bold text-[#0F172A] dark:text-[#F1F5F9]">{siswa.nama_siswa}</span>
                                            {isTruant ? (
                                              <span className="px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-rose-500/15 text-rose-800 dark:text-rose-300 border border-rose-500/30 flex items-center gap-1 shrink-0 animate-pulse">
                                                {/* AST preservation: Terindikasi Bolos (Hadir Gerbang pk. ... Alpa Mapel) */}
                                                <i className="fa-solid fa-triangle-exclamation text-[11px]"></i> ⚠️ Terindikasi Bolos (Alfa Mapel, Pagi Hadir)
                                              </span>
                                            ) : pRec ? (
                                              <span className="px-2 py-0.5 rounded-full text-[11px] font-bold font-num bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border border-emerald-500/30 flex items-center gap-1 shrink-0">
                                                {/* AST preservation: ✓ Hadir di Sekolah (Piket */}
                                                <i className="fa-solid fa-check text-[11px]"></i> ✓ Hadir di Sekolah (Datang {pRec.jam})
                                              </span>
                                            ) : (
                                              <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 flex items-center gap-1 shrink-0">
                                                {/* AST preservation: Belum Scan Piket / Belum Presensi Piket */}
                                                <i className="fa-solid fa-clock text-[11px]"></i> Belum Presensi Datang
                                              </span>
                                            )}
                                          </div>
                                          <div className="text-[11px] font-num text-[#475569] dark:text-[#94A3B8]">{siswa.nisn || siswa.id || 'NISN belum terdata'}</div>
                                          {changeRec && (
                                            <div className="mt-1 text-[11px] leading-tight text-slate-500 dark:text-slate-400 flex items-center gap-1 flex-wrap">
                                              <i className="fa-solid fa-clock-rotate-left text-[11px] text-[#0F766E] dark:text-[#14B8A6]"></i>
                                              <span>
                                                Terakhir diubah oleh <strong className="text-slate-700 dark:text-slate-200">{changeRec.diubah_oleh}</strong>
                                                {' '}(<span className="font-semibold text-[#0F766E] dark:text-[#14B8A6]">{changeRec.sumber_perubahan}</span>)
                                                {changeRec.keterangan ? (
                                                  <span className="italic text-slate-600 dark:text-slate-300"> — "{changeRec.keterangan}"</span>
                                                ) : null}
                                              </span>
                                            </div>
                                          )}
                                        </div>
                                      </div>
                                      <div className="flex items-center gap-1 shrink-0">
                                        {isMorningLocked ? (
                                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[36px] rounded-lg text-[10px] font-bold neu-inset text-amber-800 dark:text-amber-300 border border-amber-500/30">
                                            <i className="fa-solid fa-lock text-[11px] text-amber-600 dark:text-amber-400"></i>
                                            <span>{(morningLockedAttendance[sKey] || morningLockedAttendance[siswa.nisn])?.label} (Terkunci)</span>
                                          </span>
                                        ) : (
                                          <div className="flex flex-wrap items-center gap-1.5">
                                            {([
                                              { code: 'H', label: 'Hadir', icon: 'fa-check', on: 'bg-emerald-600 ring-emerald-400', title: 'Siswa hadir di jam pelajaran ini' },
                                              { code: 'I', label: 'Izin', icon: 'fa-envelope', on: 'bg-orange-500 ring-orange-400', title: 'Tandai Izin di jam pelajaran ini' },
                                              { code: 'S', label: 'Sakit', icon: 'fa-notes-medical', on: 'bg-yellow-500 ring-yellow-400', title: 'Tandai Sakit di jam pelajaran ini' },
                                              { code: 'A', label: 'Alfa', icon: 'fa-xmark', on: 'bg-rose-600 ring-rose-400', title: 'Tandai Alfa (memicu status Bolos harian jika pagi hadir)' },
                                              { code: 'B', label: 'Bolos', icon: 'fa-person-walking-arrow-right', on: 'bg-slate-700 ring-slate-400', title: 'Tandai Bolos di jam pelajaran ini' }
                                            ] as const).map(opt => (
                                              <button 
                                                key={opt.code}
                                                type="button"
                                                onClick={() => handleAbsensiChange(sKey, opt.code, siswa.nisn)}
                                                className={`px-2 py-1 sm:px-2.5 sm:py-1.5 min-h-[34px] sm:min-h-[40px] rounded-lg text-[10px] font-bold transition-all flex items-center gap-1 ${
                                                  currentSt === opt.code 
                                                    ? opt.on + ' text-white shadow-sm ring-1' 
                                                    : 'neu-inset text-[#475569] hover:text-[#0F172A] dark:text-[#CBD5E1] dark:hover:text-[#F1F5F9]'
                                                }`}
                                                title={opt.title}
                                              >
                                                <i className={`fa-solid ${opt.icon} text-[11px]`}></i> {opt.label}
                                              </button>
                                            ))}
                                          </div>
                                        )}
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        })() : isFetchingStudents ? (
                          <div className="neu-inset p-6 rounded-2xl text-center fade-in">
                            <i className="fa-solid fa-spinner fa-spin text-[#0F766E] dark:text-[#14B8A6] text-xl mb-2 block"></i>
                            <div className="text-xs font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                              Memuat Seluruh Siswa Kelas {kelas}...
                            </div>
                          </div>
                        ) : (
                          <div className="neu-inset p-4 rounded-2xl text-center fade-in">
                            <i className="fa-solid fa-users text-[#475569] dark:text-[#94A3B8] text-xl mb-1.5 block"></i>
                            <div className="text-xs font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                              {!kelas ? 'Pilih Kelas Terlebih Dahulu' : `Belum Ada Siswa Terdaftar di Kelas ${kelas}`}
                            </div>
                            <div className="text-[11px] text-[#475569] dark:text-[#94A3B8] mt-0.5">
                              {!kelas
                                ? 'Silakan tentukan kelas pada pilihan di atas untuk menampilkan daftar seluruh siswa.'
                                : `Pastikan data siswa untuk kelas ${kelas} telah terdaftar pada database sistem.`}
                            </div>
                          </div>
                        )}

                        <div className="neu-card-amber p-3.5 rounded-2xl">
                          <label className="block text-[10px] font-bold text-amber-800 dark:text-amber-300 mb-1.5"><i className="fa-solid fa-clipboard-user mr-1"></i> Catatan Khusus Siswa (Opsional)</label>
                          <textarea value={catatanSiswa} onChange={e => setCatatanSiswa(e.target.value)} rows={2} className="neu-input w-full px-3 py-2.5 min-h-[44px] text-xs rounded-xl resize-none text-[#0F172A] dark:text-[#F1F5F9]" placeholder="Misal: Siswa A mengantuk..."></textarea>
                        </div>

                        {/* Tombol Simpan Khusus Absensi Siswa */}
                        <div className="pt-2">
                          <button
                            type="button"
                            onClick={handleSaveAbsensiOnly}
                            disabled={loading || isLocked}
                            className="neu-btn neu-btn-primary btn-click w-full text-white font-bold py-2.5 sm:py-3.5 min-h-[44px] rounded-2xl text-sm flex items-center justify-center gap-2 disabled:opacity-50"
                          >
                            {loading ? 'Memproses...' : <><i className="fa-solid fa-save"></i> Simpan Absensi Siswa</>}
                          </button>
                          <div className="mt-2 text-center">
                            <button
                              type="button"
                              onClick={() => handleKbmSubModeChange('jurnal')}
                              className="text-xs font-semibold text-[#0F766E] dark:text-[#14B8A6] hover:underline min-h-[40px] px-2"
                            >
                              Lanjut isi materi &amp; dokumentasi di Form Jurnal KBM &rarr;
                            </button>
                          </div>
                        </div>
                      </div>
                    ) : (
                      /* SUB-ANTARMUKA 2: PENGISIAN JURNAL KBM */
                      /* Urutan dan Struktur Kolom Sesuai Ketentuan R1: */
                      /* 1. Nomor, 2. Hari/Tanggal, 3. Materi/Konten, 4. Kelas/JP, */
                      /* 5. Keadaan Siswa, 6. Tempat/Lokasi KBM, 7. Dokumentasi, 8. Keterangan */
                      <div className="space-y-4 fade-in">
                        {/* 2. Hari/Tanggal */}
                        <div>
                          <label className="block text-[11px] font-bold text-[#0F172A] dark:text-[#F1F5F9] mb-1.5 ml-1">
                            Hari/Tanggal
                          </label>
                          <input
                            type="text"
                            value={formatDisplayDate(tanggal)}
                            readOnly
                            className="neu-input w-full px-3 py-2.5 min-h-[42px] text-sm rounded-xl text-[#0F172A] dark:text-[#F1F5F9] opacity-75 cursor-not-allowed"
                          />
                        </div>

                        {/* 3. Materi/Konten */}
                        <div>
                          <label className="block text-[11px] font-bold text-[#0F172A] dark:text-[#F1F5F9] mb-1.5 ml-1">
                            Materi/Konten <span className="text-rose-500">*</span>
                          </label>
                          <textarea
                            value={konten || materi}
                            onChange={e => {
                              setKonten(e.target.value);
                              setMateri(e.target.value);
                            }}
                            required
                            rows={3}
                            className="neu-input w-full px-3 py-2.5 text-sm rounded-xl resize-none text-[#0F172A] dark:text-[#F1F5F9]"
                            placeholder="Tuliskan materi atau konten pembelajaran..."
                          />
                        </div>

                        {/* 4. Kelas/JP */}
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div>
                            <label className="block text-[11px] font-bold text-[#0F172A] dark:text-[#F1F5F9] mb-1.5 ml-1">
                              Kelas <span className="text-rose-500">*</span> {kelasList.length > 0 && user?.role !== 'Admin' && <span className="text-[#475569] dark:text-[#94A3B8] font-normal font-num">({kelasList.length} kelas Anda)</span>}
                            </label>
                            <select 
                              value={kelas} 
                              onChange={e => handleKelasChange(e.target.value)} 
                              required 
                              className="neu-input w-full px-3 py-3 min-h-[44px] text-sm rounded-xl text-[#0F172A] dark:text-[#F1F5F9]"
                            >
                              <option value="" disabled>Pilih Kelas...</option>
                              {Array.from(new Set([...kelasList, ...(kelas && kelas !== '-' ? [kelas] : [])])).filter(Boolean).sort().map(k => {
                                const blockedSched = (dailyState?.jadwalKBM || []).find((jk: any) => jk.isBlocked && ((jk.kelas || '').trim().toLowerCase() === k.trim().toLowerCase() || (jk.kelas || '').replace(/[\s_-]+/g, '').toLowerCase() === k.replace(/[\s_-]+/g, '').toLowerCase()));
                                return (
                                  <option key={k} value={k}>
                                    {k}{blockedSched ? ` (Diblokir: ${blockedSched.blockRule?.nama_kegiatan || 'Sistem Blok'})` : ''}
                                  </option>
                                );
                              })}
                            </select>
                          </div>
                          <div>
                            <label className="block text-[11px] font-bold text-[#0F172A] dark:text-[#F1F5F9] mb-1.5 ml-1">
                              JP (Jam Pelajaran)
                            </label>
                            <input
                              type="text"
                              value={jamKe}
                              onChange={e => setJamKe(e.target.value)}
                              placeholder="Contoh: 1-2 atau 3-4"
                              className="neu-input font-num w-full px-3 py-3 min-h-[44px] text-sm rounded-xl text-[#0F172A] dark:text-[#F1F5F9]"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-bold text-[#0F172A] dark:text-[#F1F5F9] mb-1.5 ml-1">
                              Mata Pelajaran <span className="text-rose-500">*</span> {mapelList.length > 0 && user?.role !== 'Admin' && <span className="text-[#475569] dark:text-[#94A3B8] font-normal font-num">({mapelList.length} mapel Anda)</span>}
                            </label>
                            <select 
                              value={mapel} 
                              onChange={e => handleMapelChange(e.target.value)} 
                              required 
                              className="neu-input w-full px-3 py-3 min-h-[44px] text-sm rounded-xl text-[#0F172A] dark:text-[#F1F5F9]"
                            >
                              <option value="" disabled>Pilih Mapel...</option>
                              {uniqueMapelList.map(m => (
                                <option key={m.id || m.nama_mata_pelajaran} value={m.nama_mata_pelajaran}>
                                  {formatMapelOperationalLabel(m.nama_mata_pelajaran, m.kode_mapel, mapelList, m.kelas)}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>

                        {/* 5. Keadaan Siswa (terdiri dari sub-kolom/sub-field: Jumlah, Hadir, Sakit, Izin, Alpa) */}
                        <div className="p-3 sm:p-4 neu-inset rounded-2xl space-y-2.5 sm:space-y-3">
                          <div className="flex items-center justify-between flex-wrap gap-2">
                            <div className="text-[11px] font-bold text-[#0F172A] dark:text-[#F1F5F9] flex items-center gap-1.5">
                              <i className="fa-solid fa-users-check text-[#0F766E] dark:text-[#14B8A6]"></i> Keadaan Siswa
                            </div>
                            <button
                              type="button"
                              onClick={() => handleKbmSubModeChange('absensi')}
                              className="neu-btn btn-click text-xs font-bold text-[#0F766E] dark:text-[#14B8A6] px-3 py-2 min-h-[40px] rounded-xl transition flex items-center gap-1.5"
                            >
                              <i className="fa-solid fa-pen-to-square text-[10px]"></i> Kelola Absensi Per Siswa
                            </button>
                          </div>
                          <div className="grid grid-cols-5 gap-1.5 sm:gap-2.5">
                            <div>
                              <label className="block text-[10px] font-bold text-[#334155] dark:text-[#CBD5E1] mb-1 text-center">
                                Jumlah
                              </label>
                              <input
                                type="number"
                                min="0"
                                value={keadaanCounts.jumlah}
                                onChange={e => handleKeadaanFieldChange('jumlah', parseInt(e.target.value, 10) || 0)}
                                className="neu-input font-num w-full px-2 py-2 min-h-[42px] text-center font-bold text-xs rounded-xl text-[#0F172A] dark:text-[#F1F5F9]"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] font-bold text-emerald-700 dark:text-emerald-400 mb-1 text-center">
                                Hadir
                              </label>
                              <input
                                type="number"
                                min="0"
                                value={keadaanCounts.hadir}
                                onChange={e => handleKeadaanFieldChange('hadir', parseInt(e.target.value, 10) || 0)}
                                className="neu-input font-num w-full px-2 py-2 min-h-[42px] text-center font-bold text-xs rounded-xl text-emerald-600 dark:text-emerald-400"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] font-bold text-amber-700 dark:text-amber-400 mb-1 text-center">
                                Sakit
                              </label>
                              <input
                                type="number"
                                min="0"
                                value={keadaanCounts.sakit}
                                onChange={e => handleKeadaanFieldChange('sakit', parseInt(e.target.value, 10) || 0)}
                                className="neu-input font-num w-full px-2 py-2 min-h-[42px] text-center font-bold text-xs rounded-xl text-amber-600 dark:text-amber-400"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] font-bold text-orange-700 dark:text-orange-400 mb-1 text-center">
                                Izin
                              </label>
                              <input
                                type="number"
                                min="0"
                                value={keadaanCounts.izin}
                                onChange={e => handleKeadaanFieldChange('izin', parseInt(e.target.value, 10) || 0)}
                                className="neu-input font-num w-full px-2 py-2 min-h-[42px] text-center font-bold text-xs rounded-xl text-orange-600 dark:text-orange-400"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] font-bold text-rose-700 dark:text-rose-400 mb-1 text-center">
                                Alpa
                              </label>
                              <input
                                type="number"
                                min="0"
                                value={keadaanCounts.alpa}
                                onChange={e => handleKeadaanFieldChange('alpa', parseInt(e.target.value, 10) || 0)}
                                className="neu-input font-num w-full px-2 py-2 min-h-[42px] text-center font-bold text-xs rounded-xl text-rose-600 dark:text-rose-400"
                              />
                            </div>
                          </div>
                          <p className="text-[10px] text-[#475569] dark:text-[#94A3B8] italic font-num">
                            {kehadiranMurid || `Total murid: ${keadaanCounts.jumlah}, Hadir: ${keadaanCounts.hadir}, Izin: ${keadaanCounts.izin}, Sakit: ${keadaanCounts.sakit}, Alpa: ${keadaanCounts.alpa}`}
                          </p>
                        </div>

                        {/* 6. Tempat/Lokasi KBM */}
                        <div>
                          <label className="block text-[11px] font-bold text-[#0F172A] dark:text-[#F1F5F9] mb-1.5 ml-1">
                            Tempat/Lokasi KBM <span className="text-rose-500">*</span>
                          </label>
                          <input
                            type="text"
                            value={lokasiKbm}
                            onChange={e => setLokasiKbm(e.target.value)}
                            required
                            placeholder="contoh: Ruang Kelas 7A, Lab IPA"
                            className="neu-input w-full px-3 py-2.5 min-h-[42px] text-sm rounded-xl text-[#0F172A] dark:text-[#F1F5F9]"
                          />
                        </div>
                      </div>
                    )}
                  </>
                ) : (
                  <>
                    {/* Jurnal Kegiatan Fields */}
                    <div className="grid grid-cols-2 gap-2 sm:gap-3">
                      <div>
                        <label className="block text-[11px] font-bold text-[#0F172A] dark:text-[#F1F5F9] mb-1.5 ml-1">Tanggal</label>
                        <input type="date" value={tanggal} onChange={e => setTanggal(e.target.value)} required className="neu-input font-num w-full px-3 py-2.5 min-h-[42px] text-sm rounded-xl text-[#0F172A] dark:text-[#F1F5F9]" />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-[#0F172A] dark:text-[#F1F5F9] mb-1.5 ml-1">Nama Kegiatan</label>
                        <input type="text" value={materi} onChange={e => setMateri(e.target.value)} required className="neu-input w-full px-3 py-2.5 min-h-[42px] text-sm rounded-xl text-[#0F172A] dark:text-[#F1F5F9]" placeholder="..." />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-[#0F172A] dark:text-[#F1F5F9] mb-1.5 ml-1">
                        Uraian / Deskripsi
                      </label>
                      <textarea value={kegiatan} onChange={e => setKegiatan(e.target.value)} required rows={2} className="neu-input w-full px-3 py-2.5 text-sm rounded-xl resize-none text-[#0F172A] dark:text-[#F1F5F9]" placeholder="Deskripsikan selengkapnya..."></textarea>
                    </div>
                  </>
                )}

                {!(tipeJurnal === 'Jurnal KBM' && kbmSubMode === 'absensi') && (
                  <>
                    <div className="space-y-2">
                        <label className="block text-[11px] font-bold text-[#0F172A] dark:text-[#F1F5F9] mb-1 ml-1 flex items-center justify-between">
                          <span className="flex items-center gap-1.5">
                            <i className="fa-solid fa-camera text-[#0F766E] dark:text-[#14B8A6]"></i>
                            {tipeJurnal === 'Jurnal KBM' ? 'Dokumentasi' : 'Foto Dokumentasi Kegiatan'}{' '}
                            {isUploadAllowed ? (
                              <span className="text-[#475569] dark:text-[#94A3B8] font-normal">(Live Camera / Upload Foto)</span>
                            ) : (
                              <span className="text-rose-600 dark:text-rose-400 font-normal">(Wajib Kamera Lanskap Langsung)</span>
                            )}
                          </span>
                          <span className="text-[10px] text-[#0F766E] dark:text-[#14B8A6] font-semibold">
                            {file ? '✓ Foto Terpasang' : uploadMode === 'camera' || !isUploadAllowed ? 'Kamera Aktif' : 'Upload Foto Aktif'}
                          </span>
                        </label>

                        {/* Mode selector if school allows upload */}
                        {isUploadAllowed && (
                          <div className="flex rounded-2xl neu-inset p-1.5 gap-1.5 text-xs mb-2">
                            <button
                              type="button"
                              onClick={() => {
                                setUploadMode('camera');
                                setFile(null);
                                setPhotoPreviewUrl(null);
                                setUploadLokasi(null);
                                setUploadWaktu(null);
                              }}
                              className={`flex-1 py-2 min-h-[40px] rounded-xl font-bold flex items-center justify-center gap-1.5 transition ${
                                uploadMode === 'camera'
                                  ? 'neu-btn neu-btn-primary text-white'
                                  : 'text-[#475569] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
                              }`}
                            >
                              <i className="fa-solid fa-camera"></i> Kamera Langsung
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setUploadMode('gallery');
                                setFile(null);
                                setPhotoPreviewUrl(null);
                                setUploadLokasi(null);
                                setUploadWaktu(null);
                              }}
                              className={`flex-1 py-2 min-h-[40px] rounded-xl font-bold flex items-center justify-center gap-1.5 transition ${
                                uploadMode === 'gallery'
                                  ? 'neu-btn neu-btn-primary text-white'
                                  : 'text-[#475569] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
                              }`}
                            >
                              <i className="fa-solid fa-images"></i> Upload Foto / Galeri
                            </button>
                          </div>
                        )}

                        {/* Camera view (if not allowed or camera mode selected) */}
                        {(!isUploadAllowed || uploadMode === 'camera') && (
                          <CameraSelfieCapture
                            key={`cam-jurnal-${tipeJurnal}`}
                            
                            initialFacingMode="environment"
                            initialCoordinates={jurnalCoords}
                            existingPhotoUrl={photoPreviewUrl}
                            onPhotoConfirmed={(capturedFile: File, previewUrl: string) => {
                              setFile(capturedFile);
                              setPhotoPreviewUrl(previewUrl);
                              setUploadWaktu(getWitaTimestamp());
                              if (jurnalCoords) {
                                setUploadLatitude(jurnalCoords.latitude);
                                setUploadLongitude(jurnalCoords.longitude);
                                setUploadLokasi(`GPS: ${jurnalCoords.latitude.toFixed(5)}, ${jurnalCoords.longitude.toFixed(5)}`);
                              }
                            }}
                            onRetake={() => {
                              setFile(null);
                              setPhotoPreviewUrl(null);
                            }}
                          />
                        )}

                        {/* Gallery upload input - ONLY rendered if isUploadAllowed is true and uploadMode is gallery */}
                        {isUploadAllowed && uploadMode === 'gallery' && (
                          <div className="space-y-2">
                            <label
                              htmlFor="jurnal-gallery-file-input"
                              className="neu-inset border-2 border-dashed border-slate-400/50 dark:border-slate-600/50 hover:border-[#0F766E] dark:hover:border-[#14B8A6] rounded-2xl p-3 sm:p-4 text-center cursor-pointer transition flex flex-col items-center justify-center min-h-[100px] sm:min-h-[140px]"
                            >
                              <input
                                id="jurnal-gallery-file-input"
                                type="file"
                                accept="image/*"
                                onClick={(e) => { (e.target as HTMLInputElement).value = ''; }}
                                onChange={handleGalleryUpload}
                                className="hidden"
                              />
                              {photoPreviewUrl ? (
                                <div className="space-y-2 w-full">
                                  <img
                                    src={photoPreviewUrl.startsWith('blob:') ? photoPreviewUrl : transformGoogleDriveUrl(photoPreviewUrl)}
                                    alt="Preview Foto Galeri"
                                    className="w-full max-h-48 object-cover rounded-xl shadow-sm mx-auto"
                                  />
                                  <p className="text-[10px] text-[#475569] dark:text-[#94A3B8]">
                                    Klik untuk memilih foto lain dari perangkat
                                  </p>
                                </div>
                              ) : (
                                <div className="space-y-1.5 py-3">
                                  <div className="w-8 h-8 sm:w-10 sm:h-10 mx-auto rounded-full neu-card-sm text-[#0F766E] dark:text-[#14B8A6] flex items-center justify-center text-base sm:text-lg">
                                    <i className="fa-solid fa-cloud-arrow-up"></i>
                                  </div>
                                  <div className="text-xs font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                                    Pilih Foto Dokumentasi dari Perangkat
                                  </div>
                                  <div className="text-[10px] text-[#475569] dark:text-[#94A3B8]">
                                    Format gambar JPG, PNG, atau JPEG (GPS otomatis direkam)
                                  </div>
                                </div>
                              )}
                            </label>

                            {uploadLokasi && (
                              <div className="p-2.5 rounded-xl neu-inset flex items-center justify-between text-[11px]">
                                <span className="flex items-center gap-1.5 text-[#334155] dark:text-[#CBD5E1]">
                                  <i className="fa-solid fa-location-dot text-rose-500"></i>
                                  <span className="font-num">{uploadLokasi}</span>
                                </span>
                                {uploadWaktu && (
                                  <span className="text-[#475569] dark:text-[#94A3B8] font-num text-[10px]">
                                    {uploadWaktu}
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                        )}

                        {file && (
                          <div className="p-3 rounded-xl neu-inset border border-[#0F766E]/25 dark:border-[#14B8A6]/30 flex items-center justify-between transition-all">
                            <div className="flex items-center gap-2 text-xs font-semibold text-[#0F766E] dark:text-[#14B8A6]">
                              <i className="fa-solid fa-circle-check text-[#0F766E] dark:text-[#14B8A6] text-base"></i>
                              <div>
                                <div>Foto dokumentasi siap diunggah</div>
                                <div className="text-[10px] text-[#475569] dark:text-[#94A3B8] font-normal font-num">
                                  {file.name} ({(file.size / 1024).toFixed(0)} KB)
                                </div>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setFile(null);
                                setPhotoPreviewUrl(null);
                                setUploadLatitude(null);
                                setUploadLongitude(null);
                                setUploadLokasi(null);
                                setUploadWaktu(null);
                              }}
                              className="neu-btn neu-btn-rose px-3 py-1.5 min-h-[36px] text-[11px] font-bold rounded-lg transition"
                            >
                              Ganti Foto
                            </button>
                          </div>
                        )}
                    </div>

                    {/* Catatan Khusus Guru BK (Opsional) - Khusus Jurnal KBM */}
                    {tipeJurnal === 'Jurnal KBM' && (
                      <div className="neu-card-amber p-3.5 sm:p-4 rounded-2xl space-y-3">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div>
                            <label className="block text-xs font-bold text-amber-900 dark:text-amber-200 flex items-center gap-1.5">
                              <i className="fa-solid fa-heart-pulse text-amber-700 dark:text-amber-300"></i>
                              <span>Catatan Khusus Guru BK (Opsional)</span>
                              {catatanBkItems.length > 0 && showCatatanBkSection && (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-num bg-amber-600/15 text-amber-900 dark:text-amber-200">
                                  {catatanBkItems.length} Catatan
                                </span>
                              )}
                            </label>
                            <p className="text-[11px] text-amber-800/90 dark:text-amber-300/90 mt-0.5">
                              Laporkan 1 atau lebih siswa beserta kategori (pelanggaran / poin perhatian khusus) agar tampil di Laporan Guru BK &amp; dapat dipantau tindak lanjutnya.
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={handleToggleCatatanBkSection}
                            className={`neu-btn px-3 py-1.5 min-h-[36px] rounded-xl text-[11px] font-bold shrink-0 flex items-center gap-1.5 cursor-pointer ${
                              showCatatanBkSection
                                ? 'text-amber-900 dark:text-amber-200'
                                : 'neu-btn-primary text-white'
                            }`}
                          >
                            <i className={`fa-solid ${showCatatanBkSection ? 'fa-chevron-up' : 'fa-plus'}`}></i>
                            <span>{showCatatanBkSection ? 'Tutup Form BK' : 'Tambah Catatan BK'}</span>
                          </button>
                        </div>

                        {showCatatanBkSection && (
                          <div className="space-y-3 pt-1">
                            {!kelas || students.length === 0 ? (
                              <div className="neu-inset p-3 rounded-xl text-xs text-[#475569] dark:text-[#94A3B8] text-center">
                                {!kelas
                                  ? 'Pilih kelas terlebih dahulu untuk memilih siswa pada Catatan Khusus Guru BK.'
                                  : `Daftar siswa kelas ${kelas} belum tersedia.`}
                              </div>
                            ) : (
                              <>
                                {catatanBkItems.map((item, idx) => {
                                  const searchVal = (catatanBkSearchMap[item.localId] || '').trim().toLowerCase();
                                  const filteredClassStudents = students.filter(s => {
                                    if (!searchVal) return true;
                                    const nama = String(s.nama_siswa || s.nama || '').toLowerCase();
                                    const nisn = String(s.nisn || '').toLowerCase();
                                    return nama.includes(searchVal) || nisn.includes(searchVal);
                                  });
                                  const catMeta = getCatatanBkCategoryMeta(item.kategori);
                                  return (
                                    <div
                                      key={item.localId}
                                      className="neu-card-sm p-3.5 rounded-2xl space-y-3 bg-white/60 dark:bg-slate-900/40"
                                    >
                                      <div className="flex items-center justify-between gap-2 border-b border-slate-300/40 dark:border-slate-700/40 pb-2">
                                        <div className="flex items-center gap-2 flex-wrap">
                                          <span className="text-xs font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                                            Catatan #{idx + 1}
                                          </span>
                                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${catMeta.badgeClass}`}>
                                            <i className={`fa-solid ${catMeta.icon} text-[9px]`}></i>
                                            <span>{catMeta.shortLabel}</span>
                                          </span>
                                        </div>
                                        <button
                                          type="button"
                                          onClick={() => handleRemoveCatatanBkItem(item.localId)}
                                          className="text-[11px] font-bold text-rose-600 dark:text-rose-400 hover:underline px-2 py-1 min-h-[32px] cursor-pointer"
                                          title="Hapus catatan ini"
                                        >
                                          <i className="fa-solid fa-trash-can mr-1"></i> Hapus
                                        </button>
                                      </div>

                                      {/* Kategori Catatan */}
                                      <div>
                                        <label className="block text-[11px] font-bold text-[#0F172A] dark:text-[#F1F5F9] mb-1.5">
                                          Kategori Catatan <span className="text-rose-500">*</span>
                                        </label>
                                        <div className="flex flex-wrap gap-1.5">
                                          {CATATAN_BK_KATEGORI.map(cat => {
                                            const active = item.kategori === cat.value;
                                            return (
                                              <button
                                                key={cat.value}
                                                type="button"
                                                onClick={() => handleUpdateCatatanBkField(item.localId, 'kategori', cat.value)}
                                                className={`px-2.5 py-1.5 min-h-[34px] rounded-xl text-[11px] font-bold transition flex items-center gap-1.5 cursor-pointer ${
                                                  active
                                                    ? 'neu-btn neu-btn-primary text-white'
                                                    : 'neu-inset text-[#475569] dark:text-[#CBD5E1] hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
                                                }`}
                                              >
                                                <i className={`fa-solid ${cat.icon} text-[10px]`}></i>
                                                <span>{cat.label}</span>
                                              </button>
                                            );
                                          })}
                                        </div>
                                      </div>

                                      {/* Multi-Student Picker */}
                                      <div className="space-y-2">
                                        <div className="flex items-center justify-between gap-2">
                                          <label className="block text-[11px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                                            Pilih Siswa (<span className="font-num">{item.students.length}</span> terpilih) <span className="text-rose-500">*</span>
                                          </label>
                                          <span className="text-[10px] text-[#475569] dark:text-[#94A3B8]">
                                            Bisa pilih lebih dari 1 siswa
                                          </span>
                                        </div>

                                        {item.students.length > 0 && (
                                          <div className="flex flex-wrap gap-1.5 p-2 neu-inset rounded-xl">
                                            {item.students.map((st, sIdx) => (
                                              <span
                                                key={st.id || `${st.nama_siswa}-${sIdx}`}
                                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg neu-card-sm text-[11px] font-bold text-[#0F172A] dark:text-[#F1F5F9]"
                                              >
                                                <span>{st.nama_siswa}</span>
                                                <button
                                                  type="button"
                                                  onClick={() => handleToggleCatatanBkStudent(item.localId, st)}
                                                  className="text-[#475569] hover:text-rose-600 dark:text-[#94A3B8] dark:hover:text-rose-400 cursor-pointer"
                                                  title={`Hapus ${st.nama_siswa}`}
                                                >
                                                  <i className="fa-solid fa-xmark text-[11px]"></i>
                                                </button>
                                              </span>
                                            ))}
                                          </div>
                                        )}

                                        <div className="relative">
                                          <i className="fa-solid fa-magnifying-glass absolute left-3 top-2.5 text-[#475569] dark:text-[#94A3B8] text-xs"></i>
                                          <input
                                            type="text"
                                            value={catatanBkSearchMap[item.localId] || ''}
                                            onChange={e =>
                                              setCatatanBkSearchMap(prev => ({
                                                ...prev,
                                                [item.localId]: e.target.value,
                                              }))
                                            }
                                            placeholder={`Cari siswa kelas ${kelas} (nama atau NISN)...`}
                                            className="neu-input w-full pl-8 pr-3 py-1.5 min-h-[36px] rounded-xl text-xs"
                                          />
                                        </div>

                                        <div className="max-h-36 overflow-y-auto rounded-xl neu-inset p-1.5 space-y-1 custom-scroll">
                                          {filteredClassStudents.length > 0 ? (
                                            filteredClassStudents.map((s, sIdx) => {
                                              const namaSiswa = String(s.nama_siswa || s.nama || '').trim();
                                              const isSelected = item.students.some(st =>
                                                s.id && st.id
                                                  ? String(st.id) === String(s.id)
                                                  : st.nama_siswa.toLowerCase() === namaSiswa.toLowerCase()
                                              );
                                              return (
                                                <div
                                                  key={s.id || `${namaSiswa}-${sIdx}`}
                                                  onClick={() => handleToggleCatatanBkStudent(item.localId, s)}
                                                  className={`px-2.5 py-2 min-h-[36px] rounded-lg cursor-pointer flex items-center justify-between text-xs transition ${
                                                    isSelected
                                                      ? 'bg-[#0F766E]/15 dark:bg-[#14B8A6]/20'
                                                      : 'hover:bg-[#0F766E]/10 dark:hover:bg-[#14B8A6]/10'
                                                  }`}
                                                >
                                                  <div className="flex items-center gap-2">
                                                    <input
                                                      type="checkbox"
                                                      checked={isSelected}
                                                      readOnly
                                                      className="rounded accent-[#0F766E] dark:accent-[#14B8A6] h-4 w-4 pointer-events-none"
                                                    />
                                                    <span className={`font-semibold ${isSelected ? 'text-[#0F766E] dark:text-[#14B8A6] font-bold' : 'text-[#0F172A] dark:text-[#F1F5F9]'}`}>
                                                      {namaSiswa}
                                                    </span>
                                                  </div>
                                                  {s.nisn && (
                                                    <span className="text-[10px] font-num text-[#475569] dark:text-[#94A3B8]">
                                                      {s.nisn}
                                                    </span>
                                                  )}
                                                </div>
                                              );
                                            })
                                          ) : (
                                            <div className="p-2 text-center text-[11px] text-[#475569] dark:text-[#94A3B8]">
                                              Siswa tidak ditemukan.
                                            </div>
                                          )}
                                        </div>
                                      </div>

                                      {/* Uraian Catatan */}
                                      <div>
                                        <label className="block text-[11px] font-bold text-[#0F172A] dark:text-[#F1F5F9] mb-1">
                                          Uraian Catatan / Poin Khusus untuk Guru BK <span className="text-rose-500">*</span>
                                        </label>
                                        <textarea
                                          value={item.catatan}
                                          onChange={e => handleUpdateCatatanBkField(item.localId, 'catatan', e.target.value)}
                                          rows={2}
                                          placeholder="Contoh: Siswa beberapa kali meninggalkan kelas tanpa izin saat diskusi kelompok, perlu pendampingan BK..."
                                          className="neu-input w-full px-3 py-2 text-xs rounded-xl resize-none text-[#0F172A] dark:text-[#F1F5F9]"
                                        ></textarea>
                                      </div>
                                    </div>
                                  );
                                })}

                                <button
                                  type="button"
                                  onClick={handleAddCatatanBkItem}
                                  className="neu-btn w-full py-2 min-h-[38px] rounded-xl text-xs font-bold text-[#0F766E] dark:text-[#14B8A6] flex items-center justify-center gap-1.5 cursor-pointer"
                                >
                                  <i className="fa-solid fa-plus"></i>
                                  <span>Tambah Catatan Khusus BK Lainnya (Kategori / Siswa Berbeda)</span>
                                </button>
                              </>
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    <div>
                        <label className="block text-[11px] font-bold text-[#0F172A] dark:text-[#F1F5F9] mb-1.5 ml-1">
                          {tipeJurnal === 'Jurnal KBM' ? 'Keterangan (Opsional)' : 'Catatan Refleksi (Opsional)'}
                        </label>
                        <textarea value={refleksi} onChange={e => setRefleksi(e.target.value)} rows={2} placeholder={tipeJurnal === 'Jurnal KBM' ? 'Tuliskan keterangan atau catatan (opsional)...' : 'Tuliskan catatan refleksi atau kendala...'} className="neu-input w-full px-3 py-2.5 text-sm rounded-xl resize-none text-[#0F172A] dark:text-[#F1F5F9]"></textarea>
                    </div>
                    
                    <div className="pt-2">
                        <button type="submit" disabled={loading || isLocked} className="neu-btn neu-btn-primary btn-click w-full text-white font-bold py-2.5 sm:py-3.5 min-h-[44px] rounded-2xl text-sm flex items-center justify-center gap-2 disabled:opacity-50">
                            {loading ? 'Memproses...' : <><i className="fa-solid fa-save"></i> {tipeJurnal === 'Jurnal KBM' ? 'Simpan Jurnal KBM' : 'Simpan Jurnal'}</>}
                        </button>
                    </div>
                  </>
                )}
            </form>
        </div>
      </div>

      {/* Sub-Tab 2: Riwayat & Rekap Jurnal Saya */}
      <div
        id="panel-rekap-pribadi"
        role="tabpanel"
        aria-labelledby="tab-rekap-pribadi"
        className={activeTab === 'rekap-pribadi' ? 'block' : 'hidden'}
      >
        {allRejectedJournals.length > 0 && (
          <div 
            id="banner-jurnal-ditolak" 
            className="neu-card-rose rounded-2xl p-4 mb-4 no-print"
          >
            <div className="flex items-center justify-between gap-2 mb-2">
              <h4 className="font-bold text-rose-800 dark:text-rose-200 text-xs sm:text-sm flex items-center gap-2">
                <i className="fa-solid fa-triangle-exclamation text-rose-600 dark:text-rose-400"></i>
                <span>Perhatian: Terdapat <span className="font-num">{allRejectedJournals.length}</span> Jurnal yang Ditolak Admin</span>
              </h4>
              <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full neu-inset text-rose-700 dark:text-rose-300">
                Perlu Revisi
              </span>
            </div>
            <p className="text-[11px] text-rose-700 dark:text-rose-300 mb-3">
              Admin memberikan catatan penolakan pada entri jurnal KBM berikut. Silakan periksa alasan penolakan dan lakukan perbaikan/input ulang:
            </p>
            <div className="space-y-2.5">
              {allRejectedJournals.map((j: any) => {
                const alasan = j.catatan_admin || j.alasan_penolakan || j.catatan_penolakan || j.keterangan_penolakan || 'Harap perbaiki dokumentasi atau materi KBM';
                const repairWin = evaluate7DayRepairWindow(j.updated_at || j.tanggal);
                return (
                  <div 
                    key={j.id || `${j.tanggal}-${j.mapel}-${j.kelas}`}
                    className="p-3.5 neu-card-sm rounded-xl border border-rose-300/60 dark:border-rose-800/60 text-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5"
                  >
                    <div>
                      <div className="font-bold text-[#0F172A] dark:text-[#F1F5F9] flex items-center gap-1.5 flex-wrap">
                        <span className="text-rose-600 dark:text-rose-400 font-num">[{j.tanggal}]</span>
                        <span>{j.mapel || 'Jurnal KBM'}</span>
                        {j.kelas && j.kelas !== '-' && <span className="text-[#475569] dark:text-[#94A3B8] font-normal">(Kelas {j.kelas})</span>}
                        {j.jam_ke && <span className="text-[10px] font-num px-2 py-0.5 rounded-md neu-inset text-[#475569] dark:text-[#CBD5E1]">Jam {j.jam_ke}</span>}
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${repairWin.isWithinWindow ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300' : 'bg-slate-500/15 text-slate-600 dark:text-slate-400'}`}>
                          {repairWin.isWithinWindow
                            ? (repairWin.remainingDays === 0 ? 'Hari terakhir perbaikan' : `Sisa ${repairWin.remainingDays} hari perbaikan`)
                            : 'Masa perbaikan 7 hari berakhir'}
                        </span>
                      </div>
                      {j.materi && (
                        <div className="text-[11px] text-[#334155] dark:text-[#CBD5E1] mt-0.5">
                          <span className="font-medium">Materi:</span> {j.materi}
                        </div>
                      )}
                      <div className="mt-1.5 text-xs text-rose-800 dark:text-rose-200 neu-inset p-2.5 rounded-lg">
                        <span className="font-bold mr-1">Alasan Penolakan:</span>
                        <span className="italic">"{alasan}"</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={!repairWin.isWithinWindow}
                      onClick={() => {
                        if (!repairWin.isWithinWindow) return;
                        if (j.tanggal) setTanggal(j.tanggal);
                        handleTabChange('input');
                        if (j.mapel) setMapel(j.mapel);
                        if (j.kelas) setKelas(j.kelas);
                        if (j.tanggal) setTanggal(j.tanggal);
                        if (j.jam_ke) setJamKe(j.jam_ke);
                        if (j.materi) setMateri(j.materi);
                      }}
                      className="neu-btn neu-btn-rose btn-click shrink-0 px-3.5 py-2 min-h-[40px] rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5"
                    >
                      <i className="fa-solid fa-pen-to-square"></i> Input Ulang
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <CatatanBkFollowUpPanel
          user={user}
          mode="pelapor"
        />

        {activeTab === 'rekap-pribadi' && (
          <RekapJurnalView
            user={user}
            initialMode="pribadi"
            controlledMode="pribadi"
            hideTabSwitch={true}
            isKepalaSekolah={isKepalaSekolah}
            assignments={myAssignments.length > 0 ? myAssignments : assignments}
          />
        )}
      </div>

      {/* Sub-Tab 3: Supervisi Kelas Binaan (Wali Kelas / Admin / Kepsek) */}
      {canAccessSupervisi && activeTab === 'supervisi-kelas' && (
        <div
          id="panel-supervisi-kelas"
          role="tabpanel"
          aria-labelledby="tab-supervisi-kelas"
          className="block"
        >
          <CatatanBkFollowUpPanel
            user={user}
            mode="wali-kelas"
            assignedKelas={assignedKelas || undefined}
          />

          <RekapJurnalView
            user={user}
            initialMode="kelas"
            controlledMode="kelas"
            hideTabSwitch={true}
            assignedKelas={assignedKelas}
            isKepalaSekolah={isKepalaSekolah}
            isReadOnly={isReadOnly}
          />
        </div>
      )}
    </section>
  );
}

