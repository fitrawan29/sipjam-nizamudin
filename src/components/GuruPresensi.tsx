'use client';

import { useState, useEffect, useRef } from 'react';
import { supabase } from '@/lib/supabaseClient';
import Swal from 'sweetalert2';
import { showToast } from '@/lib/toast';
import { getGuruDailyState, GuruDailyState, notifyDailyStateMutated } from '@/lib/workflow';
import { subscribeRealtimeTable, matchesUserRecord } from '@/lib/realtimeHub';
import { getCachedPengaturan } from '@/lib/schoolDataCache';
import { recordUnfilledJournalsAndPiket, autoFillKbmJournalsForLeave } from '@/lib/attendanceAlpa';
import { uploadToDrive, detectMimeType, validatePresensiFile, normalizeDriveTeacherFolder } from '@/lib/driveUpload';
import {
  savePresensiFileDraft,
  getPresensiFileDraft,
  clearPresensiFileDraft,
  queuePendingUpload,
  removePendingUpload,
  processPendingUploads
} from '@/lib/presensiUploadPersistence';
import { getWitaTimestamp, getWitaDayName, getWitaDateStr } from '@/lib/wita';
import CameraSelfieCapture from '@/components/CameraSelfieCapture';
import { WatermarkCoordinates, reverseGeocodeNominatim } from '@/lib/watermarkCanvas';
import { AppUser } from '@/types/user';
import ClayTabs, { TabItem } from '@/components/ClayTabs';
import HistoryView from '@/components/HistoryView';

export interface GuruPresensiProps {
  user: AppUser;
  initialTab?: 'live' | 'riwayat';
  onTabChange?: (tab: string) => void;
}

export default function GuruPresensi({
  user,
  initialTab = 'live',
  onTabChange
}: GuruPresensiProps) {
  const [activeTab, setActiveTab] = useState<'live' | 'riwayat'>(initialTab);

  useEffect(() => {
    if (initialTab && initialTab !== activeTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

  const handleTabChange = (newTabId: string) => {
    const targetTab = newTabId as 'live' | 'riwayat';
    setActiveTab(targetTab);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('tab', targetTab);
      window.history.replaceState(null, '', url.toString());
    }
    if (onTabChange) onTabChange(targetTab);
  };

  const isMountedRef = useRef(true);
  const isSwitchingRef = useRef(false);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const DRAFT_KEY = 'sipjam_presensi_form_draft';

  const getSavedDraft = () => {
    if (typeof window === 'undefined') return null;
    try {
      const raw = sessionStorage.getItem(DRAFT_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  };

  const initialDraft = getSavedDraft();

  const [tipeAbsen, setTipeAbsen] = useState(initialDraft?.tipeAbsen || 'Datang');
  const [jenisPresensi, setJenisPresensi] = useState(initialDraft?.jenisPresensi || 'Sekolah');
  const [detailIzin, setDetailIzin] = useState(initialDraft?.detailIzin || 'Sakit');
  const [keterangan, setKeterangan] = useState(initialDraft?.keterangan || '');
  const [durasiHari, setDurasiHari] = useState(initialDraft?.durasiHari || 1);
  const [tanggalMulai, setTanggalMulai] = useState(initialDraft?.tanggalMulai || getWitaDateStr());
  const [tanggalSelesai, setTanggalSelesai] = useState(initialDraft?.tanggalSelesai || getWitaDateStr());

  const saveDraft = (fields: Partial<{
    tipeAbsen: string;
    jenisPresensi: string;
    detailIzin: string;
    keterangan: string;
    durasiHari: number;
    tanggalMulai: string;
    tanggalSelesai: string;
  }>) => {
    if (typeof window === 'undefined') return;
    try {
      const current = getSavedDraft() || {};
      sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ ...current, ...fields }));
    } catch {}
  };

  const addDaysToDateStr = (dateStr: string, days: number): string => {
    try {
      const [y, m, d] = dateStr.split('-').map(Number);
      const dt = new Date(y, m - 1, d);
      dt.setDate(dt.getDate() + days);
      const year = dt.getFullYear();
      const month = String(dt.getMonth() + 1).padStart(2, '0');
      const day = String(dt.getDate()).padStart(2, '0');
      return `${year}-${month}-${day}`;
    } catch {
      return dateStr;
    }
  };

  const getDaysBetween = (startStr: string, endStr: string): number => {
    try {
      const [y1, m1, d1] = startStr.split('-').map(Number);
      const [y2, m2, d2] = endStr.split('-').map(Number);
      const dt1 = new Date(y1, m1 - 1, d1);
      const dt2 = new Date(y2, m2 - 1, d2);
      const diffTime = dt2.getTime() - dt1.getTime();
      const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));
      return Math.max(1, diffDays + 1);
    } catch {
      return 1;
    }
  };

  const handleDurasiChange = (val: number) => {
    const durasi = Math.max(1, val);
    setDurasiHari(durasi);
    const end = addDaysToDateStr(tanggalMulai, durasi - 1);
    setTanggalSelesai(end);
    saveDraft({ durasiHari: durasi, tanggalSelesai: end });
  };

  const handleTanggalMulaiChange = (newStart: string) => {
    setTanggalMulai(newStart);
    const end = addDaysToDateStr(newStart, durasiHari - 1);
    setTanggalSelesai(end);
    saveDraft({ tanggalMulai: newStart, tanggalSelesai: end });
  };

  const handleTanggalSelesaiChange = (newEnd: string) => {
    // Guard against inverted selection: clamp to tanggalMulai if newEnd < tanggalMulai
    const effectiveEnd = (newEnd && newEnd < tanggalMulai) ? tanggalMulai : newEnd;
    setTanggalSelesai(effectiveEnd);
    const days = getDaysBetween(tanggalMulai, effectiveEnd);
    setDurasiHari(days);
    saveDraft({ tanggalSelesai: effectiveEnd, durasiHari: days });
  };

  const isSakit = detailIzin === 'Sakit' || jenisPresensi === 'Sakit';
  const memerlukanPersetujuanAdmin = (isSakit && durasiHari >= 3) || (!isSakit && (jenisPresensi === 'Izin' || detailIzin === 'Izin' || detailIzin.includes('Izin')) && durasiHari > 3);
  const [file, setFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadProgress, setUploadProgress] = useState<{
    active: boolean;
    percent: number;
    status: string;
    error?: string | null;
  }>({ active: false, percent: 0, status: '' });
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(null);
  const [lokasi, setLokasi] = useState('Mendeteksi lokasi...');
  const [userCoords, setUserCoords] = useState<WatermarkCoordinates | null>(null);
  const [loading, setLoading] = useState(false);
  const [gpsConfig, setGpsConfig] = useState({ lat: -6.200000, lng: 106.816666, radius: 100 });
  const [jarakAktual, setJarakAktual] = useState<number | null>(null);
  const [dailyState, setDailyState] = useState<GuruDailyState | null>(null);

  const [jamPresensi, setJamPresensi] = useState({
    datangMulai: '06:45',
    datangBatas: '07:15',
    datangAkhir: '08:00',
    pulangMulai: '11:00',
    pulangJumat: '11:00',
    pulangAkhir: '22:00',
  });

  // Haversine formula
  const getDistanceFromLatLonInM = (lat1: number, lon1: number, lat2: number, lon2: number) => {
    const R = 6371; 
    const dLat = (lat2 - lat1) * (Math.PI / 180);
    const dLon = (lon2 - lon1) * (Math.PI / 180);
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
              Math.cos(lat1 * (Math.PI / 180)) * Math.cos(lat2 * (Math.PI / 180)) * 
              Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)); 
    return Math.round(R * c * 1000);
  };

  const fetchLocation = (config: any) => {
    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      setLokasi('Mendeteksi GPS...');
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const lat = position.coords.latitude;
          const lng = position.coords.longitude;
          setUserCoords({ latitude: lat, longitude: lng });
          setLokasi(`GPS: ${lat.toFixed(5)}, ${lng.toFixed(5)}`);
          
          const jarak = getDistanceFromLatLonInM(lat, lng, config.lat, config.lng);
          setJarakAktual(jarak);
          reverseGeocodeNominatim(lat, lng)
            .then((locName) => {
              if (!isMountedRef.current) return;
              if (locName && !locName.startsWith('[GPS:') && locName !== '[Lokasi Tidak Terdeteksi]') {
                setLokasi(`${locName} (GPS: ${lat.toFixed(5)}, ${lng.toFixed(5)})`);
              }
            })
            .catch(() => {});
        },
        (error) => {
          setLokasi('Gagal mendapatkan GPS. Pastikan izin lokasi aktif.');
          console.error(error);
        },
        { enableHighAccuracy: true }
      );
    } else {
      setLokasi('Browser tidak mendukung GPS');
    }
  };

  // Fetch Supabase Config & State (via shared schoolDataCache to protect Supabase Free Tier egress)
  useEffect(() => {
    const applyPengaturanRows = (data: any[]) => {
      const newConfig = { lat: -6.200000, lng: 106.816666, radius: 100 };
      const newJam = { ...jamPresensi };
      if (data && data.length > 0) {
        data.forEach((item: any) => {
          const k = String(item?.key || '').toLowerCase();
          if (k === 'gps_lat') newConfig.lat = parseFloat(item.value);
          if (k === 'gps_lng') newConfig.lng = parseFloat(item.value);
          if (k === 'gps_radius') newConfig.radius = parseInt(item.value, 10);
          if (k === 'jam_datang_mulai') newJam.datangMulai = item.value;
          if (k === 'jam_datang_batas') newJam.datangBatas = item.value;
          if (k === 'jam_datang_akhir') newJam.datangAkhir = item.value;
          if (k === 'jam_pulang_mulai') newJam.pulangMulai = item.value;
          if (k === 'jam_pulang_akhir') newJam.pulangAkhir = item.value;
        });
        const jpjKeyRow = data.find((r: any) => String(r?.key || '').toLowerCase() === 'jam_pulang_jumat' && r.value);
        if (jpjKeyRow) {
          newJam.pulangJumat = jpjKeyRow.value;
        } else {
          const jpjColRow = data.find((r: any) => r.jam_pulang_jumat);
          if (jpjColRow?.jam_pulang_jumat) newJam.pulangJumat = jpjColRow.jam_pulang_jumat;
        }
        setGpsConfig(newConfig);
        setJamPresensi(newJam);
      }
      return newConfig;
    };

    const initConfig = async () => {
      const data = await getCachedPengaturan(user?.sekolah_id);
      const newConfig = applyPengaturanRows(data || []);
      fetchLocation(newConfig);

      const state = await getGuruDailyState(user.nama, user.username, user.id, user.sekolah_id);
      setDailyState(state);
      if (state.jamPresensi) {
        setJamPresensi({
          datangMulai: state.jamPresensi.datangMulai,
          datangBatas: state.jamPresensi.datangBatas,
          datangAkhir: state.jamPresensi.datangAkhir,
          pulangMulai: state.jamPresensi.pulangMulai,
          pulangJumat: state.jamPresensi.pulangJumat,
          pulangAkhir: state.jamPresensi.pulangAkhir,
        });
      }
      if (state.presensiDatangDitolak) {
        setTipeAbsen('Datang');
        setJenisPresensi(state.presensiDatangDitolak.jenis_presensi || 'Sekolah');
        if (state.presensiDatangDitolak.detail_izin) {
          setDetailIzin(state.presensiDatangDitolak.detail_izin);
        }
      } else if (state.isIzinSakit) {
        setTipeAbsen('Datang');
        setJenisPresensi('Izin');
        const activeLeave = state.activeLeaveRecord || state.presensiDatang;
        if (activeLeave?.detail_izin) {
          setDetailIzin(activeLeave.detail_izin);
        }
      } else if (state.presensiDatang && (!state.presensiPulang || state.presensiPulangDitolak)) {
        setTipeAbsen('Pulang');
        if (state.isDinasLuar) {
          setJenisPresensi('Dinas Luar');
        } else {
          setJenisPresensi(state.presensiPulangDitolak?.jenis_presensi || 'Sekolah');
        }
      } else {
        const draft = getSavedDraft();
        if (draft?.jenisPresensi) {
          setJenisPresensi(draft.jenisPresensi);
          if (draft.detailIzin) setDetailIzin(draft.detailIzin);
          if (draft.keterangan) setKeterangan(draft.keterangan);
          if (draft.durasiHari) setDurasiHari(draft.durasiHari);
          if (draft.tanggalMulai) setTanggalMulai(draft.tanggalMulai);
          if (draft.tanggalSelesai) setTanggalSelesai(draft.tanggalSelesai);
        }
      }
    };
    initConfig();

    // Restore persistent file draft across reloads (survives F5 and mobile pull-to-refresh swipe down)
    getPresensiFileDraft().then((draftFile) => {
      if (draftFile && isMountedRef.current) {
        const savedDraft = typeof window !== 'undefined' ? (() => {
          try { return JSON.parse(sessionStorage.getItem(DRAFT_KEY) || '{}'); } catch { return {}; }
        })() : {};
        const activeJenis = savedDraft.jenisPresensi || (savedDraft.detailIzin ? 'Izin' : jenisPresensi);
        const requiresDoc = activeJenis === 'Izin' || activeJenis === 'Sakit';
        if (requiresDoc) {
          setFile(draftFile);
          if (savedDraft.jenisPresensi) setJenisPresensi(savedDraft.jenisPresensi);
          if (savedDraft.detailIzin) setDetailIzin(savedDraft.detailIzin);
        } else {
          clearPresensiFileDraft().catch(() => {});
        }
      }
    }).catch(() => {});

    // Resume any pending upload that was interrupted by a page reload / swipe down
    processPendingUploads().catch((err) => {
      console.warn("[GuruPresensi] Resume pending uploads warning:", err);
    });
  }, [user.nama, user.username]);

  // Clean up legacy offline queue keys to enforce online-only cloud transactions
  useEffect(() => {
    try {
      localStorage.removeItem('sipjam_offline_presensi');
      localStorage.removeItem('sipjam_offline_presensi_queue');
    } catch {}
  }, []);

  // Realtime sync when Admin updates jam presensi or Sistem Blok
  useEffect(() => {
    const syncJamPresensi = async () => {
      try {
        const [freshCfg, state] = await Promise.all([
          getCachedPengaturan(user?.sekolah_id, { forceFresh: true }),
          getGuruDailyState(user.nama, user.username, user.id, user.sekolah_id, { forceFresh: true }),
        ]);
        if (!isMountedRef.current) return;
        if (freshCfg && freshCfg.length > 0) {
          const updatedGps = { ...gpsConfig };
          freshCfg.forEach((item: any) => {
            const k = String(item?.key || '').toLowerCase();
            if (k === 'gps_lat' && item.value) updatedGps.lat = parseFloat(item.value);
            if (k === 'gps_lng' && item.value) updatedGps.lng = parseFloat(item.value);
            if (k === 'gps_radius' && item.value) updatedGps.radius = parseInt(item.value, 10);
          });
          setGpsConfig(updatedGps);
        }
        setDailyState(state);
        if (state.jamPresensi) {
          setJamPresensi({
            datangMulai: state.jamPresensi.datangMulai,
            datangBatas: state.jamPresensi.datangBatas,
            datangAkhir: state.jamPresensi.datangAkhir,
            pulangMulai: state.jamPresensi.pulangMulai,
            pulangJumat: state.jamPresensi.pulangJumat,
            pulangAkhir: state.jamPresensi.pulangAkhir,
          });
        }
      } catch {}
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === 'sipjam_config_sync') syncJamPresensi();
    };
    let presensiRtTimer: NodeJS.Timeout | null = null;
    const unsubPresensi = subscribeRealtimeTable('presensi_guru', (evt) => {
      if (!matchesUserRecord(evt, user)) return;
      if (presensiRtTimer) clearTimeout(presensiRtTimer);
      presensiRtTimer = setTimeout(() => {
        if (typeof document === 'undefined' || !document.hidden) syncJamPresensi();
      }, 600);
    });
    window.addEventListener('sipjam:config_updated', syncJamPresensi);
    window.addEventListener('storage', onStorage);
    return () => {
      if (presensiRtTimer) clearTimeout(presensiRtTimer);
      unsubPresensi();
      window.removeEventListener('sipjam:config_updated', syncJamPresensi);
      window.removeEventListener('storage', onStorage);
    };
  }, [user.nama, user.username, user.id, user.sekolah_id]);

  const togglePresensiFields = async (val: string) => {
    if (isSwitchingRef.current) return;

    const requiresDocumentNew = val === 'Izin';
    const requiresDocumentOld = jenisPresensi === 'Izin';

    // If teacher has a live selfie attached and attempts to switch to a document upload mode
    if (file && requiresDocumentNew && !requiresDocumentOld) {
      isSwitchingRef.current = true;
      try {
        const result = await Swal.fire({
          title: 'Ganti ke Izin / Sakit?',
          text: `Foto selfie yang telah diambil tidak dapat digunakan sebagai lampiran ${val}. Hapus foto selfie?`,
          icon: 'warning',
          showCancelButton: true,
          confirmButtonColor: '#0F766E',
          cancelButtonColor: '#6B7280',
          confirmButtonText: 'Ya, Ganti',
          cancelButtonText: 'Batal',
        });
        if (!result.isConfirmed) {
          return;
        }
        setFile(null);
        setPhotoPreviewUrl(null);
        if (fileInputRef.current) fileInputRef.current.value = '';
        clearPresensiFileDraft().catch(() => {});
      } finally {
        isSwitchingRef.current = false;
      }
    }
    // If teacher attached a document and attempts to switch to a camera selfie mode
    else if (file && !requiresDocumentNew && requiresDocumentOld) {
      isSwitchingRef.current = true;
      try {
        const result = await Swal.fire({
          title: 'Ganti Jenis Presensi?',
          text: 'File dokumen tidak dapat digunakan sebagai foto selfie. Hapus file?',
          icon: 'warning',
          showCancelButton: true,
          confirmButtonColor: '#0F766E',
          cancelButtonColor: '#6B7280',
          confirmButtonText: 'Ya, Ganti',
          cancelButtonText: 'Batal',
        });
        if (!result.isConfirmed) {
          return;
        }
        setFile(null);
        setPhotoPreviewUrl(null);
        if (fileInputRef.current) fileInputRef.current.value = '';
        clearPresensiFileDraft().catch(() => {});
      } finally {
        isSwitchingRef.current = false;
      }
    }
    // Switching between modes of the same type (e.g. Sekolah <-> Terlambat <-> Dinas Luar) preserves the attachment seamlessly without prompt
    setJenisPresensi(val);
    saveDraft({ jenisPresensi: val });
  };

  const handleTipeAbsenChange = async (val: string) => {
    if (isSwitchingRef.current) return;

    let nextJenisPresensi = jenisPresensi;
    if (val === 'Pulang') {
      nextJenisPresensi = (jenisPresensi === 'Dinas Luar' || dailyState?.isDinasLuar) ? 'Dinas Luar' : 'Sekolah';
    } else {
      if (jenisPresensi !== 'Izin' && jenisPresensi !== 'Dinas Luar') {
        nextJenisPresensi = 'Sekolah';
      }
    }

    const requiresDocumentNew = nextJenisPresensi === 'Izin';
    const requiresDocumentOld = jenisPresensi === 'Izin';

    if (file && !requiresDocumentNew && requiresDocumentOld) {
      isSwitchingRef.current = true;
      try {
        const result = await Swal.fire({
          title: 'Ganti ke Presensi Pulang?',
          text: 'File dokumen yang telah dilampirkan tidak dapat digunakan sebagai foto selfie. Hapus file?',
          icon: 'warning',
          showCancelButton: true,
          confirmButtonColor: '#0F766E',
          cancelButtonColor: '#6B7280',
          confirmButtonText: 'Ya, Ganti',
          cancelButtonText: 'Batal',
        });
        if (!result.isConfirmed) {
          return;
        }
        setFile(null);
        setPhotoPreviewUrl(null);
        if (fileInputRef.current) fileInputRef.current.value = '';
        clearPresensiFileDraft().catch(() => {});
      } finally {
        isSwitchingRef.current = false;
      }
    } else if (file && requiresDocumentNew && !requiresDocumentOld) {
      isSwitchingRef.current = true;
      try {
        const result = await Swal.fire({
          title: 'Ganti Tipe Absen?',
          text: 'Foto selfie tidak dapat digunakan sebagai lampiran dokumen. Hapus foto selfie?',
          icon: 'warning',
          showCancelButton: true,
          confirmButtonColor: '#0F766E',
          cancelButtonColor: '#6B7280',
          confirmButtonText: 'Ya, Ganti',
          cancelButtonText: 'Batal',
        });
        if (!result.isConfirmed) {
          return;
        }
        setFile(null);
        setPhotoPreviewUrl(null);
        if (fileInputRef.current) fileInputRef.current.value = '';
        clearPresensiFileDraft().catch(() => {});
      } finally {
        isSwitchingRef.current = false;
      }
    }

    setTipeAbsen(val);
    setJenisPresensi(nextJenisPresensi);
    saveDraft({ tipeAbsen: val, jenisPresensi: nextJenisPresensi });
  };

  // Determine if selfie camera is required
  // Required for:
  // 1. Hadir di Sekolah (Datang & Pulang)
  // 2. Dinas Luar (Datang & Pulang)
  // 3. Terlambat / Izin Terlambat
  // Izin/Sakit requires file upload instead.
  const isSelfieRequired = jenisPresensi === 'Sekolah' || jenisPresensi === 'Dinas Luar' || jenisPresensi === 'Izin Terlambat' || jenisPresensi === 'Terlambat';

    const getRequiredDocName = () => {
      if (jenisPresensi === 'Izin' && (detailIzin === 'Sakit' || detailIzin.includes('Sakit'))) {
        return durasiHari >= 3 ? 'Surat Dokter' : 'Surat Sakit Mandiri';
      }
      if (jenisPresensi === 'Izin' && (detailIzin === 'Izin' || detailIzin.includes('Izin'))) {
        return durasiHari > 3 ? 'Surat Cuti Legal (Dinas)' : 'Surat Izin Mandiri';
      }
      return 'Dokumen Keterangan';
    };
    const requiredDocName = getRequiredDocName();


  const handlePresensiSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (dailyState?.isLibur) {
      return showToast(
        'Hari Libur (Seharian Penuh)',
        dailyState.lockedReason || 'Hari ini libur kalender akademik (berlaku seharian penuh 00:00–23:59 WITA). Presensi tidak dibuka.',
        'info'
      );
    }

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return showToast(
        'Koneksi Internet Diperlukan',
        'Perangkat Anda sedang offline. Koneksi internet aktif diwajibkan untuk menyimpan transaksi presensi.',
        'warning'
      );
    }

    // Validasi Workflow Pulang
    if (tipeAbsen === 'Pulang') {
      if (dailyState?.presensiPulang && !dailyState?.presensiPulangDitolak) {
        return showToast('Info', 'Anda sudah melakukan Presensi Pulang hari ini.', 'info');
      }
      if (!dailyState?.presensiDatang) {
        return showToast('Belum Presensi Datang', 'Anda harus melakukan Presensi Datang terlebih dahulu sebelum Presensi Pulang.', 'warning');
      }
      // Removed: Automatic restriction if IzinSakit for Pulang to allow Izin/Sakit/Dinas during Pulang window
      if (!dailyState?.canPresensiPulang && jenisPresensi === 'Sekolah') {
        return showToast(
          'Tugas Belum Selesai',
          dailyState?.lockedReason || 'Anda belum menyelesaikan semua tugas hari ini sebelum melakukan Presensi Pulang.',
          'warning'
        );
      }
    }

    // Validasi Workflow Datang - kecualikan jika presensi sebelumnya DITOLAK (perlu isi ulang)
    if (tipeAbsen === 'Datang' && dailyState?.presensiDatang && !dailyState?.presensiDatangDitolak) {
      return showToast('Info', 'Anda sudah melakukan Presensi Datang hari ini.', 'info');
    }

    // Validasi Wajib Selfie jika dipersyaratkan
    if (isSelfieRequired && !file) {
      return showToast(
        'Foto Kamera Diperlukan',
        'Silakan ambil dan konfirmasi foto langsung dari kamera perangkat dengan watermark terlebih dahulu.',
        'warning'
      );
    }

    // Validasi File Bukti (Izin)
    if (!isSelfieRequired && !file) {
      const docType = requiredDocName.toLowerCase();
      return showToast(
        'Surat Keterangan Wajib',
        `Silakan lampirkan ${docType}.`,
        'warning'
      );
    }

    // Validasi Waktu Presensi (dinormalisasi ke WITA / Asia/Makassar)
    const now = new Date();
    const witaParts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Makassar',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
      hourCycle: 'h23'
    }).formatToParts(now);

    const currH = parseInt(witaParts.find(p => p.type === 'hour')?.value || '0', 10) % 24;
    const currM = parseInt(witaParts.find(p => p.type === 'minute')?.value || '0', 10);
    const currS = parseInt(witaParts.find(p => p.type === 'second')?.value || '0', 10);
    const currTimeVal = currH * 60 + currM;

    const parseTime = (timeStr: string) => {
      if (!timeStr) return 0;
      const [h, m] = String(timeStr).trim().replace(/\./g, ':').split(':').map(Number);
      return h * 60 + m;
    };

    let keterlambatanDetik = 0;
    const isTerlambat = jenisPresensi === 'Izin Terlambat' || jenisPresensi === 'Terlambat';
    const isLeave = jenisPresensi === 'Izin' || jenisPresensi === 'Sakit';

    if (tipeAbsen === 'Datang') {
      const startVal = parseTime(jamPresensi.datangMulai);
      const batasVal = parseTime(jamPresensi.datangBatas);
      const pulangAkhirVal = parseTime(jamPresensi.pulangAkhir || '22:00');

      // Gate schedule only applies to physical school attendance, not leave/sick applications.
      // Teachers arriving past jam_datang_batas or jam_datang_akhir MUST still be able to check in
      // (up to jam_pulang_akhir) and be recorded automatically as late (keterlambatan_detik > 0).
      if (!isLeave) {
        if (currTimeVal < startVal) {
          return showToast('Belum Waktunya', `Presensi datang baru dibuka jam ${jamPresensi.datangMulai} WITA.`, 'warning');
        }
        if (currTimeVal > pulangAkhirVal && !isTerlambat) {
          return showToast('Ditutup', `Batas operasional presensi hari ini telah berakhir jam ${jamPresensi.pulangAkhir} WITA.`, 'error');
        }
      }

      const currTotalSeconds = currH * 3600 + currM * 60 + currS;
      const batasTotalSeconds = batasVal * 60;
      if (currTotalSeconds > batasTotalSeconds && (jenisPresensi === 'Sekolah' || isTerlambat)) {
        keterlambatanDetik = Math.max(0, currTotalSeconds - batasTotalSeconds);
      }
    } else if (tipeAbsen === 'Pulang') {
      const isJumat = getWitaDayName(now) === 'Jumat';
      const effectivePulangMulai = isJumat ? (jamPresensi.pulangJumat || jamPresensi.pulangMulai) : jamPresensi.pulangMulai;
      const startVal = parseTime(effectivePulangMulai);
      const akhirVal = parseTime(jamPresensi.pulangAkhir);

      if (currTimeVal < startVal) {
        return showToast('Belum Waktunya', `Presensi pulang baru dibuka jam ${effectivePulangMulai} WITA${isJumat ? ' (Jadwal Khusus Hari Jumat)' : ''}.`, 'warning');
      }
      if (currTimeVal > akhirVal) {
        return showToast('Ditutup', `Presensi pulang ditutup jam ${jamPresensi.pulangAkhir} WITA.`, 'error');
      }
    }

    setLoading(true);
    
    if (jenisPresensi === 'Sekolah' && jarakAktual !== null && jarakAktual > gpsConfig.radius) {
      showToast('Di Luar Jangkauan', `Jarak Anda ${jarakAktual} meter dari sekolah. Maksimal radius adalah ${gpsConfig.radius} meter. Presensi akan masuk antrean verifikasi Admin.`, 'warning');
    }

    
    const isDiLuarRadius = jenisPresensi === 'Sekolah' && jarakAktual !== null && jarakAktual > gpsConfig.radius;
    let statusVerif = 'Menunggu';
    if (isTerlambat) {
      statusVerif = 'Menunggu';
    } else if (jenisPresensi === 'Sekolah') {
      statusVerif = (jarakAktual === null || jarakAktual <= gpsConfig.radius) ? 'Disetujui' : 'Menunggu';
    } else if (jenisPresensi === 'Izin' || jenisPresensi === 'Sakit') {
      statusVerif = memerlukanPersetujuanAdmin ? 'Menunggu' : 'Disetujui';
    } else if (jenisPresensi === 'Dinas Luar') {
      statusVerif = 'Disetujui'; // statusVerif = 'Diverifikasi'
    }

    const presensiId = crypto.randomUUID();
    const shouldUploadDocument = Boolean(file && !isSelfieRequired);

    // Non-blocking Asynchronous GAS Upload (Dokumen Izin/Sakit only; camera selfie photos are discarded without Drive/DB storage):
    // 1. Immediately insert presensi record into Supabase
    // 2. Show instant UI feedback without waiting for GAS
    // 3. Fire background uploadToDrive ONLY for document attachments (Izin/Sakit)
    const newPresensi: any = {
      id: presensiId,
      timestamp: getWitaTimestamp(),
      nama_guru: (user.nama || '').trim(),
      user_id: user.id,
      tipe_absen: tipeAbsen,
      jenis_presensi: jenisPresensi,
      detail_izin: (jenisPresensi === 'Izin' || jenisPresensi === 'Sakit') ? detailIzin : (isTerlambat ? (keterangan || 'Izin Datang Terlambat') : ''),
      durasi_hari: (jenisPresensi === 'Izin' || jenisPresensi === 'Sakit') ? durasiHari : 1,
      tanggal_mulai: (jenisPresensi === 'Izin' || jenisPresensi === 'Sakit') ? tanggalMulai : getWitaDateStr(),
      tanggal_selesai: (jenisPresensi === 'Izin' || jenisPresensi === 'Sakit') ? tanggalSelesai : getWitaDateStr(),
      memerlukan_persetujuan_admin: (jenisPresensi === 'Izin' || jenisPresensi === 'Sakit') ? memerlukanPersetujuanAdmin : Boolean(isDiLuarRadius || isTerlambat),
      is_auto_checkout: false,
      lokasi: lokasi,
      jarak: jarakAktual !== null ? `${jarakAktual} m` : 'Unknown',
      link_bukti: shouldUploadDocument ? 'pending:uploading' : '',
      status_verifikasi: statusVerif,
      keterlambatan_detik: keterlambatanDetik,
      latitude: userCoords?.latitude ?? null,
      longitude: userCoords?.longitude ?? null,
    };
    if (user?.sekolah_id) {
      newPresensi.sekolah_id = user.sekolah_id;
    }

    let insertSuccess = false;
    let insertErrorMsg = '';
    const isOffline = typeof navigator !== 'undefined' && !navigator.onLine;

    if (isOffline) {
      setLoading(false);
      return showToast(
        'Koneksi Internet Diperlukan',
        'Perangkat Anda sedang offline. Koneksi internet aktif diwajibkan untuk menyimpan transaksi presensi.',
        'warning'
      );
    }

    try {
      const { error } = await supabase.from('presensi_guru').insert([newPresensi]);
      if (!error) {
        insertSuccess = true;
      } else {
        insertErrorMsg = error.message;
        // ponytail: fallback if database schema does not have user_id or milestone 2 columns (e.g. durasi_hari)
        if (error.code === 'PGRST204' || (error.message && (error.message.includes('schema cache') || error.message.includes('column') || error.message.includes('Could not find the')))) {
          if (error.message?.includes('user_id')) {
            const { user_id: _u, ...withoutUserId } = newPresensi;
            const { error: uidErr } = await supabase.from('presensi_guru').insert([withoutUserId]);
            if (!uidErr) {
              insertSuccess = true;
              insertErrorMsg = '';
            } else {
              insertErrorMsg = uidErr.message;
            }
          }
          if (!insertSuccess) {
            const compatiblePresensi: any = {
              id: newPresensi.id,
              timestamp: newPresensi.timestamp,
              nama_guru: newPresensi.nama_guru,
              tipe_absen: newPresensi.tipe_absen,
              jenis_presensi: newPresensi.jenis_presensi,
              detail_izin: ((jenisPresensi === 'Izin' || jenisPresensi === 'Sakit') && durasiHari > 1)
                ? `${detailIzin || 'Izin'} (${durasiHari} Hari: ${tanggalMulai} s/d ${tanggalSelesai})`
                : newPresensi.detail_izin,
              lokasi: newPresensi.lokasi,
              jarak: newPresensi.jarak,
              link_bukti: newPresensi.link_bukti,
              status_verifikasi: statusVerif,
              latitude: newPresensi.latitude,
              longitude: newPresensi.longitude,
            };
            if (newPresensi.sekolah_id) {
              compatiblePresensi.sekolah_id = newPresensi.sekolah_id;
            }
            const { error: retryError } = await supabase.from('presensi_guru').insert([compatiblePresensi]);
            if (!retryError) {
              insertSuccess = true;
              insertErrorMsg = '';
            } else if (retryError.message?.includes('numeric')) {
              compatiblePresensi.jarak = jarakAktual !== null ? jarakAktual : null;
              const { error: numRetryErr } = await supabase.from('presensi_guru').insert([compatiblePresensi]);
              if (!numRetryErr) {
                insertSuccess = true;
                insertErrorMsg = '';
              } else {
                insertErrorMsg = numRetryErr.message;
              }
            } else {
              insertErrorMsg = retryError.message;
            }
          }
        }
      }
    } catch (netErr: any) {
      insertErrorMsg = netErr?.message || 'Koneksi jaringan terputus';
    }

    // Fallback: If client direct insert fails (e.g. temporary network drop or client RLS issue), try server route
    if (!insertSuccess) {
      try {
        const payloadToSend = {
          ...newPresensi,
          session_token: user?.session_token || undefined,
        };
        const fallbackRes = await fetch('/api/attendance', {
          method: 'POST',
          headers: { 
            'Content-Type': 'application/json',
            ...(user?.session_token ? { 'x-session-token': user.session_token } : {}),
            ...(user?.sekolah_id ? { 'x-sekolah-id': user.sekolah_id } : {}),
            ...(user?.role ? { 'x-user-role': user.role } : {}),
            ...(user?.id ? { 'x-user-id': user.id } : {}),
          },
          body: JSON.stringify(payloadToSend)
        });
        const resData = await fallbackRes.json().catch(() => ({}));
        if (fallbackRes.ok && resData.success) {
          insertSuccess = true;
        } else {
          insertErrorMsg = resData.message || resData.error || insertErrorMsg;
        }
      } catch (fallbackErr: any) {
        insertErrorMsg = fallbackErr?.message || insertErrorMsg;
      }
    }

    if (!insertSuccess) {
      setLoading(false);
      return showToast(
        'Gagal Menyimpan Presensi',
        'Koneksi internet aktif diwajibkan untuk menyimpan transaksi presensi. ' + (insertErrorMsg || 'Silakan periksa koneksi Anda dan coba lagi.'),
        'error'
      );
    }

    // If this was a re-submission after rejection, delete the old rejected record
    const rejectedRecord = tipeAbsen === 'Datang' ? dailyState?.presensiDatangDitolak : dailyState?.presensiPulangDitolak;
    if (rejectedRecord?.id) {
      await supabase.from('presensi_guru').delete().eq('id', rejectedRecord.id);
    }

    // Keep references for upload task (only for non-selfie document uploads like Izin/Sakit)
    const fileToUpload = shouldUploadDocument ? file : null;
    const currentTeacher = (user.nama || '').trim();
    const currentJenis = jenisPresensi;

    // Queue pending upload task in persistent IndexedDB only for document attachments (Izin/Sakit).
    // Camera photos for Datang/Pulang are intentionally discarded without uploading to Drive or storing in DB.
    if (shouldUploadDocument && fileToUpload) {
      await queuePendingUpload({
        id: presensiId,
        blob: fileToUpload,
        name: fileToUpload.name,
        mimeType: detectMimeType(fileToUpload),
        teacherName: currentTeacher,
        folderName: 'Presensi_Guru',
        prefix: 'Dokumen',
        tanggalMulai: tanggalMulai || getWitaDateStr(),
        durasiHari: durasiHari || 1,
        currentJenis: currentJenis,
        detailIzin: detailIzin,
        keterangan: keterangan,
        createdAt: Date.now()
      });
    }

    let driveUrl: string | null = null;
    if (shouldUploadDocument && fileToUpload) {
      try {
        const folderName = 'Presensi_Guru';
        const prefix = 'Dokumen';
        const normalizedTeacher = normalizeDriveTeacherFolder(currentTeacher);
        setUploadProgress({
          active: true,
          percent: 30,
          status: `Menyiapkan pengunggahan berkas ke folder SIPJAM/${normalizedTeacher}/${folderName}...`
        });
        driveUrl = await uploadToDrive(
          fileToUpload,
          currentTeacher,
          folderName,
          prefix,
          undefined,
          (percent, statusText) => {
            const mappedPercent = Math.min(92, Math.max(30, Math.round(30 + (percent * 0.62))));
            setUploadProgress({
              active: true,
              percent: mappedPercent,
              status: statusText
            });
          }
        );
        
        setUploadProgress({
          active: true,
          percent: 95,
          status: 'Menyimpan tautan dokumen ke data presensi...'
        });

        await supabase
          .from('presensi_guru')
          .update({ link_bukti: driveUrl })
          .eq('id', presensiId);

        // Upload succeeded: remove from persistent pending queue
        await removePendingUpload(presensiId);

        if (currentJenis === 'Sakit' || currentJenis === 'Izin') {
          const startD = tanggalMulai || getWitaDateStr();
          const daysCount = durasiHari || 1;
          for (let dayOffset = 0; dayOffset < daysCount; dayOffset++) {
            const targetD = addDaysToDateStr(startD, dayOffset);
            await supabase
              .from('jurnal_pembelajaran')
              .update({ foto_kegiatan: driveUrl, link_bukti_foto: driveUrl })
              .eq('nama_guru', currentTeacher)
              .eq('tanggal', targetD)
              .in('status_verifikasi', ['Sakit', 'Izin', 'Dinas Luar']);
          }
        }

        setUploadProgress({
          active: true,
          percent: 100,
          status: 'Dokumen berhasil tersimpan di Google Drive!'
        });
        await new Promise((resolve) => setTimeout(resolve, 600));

        // Notify active UI listeners (e.g. HistoryView) to display fresh Drive link
        if (typeof window !== 'undefined') {
          window.dispatchEvent(
            new CustomEvent('sipjam:presensi_updated', {
              detail: { presensiId, url: driveUrl },
            })
          );
        }

        console.log(`[GuruPresensi] Background GAS upload complete for presensi ${presensiId}:`, driveUrl);
      } catch (uploadErr: any) {
        console.error(`[GuruPresensi] Background GAS upload failed for presensi ${presensiId}:`, uploadErr);
        await supabase
          .from('presensi_guru')
          .update({ link_bukti: 'gagal_upload' })
          .eq('id', presensiId);
        showToast('Upload Dokumen Tertunda', 'Data presensi telah tersimpan di cloud Supabase, namun berkas bukti gagal diunggah ke Google Drive.', 'warning');
      } finally {
        setUploadProgress({ active: false, percent: 0, status: '' });
      }
    }

    // Instant UI Success Feedback (Only when upload succeeded or presensi without Drive upload)
    if (!shouldUploadDocument || driveUrl) {
      showToast(
        'Presensi Berhasil Dicatat!',
        shouldUploadDocument
          ? 'Data presensi dan file bukti berhasil disimpan ke cloud.'
          : 'Bukti presensi (waktu & lokasi) berhasil disimpan.',
        'success',
        { toast: true, position: 'top-end', timer: 3000, showConfirmButton: false }
      );
    }

    // R3: Record unfilled journals and piket automatically upon presensi pulang
    notifyDailyStateMutated({ table: 'presensi_guru', tipeAbsen });
    if (tipeAbsen === 'Pulang') {
      getGuruDailyState(user.nama, user.username, user.id, user.sekolah_id, { forceFresh: true }).then(latestState => {
        recordUnfilledJournalsAndPiket(
          { nama_guru: (user.nama || '').trim(), user_id: user.id, sekolah_id: user.sekolah_id },
          getWitaDateStr(),
          latestState || dailyState || {}
        ).catch(e => console.warn('[GuruPresensi] Auto-record unfilled journals/piket warning:', e));
      }).catch(() => {
        recordUnfilledJournalsAndPiket(
          { nama_guru: (user.nama || '').trim(), user_id: user.id, sekolah_id: user.sekolah_id },
          getWitaDateStr(),
          dailyState || {}
        ).catch(e => console.warn('[GuruPresensi] Auto-record unfilled journals/piket warning:', e));
      });
    }

    // R2: Auto-fill KBM journal on teacher absence (Sakit, Izin, Dinas Luar)
    if (tipeAbsen === 'Datang' && (currentJenis === 'Sakit' || currentJenis === 'Izin' || currentJenis === 'Dinas Luar')) {
      const leaveType = (currentJenis === 'Sakit' || detailIzin === 'Sakit') ? 'Sakit' : (currentJenis === 'Dinas Luar') ? 'Dinas Luar' : 'Izin';
      const daysCount = durasiHari || 1;
      const startD = tanggalMulai || getWitaDateStr();
      for (let dayOffset = 0; dayOffset < daysCount; dayOffset++) {
        const targetD = addDaysToDateStr(startD, dayOffset);
        autoFillKbmJournalsForLeave(
          { nama_guru: (user.nama || '').trim(), user_id: user.id, sekolah_id: user.sekolah_id },
          targetD,
          leaveType,
          { detail_izin: detailIzin, keterangan: keterangan, link_bukti: shouldUploadDocument ? (driveUrl || undefined) : '-' }
        ).catch(e => console.warn('[GuruPresensi] Auto-fill KBM journal on leave error:', e));
      }
    }

    // Reset Form & Update local states immediately
    let nextJenisAfterSubmit = (currentJenis === 'Dinas Luar' && tipeAbsen === 'Datang') ? 'Dinas Luar' : 'Sekolah';
    if (currentJenis === 'Izin' || currentJenis === 'Sakit') {
      nextJenisAfterSubmit = 'Izin';
      setTipeAbsen('Datang');
    } else if (tipeAbsen === 'Datang') {
      setTipeAbsen('Pulang');
    }
    setJenisPresensi(nextJenisAfterSubmit);
    setKeterangan('');
    setFile(null);
    setPhotoPreviewUrl(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    clearPresensiFileDraft().catch(() => {});
    if (typeof window !== 'undefined') {
      try { sessionStorage.removeItem(DRAFT_KEY); } catch {}
    }
    
    // Refresh workflow state safely
    try {
      const state = await getGuruDailyState(user.nama, user.username, user.id, user.sekolah_id, { forceFresh: true });
      if (!isMountedRef.current) return;
      setDailyState(state);
      if (state.jamPresensi) {
        setJamPresensi({
          datangMulai: state.jamPresensi.datangMulai,
          datangBatas: state.jamPresensi.datangBatas,
          datangAkhir: state.jamPresensi.datangAkhir,
          pulangMulai: state.jamPresensi.pulangMulai,
          pulangJumat: state.jamPresensi.pulangJumat,
          pulangAkhir: state.jamPresensi.pulangAkhir,
        });
      }
      if (tipeAbsen === 'Datang' && !state.isIzinSakit) {
        setTipeAbsen('Pulang');
        if (state.isDinasLuar) {
          setJenisPresensi('Dinas Luar');
        }
      } else if (state.isIzinSakit) {
        setTipeAbsen('Datang');
        setJenisPresensi('Izin');
      }
    } catch (stateErr) {
      console.warn('[GuruPresensi] Daily state refresh warning:', stateErr);
    } finally {
      if (isMountedRef.current) setLoading(false);
    }
  };

  const isPulangLocked = tipeAbsen === 'Pulang' && dailyState && !dailyState.canPresensiPulang;

  const isJumatToday = getWitaDayName(new Date()) === 'Jumat';
  const effectivePulangMulai = isJumatToday ? (jamPresensi.pulangJumat || jamPresensi.pulangMulai) : jamPresensi.pulangMulai;
  const currentWitaParts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Makassar',
    hour: 'numeric',
    minute: 'numeric',
    hourCycle: 'h23'
  }).formatToParts(new Date());
  const currentWitaH = parseInt(currentWitaParts.find(p => p.type === 'hour')?.value || '0', 10) % 24;
  const currentWitaM = parseInt(currentWitaParts.find(p => p.type === 'minute')?.value || '0', 10);
  const currentMinutesVal = currentWitaH * 60 + currentWitaM;
  const parseTimeMinutes = (timeStr: string) => {
    if (!timeStr) return 0;
    const [h, m] = String(timeStr).trim().replace(/\./g, ':').split(':').map(Number);
    return (h || 0) * 60 + (m || 0);
  };
  const isPulangBeforeTime = tipeAbsen === 'Pulang' && currentMinutesVal < parseTimeMinutes(effectivePulangMulai);
  const isDatangPastBatas =
    tipeAbsen === 'Datang' &&
    jenisPresensi !== 'Izin' &&
    jenisPresensi !== 'Sakit' &&
    jenisPresensi !== 'Dinas Luar' &&
    currentMinutesVal > parseTimeMinutes(jamPresensi.datangBatas) &&
    currentMinutesVal <= parseTimeMinutes(jamPresensi.pulangAkhir || '22:00');
  const estimatedLateMinutes = isDatangPastBatas
    ? Math.max(1, currentMinutesVal - parseTimeMinutes(jamPresensi.datangBatas))
    : 0;

  // Pulang options for Multi-State Transitions:
  // Teachers can select between "Hadir di Sekolah" and "Dinas Luar" when checking out,
  // supporting all 4 state transitions ("Hadir di Sekolah" <-> "Dinas Luar").
  // tipeAbsen === 'Pulang' && dailyState?.isDinasLuar
  const isJenisDropdownDisabled = false;

  const tabItems: TabItem[] = [
    {
      id: 'live',
      label: 'Presensi Hari Ini',
      icon: 'fa-right-to-bracket',
      badge: dailyState?.isIzinSakit ? 'Izin/Sakit' : dailyState?.presensiDatang ? (dailyState.presensiPulang ? 'Selesai' : 'Pulang') : 'Datang',
      badgeVariant: dailyState?.isIzinSakit ? 'amber' : (dailyState?.presensiDatang ? 'mint' : 'amber'),
    },
    {
      id: 'riwayat',
      label: 'Riwayat Kehadiran & Status Izin',
      icon: 'fa-clock-rotate-left',
    },
  ];

  return (
    <section id="view-guru-presensi" className="view-section fade-in max-w-4xl mx-auto space-y-4">
      {/* Sub-Navigasi ClayTabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-2 no-print">
        <div>
          <h1 className="text-base sm:text-xl font-black text-[#0F172A] dark:text-[#F1F5F9] flex items-center gap-2">
            <i className="fa-solid fa-user-clock text-[#0F766E] dark:text-teal-400"></i>
            <span>Presensi Kehadiran Guru</span>
          </h1>
          <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
            Pencatatan jam kerja, deteksi geofence GPS, dan pemantauan riwayat kehadiran
          </p>
        </div>
        <ClayTabs
          items={tabItems}
          activeTab={activeTab}
          onTabChange={handleTabChange}
        />
      </div>

      {/* Sub-Tab 1: Presensi Live Hari Ini (Keep-Alive CSS Hidden) */}
      <div
        id="panel-live"
        role="tabpanel"
        aria-labelledby="tab-live"
        className={activeTab === 'live' ? 'block' : 'hidden'}
      >
        <div className="clay-card p-5 sm:p-6 rounded-3xl">
            <h2 className="text-sm sm:text-lg font-bold text-[#0F172A] dark:text-[#F1F5F9] mb-3 sm:mb-5 flex items-center gap-2">
                <i className="fa-solid fa-right-to-bracket text-[#0F766E] dark:text-teal-400"></i> Form Presensi
            </h2>

            {dailyState?.isLibur && (
              <div className="neu-inset border border-rose-500/30 text-rose-700 dark:text-rose-300 p-3 sm:p-4 rounded-xl mb-3 sm:mb-4 text-sm font-bold">
                <i className="fa-solid fa-lock mr-2"></i> Akses Terkunci: {dailyState.lockedReason}
              </div>
            )}

            {!dailyState?.isLibur && dailyState?.jamOverrideInfo && (
              <div className="neu-inset border border-sky-500/30 rounded-xl p-3 sm:p-3.5 mb-3 sm:mb-4 space-y-1">
                <div className="flex items-center gap-2 text-sky-800 dark:text-sky-300 font-bold text-xs sm:text-sm">
                  <i className="fa-solid fa-clock-rotate-left text-sky-600 dark:text-sky-400 shrink-0"></i>
                  <span>Penyesuaian Jam Kegiatan: {dailyState.jamOverrideInfo.nama_kegiatan}</span>
                </div>
                <div className="pl-6 text-xs text-sky-800/90 dark:text-sky-300/90 flex flex-wrap gap-x-4 gap-y-1">
                  <span>Datang: <strong>{jamPresensi.datangMulai}</strong> (Batas {jamPresensi.datangBatas}, Tutup {jamPresensi.datangAkhir})</span>
                  <span>Pulang: <strong>{effectivePulangMulai}</strong> s/d <strong>{jamPresensi.pulangAkhir} WITA</strong></span>
                </div>
              </div>
            )}

            {/* Auto-Checkout (Lupa Checkout) Warning Banner */}
            {dailyState?.lastAutoCheckout && (
              <div className="neu-inset border border-amber-500/30 rounded-xl p-3 sm:p-4 mb-3 sm:mb-4 space-y-1">
                <div className="flex items-center gap-2 text-amber-800 dark:text-amber-300 font-bold text-sm">
                  <i className="fa-solid fa-triangle-exclamation text-base shrink-0 text-[#D97706] dark:text-amber-400"></i>
                  <span>{(dailyState.lastAutoCheckout.status_verifikasi === 'Pulang Cepat' || dailyState.lastAutoCheckout.jenis_presensi === 'Pulang Cepat') ? 'Peringatan Presensi: Tercatat Pulang Cepat' : 'Peringatan Presensi: Tercatat Lupa Checkout'}</span>
                </div>
                <div className="pl-6 text-xs text-amber-800 dark:text-amber-300/90">
                  {(dailyState.lastAutoCheckout.status_verifikasi === 'Pulang Cepat' || dailyState.lastAutoCheckout.jenis_presensi === 'Pulang Cepat') ? (
                    <>Anda tercatat tidak melakukan presensi pulang pada tanggal {dailyState.lastAutoCheckout.timestamp ? dailyState.lastAutoCheckout.timestamp.substring(0, 10) : 'sebelumnya'}. Sistem telah menandai status presensi Anda sebagai <span className="font-bold">Pulang Cepat</span>.</>
                  ) : (
                    <>Anda tercatat tidak melakukan presensi pulang pada tanggal {dailyState.lastAutoCheckout.timestamp ? dailyState.lastAutoCheckout.timestamp.substring(0, 10) : 'sebelumnya'}. Sistem telah menandai status presensi Anda sebagai <span className="font-bold">Lupa Checkout</span>.</>
                  )}
                </div>
              </div>
            )}

            {/* Rejection Alert — Presensi Datang Ditolak */}
            {dailyState?.presensiDatangDitolak && (
              <div className="neu-inset border border-rose-500/30 rounded-xl p-3 sm:p-4 mb-3 sm:mb-4 space-y-2">
                <div className="flex items-center gap-2 text-rose-700 dark:text-rose-400 font-bold text-sm">
                  <i className="fa-solid fa-circle-xmark text-base shrink-0"></i>
                  <span>Presensi Datang Anda Ditolak oleh Admin</span>
                </div>
                {(dailyState.presensiDatangDitolak.catatan_admin || dailyState.presensiDatangDitolak.alasan_penolakan) && (
                  <div className="pl-6 text-xs text-rose-700 dark:text-rose-300/90 italic leading-relaxed">
                    <span className="font-semibold not-italic">Alasan: </span>
                    {dailyState.presensiDatangDitolak.catatan_admin || dailyState.presensiDatangDitolak.alasan_penolakan}
                  </div>
                )}
                <div className="pl-6 text-xs text-rose-700 dark:text-rose-400 font-semibold">
                  <i className="fa-solid fa-rotate-right mr-1"></i> Silakan isi ulang presensi datang Anda di bawah.
                </div>
              </div>
            )}

            {/* Rejection Alert — Presensi Pulang Ditolak */}
            {dailyState?.presensiPulangDitolak && (
              <div className="neu-inset border border-rose-500/30 rounded-xl p-3 sm:p-4 mb-3 sm:mb-4 space-y-2">
                <div className="flex items-center gap-2 text-rose-700 dark:text-rose-400 font-bold text-sm">
                  <i className="fa-solid fa-circle-xmark text-base shrink-0"></i>
                  <span>Presensi Pulang Anda Ditolak oleh Admin</span>
                </div>
                {(dailyState.presensiPulangDitolak.catatan_admin || dailyState.presensiPulangDitolak.alasan_penolakan) && (
                  <div className="pl-6 text-xs text-rose-700 dark:text-rose-300/90 italic leading-relaxed">
                    <span className="font-semibold not-italic">Alasan: </span>
                    {dailyState.presensiPulangDitolak.catatan_admin || dailyState.presensiPulangDitolak.alasan_penolakan}
                  </div>
                )}
                <div className="pl-6 text-xs text-rose-700 dark:text-rose-400 font-semibold">
                  <i className="fa-solid fa-rotate-right mr-1"></i> Silakan isi ulang presensi pulang Anda di bawah.
                </div>
              </div>
            )}
            
            {/* Status Izin/Sakit Banner */}
            {dailyState?.isIzinSakit && (
              <div className="neu-inset border border-amber-500/30 rounded-2xl p-3 sm:p-5 mb-3 sm:mb-4 space-y-2">
                <div className="flex items-center gap-2.5 text-amber-800 dark:text-amber-300 font-bold text-sm">
                  <i className="fa-solid fa-bed text-base shrink-0 text-[#D97706] dark:text-amber-400"></i>
                  <span>Status Kehadiran Hari Ini: {dailyState.presensiDatang?.detail_izin || dailyState.presensiDatang?.jenis_presensi || dailyState.activeLeaveRecord?.detail_izin || 'Izin / Sakit'}</span>
                </div>
                <div className="pl-6 text-xs text-amber-800 dark:text-amber-300/90 leading-relaxed">
                  {dailyState.lockedReason || 'Anda sedang Izin/Sakit hari ini. Tidak perlu melakukan presensi pulang, piket, atau mengisi jurnal kegiatan.'}
                </div>
                <div className="pl-6 pt-1 flex items-center gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-500/15 text-amber-900 dark:text-amber-200">
                    <i className="fa-solid fa-circle-info text-[10px]"></i>
                    Status: {dailyState.presensiDatang?.status_verifikasi || dailyState.activeLeaveRecord?.status_verifikasi || 'Menunggu'}
                  </span>
                </div>
                {(() => {
                  const proofUrl = dailyState.presensiDatang?.link_bukti || dailyState.activeLeaveRecord?.link_bukti;
                  if (!proofUrl) return null;
                  if (proofUrl === 'pending:uploading') {
                    return (
                      <div className="pl-6 pt-1 text-xs">
                        <span className="inline-flex items-center gap-1.5 text-amber-700 dark:text-amber-300 font-semibold bg-amber-500/15 px-2.5 py-1 rounded-lg">
                          <i className="fa-solid fa-cloud-arrow-up animate-pulse text-[#D97706] dark:text-amber-400"></i> Dokumen bukti sedang diunggah ke Google Drive...
                        </span>
                      </div>
                    );
                  }
                  if (proofUrl === 'gagal_upload') {
                    return (
                      <div className="pl-6 pt-1 text-xs">
                        <span className="inline-flex items-center gap-1.5 text-rose-700 dark:text-rose-300 font-semibold bg-rose-500/15 px-2.5 py-1 rounded-lg">
                          <i className="fa-solid fa-triangle-exclamation text-rose-500"></i> Dokumen bukti tersimpan lokal (akan diunggah ulang otomatis)
                        </span>
                      </div>
                    );
                  }
                  return (
                    <div className="pl-6 pt-1 text-xs">
                      <a
                        href={proofUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 text-[#0F766E] dark:text-teal-300 font-bold bg-teal-500/15 px-2.5 py-1 rounded-lg hover:underline transition"
                      >
                        <i className="fa-solid fa-file-circle-check text-[#0F766E] dark:text-teal-400"></i> Dokumen Berhasil Terunggah (Buka Dokumen)
                      </a>
                    </div>
                  );
                })()}
              </div>
            )}
            
<form onSubmit={handlePresensiSubmit} className={`space-y-3 sm:space-y-4 ${dailyState?.isLibur || dailyState?.isIzinSakit ? 'opacity-50 pointer-events-none' : ''}`}>
                <div className="grid grid-cols-2 gap-2 sm:gap-3">
                    <div>
                        <label className="block text-[11px] font-bold text-[#0F172A] dark:text-[#F1F5F9] mb-1.5 ml-1">Tipe Absen</label>
                        <select 
                          value={tipeAbsen} 
                          onChange={e => handleTipeAbsenChange(e.target.value)} 
                          required 
                          className="w-full px-3 py-3 text-sm rounded-xl input-premium font-bold text-[#0F766E] dark:text-teal-300"
                        >
                            <option value="Datang" disabled={!!dailyState?.presensiDatang && !dailyState?.presensiDatangDitolak}>DATANG</option>
                            <option value="Pulang" disabled={!dailyState?.presensiDatang || (!!dailyState?.presensiPulang && !dailyState?.presensiPulangDitolak)}>PULANG</option>
                        </select>
                    </div>
                    <div>
                        <label className="block text-[11px] font-bold text-[#0F172A] dark:text-[#F1F5F9] mb-1.5 ml-1">Kondisi / Sifat</label>
                        <select 
                          value={jenisPresensi} 
                          onChange={e => togglePresensiFields(e.target.value)} 
                          disabled={isJenisDropdownDisabled} 
                          required 
                          className="w-full px-3 py-3 text-sm rounded-xl input-premium disabled:opacity-50 text-[#0F172A] dark:text-[#F1F5F9]"
                        >
                            {/* R1: Integrated Sakit/Izin/Dinas Luar for Pulang */}
                            <option value="Sekolah">Hadir di Sekolah</option>
                            <option value="Dinas Luar">Dinas Luar</option>
                            <option value="Izin">Izin / Sakit</option>
                            {tipeAbsen === 'Datang' && <option value="Izin Terlambat">Izin Terlambat</option>}
                            {tipeAbsen === 'Datang' && <option value="Terlambat">Terlambat</option>}
                        </select>
                    </div>
                </div>

                {isDatangPastBatas && !dailyState?.presensiDatang && (
                  <div className="neu-inset border border-amber-500/30 p-3 rounded-xl text-xs text-amber-800 dark:text-amber-300 flex items-start gap-2">
                    <i className="fa-solid fa-clock text-[#D97706] dark:text-amber-400 text-sm mt-0.5 shrink-0"></i>
                    <div>
                      <div className="font-bold">
                        Melewati Batas Jam Datang ({jamPresensi.datangBatas} WITA)
                      </div>
                      <div className="text-[11px] opacity-90">
                        Presensi datang tetap dapat dikirim dan akan otomatis terhitung sebagai keterlambatan (<span className="font-num font-semibold">±{estimatedLateMinutes} menit</span>).
                      </div>
                    </div>
                  </div>
                )}

                {tipeAbsen === 'Pulang' && (
                  <div className="neu-inset border border-teal-500/25 p-3 rounded-xl text-xs text-[#0F766E] dark:text-teal-300 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <i className="fa-regular fa-clock text-[#0F766E] dark:text-teal-400 text-sm"></i>
                      <div>
                        <div className="font-bold">
                          {getWitaDayName(new Date()) === 'Jumat'
                            ? `Jadwal Pulang Khusus Jumat: ${jamPresensi.pulangJumat || jamPresensi.pulangMulai} - ${jamPresensi.pulangAkhir} WITA`
                            : `Jadwal Pulang Hari Ini: ${jamPresensi.pulangMulai} - ${jamPresensi.pulangAkhir} WITA`}
                        </div>
                        <div className="text-[10px] text-[#475569] dark:text-[#94A3B8]">
                          {getWitaDayName(new Date()) === 'Jumat'
                            ? 'Ketentuan jam buka presensi pulang hari Jumat diterapkan otomatis.'
                            : 'Presensi pulang dibuka sesuai jam operasional sekolah.'}
                        </div>
                      </div>
                    </div>
                    {getWitaDayName(new Date()) === 'Jumat' && (
                      <span className="bg-[#0F766E] text-white text-[10px] font-bold px-2.5 py-1 rounded-full shrink-0">
                        Hari Jumat
                      </span>
                    )}
                  </div>
                )}

                {isPulangLocked && (
                   <div className="neu-inset border border-amber-500/30 text-amber-800 dark:text-amber-300 p-3 rounded-xl text-[11px] font-bold">
                     <i className="fa-solid fa-triangle-exclamation mr-1"></i> {dailyState.lockedReason}
                   </div>
                )}

                {tipeAbsen === 'Pulang' && dailyState?.canPresensiPulang && isPulangBeforeTime && !isPulangLocked && (
                   <div className="neu-inset border border-amber-500/30 text-amber-800 dark:text-amber-300 p-3 rounded-xl text-[11px] font-bold flex items-center gap-2">
                     <i className="fa-regular fa-clock text-[#D97706] dark:text-amber-400 shrink-0"></i>
                     <span>Semua tugas hari ini telah selesai. Presensi Pulang baru dibuka pukul {effectivePulangMulai} WITA{isJumatToday ? ' (Jadwal Khusus Hari Jumat)' : ''}.</span>
                   </div>
                )}
                
                {jenisPresensi === 'Izin' && tipeAbsen === 'Datang' && (
                  <div id="row-detail-izin" className="fade-in space-y-4">
                      <div>
                          <label className="block text-[11px] font-bold text-[#0F172A] dark:text-[#F1F5F9] mb-1.5 ml-1">Kategori Detail</label>
                          <select value={detailIzin} onChange={e => { const val = e.target.value; setDetailIzin(val); saveDraft({ jenisPresensi: 'Izin', detailIzin: val }); }} className="w-full px-3 py-3 text-sm rounded-xl input-premium text-[#0F172A] dark:text-[#F1F5F9]">
                            <option value="Sakit">Sakit</option>
                            <option value="Izin Pribadi">Izin Pribadi</option>
                            <option value="Izin Khusus">Izin Khusus</option>
                          </select>
                      </div>

                      {/* Durasi & Tanggal Izin / Sakit */}
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3 neu-inset p-3 sm:p-3.5 rounded-2xl">
                        <div>
                          <label className="block text-[11px] font-bold text-[#0F172A] dark:text-[#F1F5F9] mb-1 ml-1">
                            Durasi (Hari)
                          </label>
                          <input
                            type="number"
                            min="1"
                            max="60"
                            value={durasiHari}
                            onChange={e => handleDurasiChange(parseInt(e.target.value, 10) || 1)}
                            className="w-full px-3 py-2 text-sm rounded-xl input-premium font-num text-[#0F172A] dark:text-[#F1F5F9]"
                            required
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-[#0F172A] dark:text-[#F1F5F9] mb-1 ml-1">
                            Tanggal Mulai
                          </label>
                          <input
                            type="date"
                            value={tanggalMulai}
                            onChange={e => handleTanggalMulaiChange(e.target.value)}
                            className="w-full px-3 py-2 text-sm rounded-xl input-premium font-num text-[#0F172A] dark:text-[#F1F5F9]"
                            required
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-[#0F172A] dark:text-[#F1F5F9] mb-1 ml-1">
                            Tanggal Selesai
                          </label>
                          <input
                            type="date"
                            value={tanggalSelesai}
                            min={tanggalMulai}
                            onChange={e => handleTanggalSelesaiChange(e.target.value)}
                            className="w-full px-3 py-2 text-sm rounded-xl input-premium font-num text-[#0F172A] dark:text-[#F1F5F9]"
                            required
                          />
                        </div>
                      </div>

                      {/* Informational Badge for Admin Approval Requirement */}
                      {memerlukanPersetujuanAdmin ? (
                        <div className={`p-3 rounded-xl neu-inset border flex items-center gap-2.5 text-xs font-semibold ${
                          detailIzin === 'Sakit'
                            ? 'border-rose-500/30 text-rose-800 dark:text-rose-200'
                            : 'border-amber-500/30 text-amber-800 dark:text-amber-200'
                        }`}>
                          <i className={`fa-solid fa-triangle-exclamation text-base shrink-0 ${detailIzin === 'Sakit' ? 'text-rose-500' : 'text-amber-500'}`}></i>
                          <div>
                            <div className="font-bold">
                              {detailIzin === 'Sakit' ? 'Sakit ≥ 3 Hari: Perlu Persetujuan Admin' : 'Izin > 3 Hari: Perlu Persetujuan Admin'}
                            </div>
                            <div className="text-[11px] font-normal opacity-90">
                              {detailIzin === 'Sakit'
                                ? 'Pengajuan sakit selama 3 hari atau lebih wajib melampirkan surat dokter dan disetujui Admin.'
                                : 'Pengajuan izin lebih dari 3 hari tergolong izin jangka panjang dan wajib disetujui Admin.'}
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="p-2.5 rounded-xl neu-inset border border-sky-500/25 text-xs text-sky-800 dark:text-sky-300 flex items-center gap-2 font-medium">
                          <i className="fa-solid fa-circle-info text-sky-600 dark:text-sky-400"></i>
                          <span>Pengajuan {detailIzin} selama {durasiHari} hari.</span>
                        </div>
                      )}
                      
                      <div className="neu-inset border border-amber-500/25 p-3 sm:p-4 rounded-2xl">
                          <label className="block text-[11px] font-bold text-[#0F172A] dark:text-[#F1F5F9] mb-2 flex justify-between items-center">
                              <span><i className="fa-solid fa-pen mr-1 text-[#D97706] dark:text-amber-400"></i> Penjelasan Detail</span>
                              <span className="text-[9px] text-rose-600 dark:text-rose-400 uppercase tracking-wide">Wajib Minimal</span>
                          </label>
                          <textarea 
                            value={keterangan}
                            onChange={e => { setKeterangan(e.target.value); saveDraft({ keterangan: e.target.value }); }}
                            rows={3} 
                            required
                            className="neu-input w-full px-3 py-2.5 text-sm rounded-xl text-[#0F172A] dark:text-[#F1F5F9] resize-none" 
                            placeholder="Jelaskan secara lengkap..."
                          ></textarea>
                      </div>

                  </div>
                )}

                {(jenisPresensi === 'Izin Terlambat' || jenisPresensi === 'Terlambat') && tipeAbsen === 'Datang' && (
                  <div id="row-keterangan-terlambat" className="fade-in space-y-2 neu-inset border border-amber-500/25 p-3 sm:p-4 rounded-2xl">
                    <label className="block text-[11px] font-bold text-[#0F172A] dark:text-[#F1F5F9] flex justify-between items-center">
                      <span><i className="fa-solid fa-clock mr-1 text-[#D97706] dark:text-amber-400"></i> Alasan Keterlambatan (Opsional)</span>
                      <span className="text-[10px] text-[#D97706] dark:text-amber-400 font-medium">Menunggu Verifikasi Admin</span>
                    </label>
                    <textarea 
                      value={keterangan}
                      onChange={e => setKeterangan(e.target.value)}
                      rows={2} 
                      className="neu-input w-full px-3 py-2 text-sm rounded-xl text-[#0F172A] dark:text-[#F1F5F9] resize-none" 
                      placeholder="Tuliskan keterangan/alasan keterlambatan jika diperlukan..."
                    ></textarea>
                  </div>
                )}

                {/* File upload for Izin / Sakit */}
                {!isSelfieRequired && (
                  <div id="row-file-izin" className="fade-in pt-1 space-y-2">
                      <label className="block text-[11px] font-bold text-red-500 dark:text-red-400 mb-1.5 ml-1">
                        <i className="fa-solid fa-asterisk"></i> Wajib Upload {requiredDocName}
                      </label>
                      <input 
                        ref={fileInputRef}
                        type="file" 
                        accept="image/*,.pdf,.doc,.docx,.odt,.rtf,.txt,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.oasis.opendocument.text,application/rtf,text/plain" 
                        onChange={async (e) => {
                          const selected = e.target.files ? e.target.files[0] : null;
                          if (!selected) {
                            return;
                          }
                          const validation = validatePresensiFile(selected);
                          if (!validation.valid) {
                            showToast(
                              'File Tidak Sesuai',
                              validation.error || 'Format berkas tidak valid untuk surat izin/sakit.',
                              'error'
                            );
                            if (fileInputRef.current) fileInputRef.current.value = '';
                            setFile(null);
                            setPhotoPreviewUrl(null);
                            await clearPresensiFileDraft();
                            return;
                          }
                          setFile(selected);
                          setPhotoPreviewUrl(null);
                          if (selected) {
                            saveDraft({ jenisPresensi: 'Izin', detailIzin });
                            await savePresensiFileDraft(selected);
                          } else {
                            await clearPresensiFileDraft();
                          }
                        }} 
                        required={!file} 
                        className="w-full px-3 py-2 text-sm rounded-xl input-premium text-[#0F172A] dark:text-[#F1F5F9]" 
                      />
                      {file && (
                        <div className="p-3 sm:p-3.5 rounded-2xl neu-inset border border-teal-500/25 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 transition-all">
                          <div className="flex items-center gap-2.5 text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9] min-w-0 flex-1">
                            <i className="fa-solid fa-file-circle-check text-[#0F766E] dark:text-teal-400 text-lg shrink-0"></i>
                            <div className="min-w-0 flex-1">
                              <div className="font-bold flex flex-wrap items-center gap-1.5">
                                {/* File surat izin terpasang */}
                                <span>File {requiredDocName} terpasang</span>
                                <span className="text-[10px] font-normal px-2 py-0.5 rounded-full bg-teal-500/15 text-[#0F766E] dark:text-teal-300">
                                  Valid
                                </span>
                              </div>
                              <div className="text-[11px] text-[#475569] dark:text-[#94A3B8] font-normal break-words">
                                {file.name} ({(file.size / 1024).toFixed(0)} KB) • Tujuan: SIPJAM/Presensi_Guru/{normalizeDriveTeacherFolder(user?.nama || 'Guru')}
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={async () => {
                              const result = await Swal.fire({
                                title: 'Ganti Surat Izin?',
                                text: `Hapus file ${file.name} dan pilih dokumen lain?`,
                                icon: 'question',
                                showCancelButton: true,
                                confirmButtonColor: '#0F766E',
                                cancelButtonColor: '#6B7280',
                                confirmButtonText: 'Ya, Ganti',
                                cancelButtonText: 'Batal',
                              });
                              if (result.isConfirmed) {
                                setFile(null);
                                setPhotoPreviewUrl(null);
                                if (fileInputRef.current) fileInputRef.current.value = '';
                                await clearPresensiFileDraft();
                              }
                            }}
                            className="neu-btn px-3 py-2 min-h-[40px] text-[11px] font-bold text-rose-600 dark:text-rose-400 rounded-xl transition shrink-0"
                          >
                            Ganti File
                          </button>
                        </div>
                      )}
                  </div>
                )}

                {/* Camera Selfie Capture for Datang and Pulang */}
                {isSelfieRequired && (
                  <div id="row-camera-selfie" className="fade-in pt-1 space-y-2">
                    <label className="block text-[11px] font-bold text-[#0F172A] dark:text-[#F1F5F9] ml-1 flex items-center justify-between">
                      <span className="flex items-center gap-1.5">
                        <i className="fa-solid fa-camera text-[#0F766E] dark:text-teal-400"></i>
                        {tipeAbsen === 'Pulang' 
                          ? (jenisPresensi === 'Dinas Luar' ? 'Foto Lokasi Presensi Pulang Dinas Luar (Wajib)' : 'Foto Kamera Langsung Presensi Pulang (Wajib)') 
                          : (jenisPresensi === 'Dinas Luar' ? 'Foto Lokasi Dinas Luar (Wajib dengan Watermark)' : 'Foto Selfie Kehadiran (Wajib dengan Watermark)')}
                      </span>
                      <span className="text-[10px] text-[#0F766E] dark:text-teal-400 font-semibold">
                        {file ? '✓ Foto Terpasang' : 'Kamera Aktif'}
                      </span>
                    </label>

                    <CameraSelfieCapture
                      key={`camera-presensi-${tipeAbsen}`}
                      orientation="portrait"
                      initialFacingMode="environment"
                      initialCoordinates={userCoords}
                      existingPhotoUrl={photoPreviewUrl}
                      onPhotoConfirmed={(capturedFile: File, previewUrl: string, coords?: WatermarkCoordinates | null, locName?: string | null) => {
                        setFile(capturedFile);
                        setPhotoPreviewUrl(previewUrl);
                        if (coords && typeof coords.latitude === 'number' && typeof coords.longitude === 'number') {
                          setUserCoords(coords);
                          const jarak = getDistanceFromLatLonInM(coords.latitude, coords.longitude, gpsConfig.lat, gpsConfig.lng);
                          setJarakAktual(jarak);
                          if (locName) {
                            setLokasi(`${locName} (GPS: ${coords.latitude.toFixed(5)}, ${coords.longitude.toFixed(5)})`);
                          } else {
                            setLokasi(`GPS: ${coords.latitude.toFixed(5)}, ${coords.longitude.toFixed(5)}`);
                          }
                        }
                      }}
                      onRetake={() => {
                        setFile(null);
                        setPhotoPreviewUrl(null);
                      }}
                    />

                    {file && (
                      <div className="p-3 rounded-xl neu-inset border border-teal-500/25 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 transition-all">
                        <div className="flex items-center gap-2 text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9] min-w-0 flex-1">
                          <i className="fa-solid fa-circle-check text-[#0F766E] dark:text-teal-400 text-base shrink-0"></i>
                          <div className="min-w-0 flex-1">
                            <div>{jenisPresensi === 'Dinas Luar' ? 'Foto lokasi siap digunakan' : 'Foto selfie siap digunakan'}</div>
                            <div className="text-[10px] text-[#475569] dark:text-[#94A3B8] font-normal truncate">
                              {file.name} ({(file.size / 1024).toFixed(0)} KB)
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={async () => {
                            const result = await Swal.fire({
                              title: 'Ganti Foto?',
                              text: jenisPresensi === 'Dinas Luar' 
                                ? 'Foto lokasi yang telah diambil akan dihapus dan kamera dibuka kembali.' 
                                : 'Foto selfie yang telah diambil akan dihapus dan kamera dibuka kembali.',
                              icon: 'warning',
                              showCancelButton: true,
                              confirmButtonColor: '#DC2626',
                              cancelButtonColor: '#6B7280',
                              confirmButtonText: 'Ya, Ganti',
                              cancelButtonText: 'Batal',
                            });
                            if (result.isConfirmed) {
                              setFile(null);
                              setPhotoPreviewUrl(null);
                            }
                          }}
                          className="neu-btn px-3 py-2 min-h-[40px] text-[11px] font-bold text-rose-600 dark:text-rose-400 rounded-xl transition shrink-0"
                        >
                          Ganti Foto
                        </button>
                      </div>
                    )}
                  </div>
                )}

                <div id="row-tempat" className="fade-in pt-1">
                    <div className="flex items-center justify-between mb-1.5 ml-1 gap-2">
                        <label htmlFor="guru-presensi-lokasi" className="text-[11px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">Titik Lokasi (Tempat)</label>
                        <button
                          type="button"
                          onClick={() => fetchLocation(gpsConfig)}
                          className="neu-btn px-2.5 py-1 min-h-[34px] rounded-xl text-[10px] font-bold text-[#0F766E] dark:text-teal-400 inline-flex items-center gap-1"
                        >
                          <i className="fa-solid fa-location-crosshairs"></i> Refresh API
                        </button>
                    </div>
                    <input id="guru-presensi-lokasi" type="text" value={lokasi} readOnly className="w-full px-3 py-2 text-sm rounded-xl input-premium text-[#0F172A] dark:text-[#F1F5F9] cursor-not-allowed" />
                    {jarakAktual !== null && jenisPresensi === 'Sekolah' && (
                      <div className={`text-[10px] font-num mt-1 ml-1 font-bold ${jarakAktual <= gpsConfig.radius ? 'text-[#0F766E] dark:text-teal-400' : 'text-rose-600 dark:text-rose-400'}`}>
                        <i className={`fa-solid ${jarakAktual <= gpsConfig.radius ? 'fa-check-circle' : 'fa-triangle-exclamation'} mr-1`}></i> 
                        Jarak Anda: {jarakAktual} m (Batas: {gpsConfig.radius} m)
                      </div>
                    )}
                </div>

                {/* Indikator Progres Pengunggahan Dokumen */}
                {uploadProgress.active && (
                  <div className="p-3 sm:p-4 rounded-2xl neu-inset border border-teal-500/25 space-y-2 fade-in">
                    <div className="flex items-center justify-between text-xs font-bold text-[#0F766E] dark:text-teal-300">
                      <span className="flex items-center gap-2">
                        <i className="fa-solid fa-cloud-arrow-up text-[#0F766E] dark:text-teal-400 animate-pulse text-sm"></i>
                        <span>{uploadProgress.status}</span>
                      </span>
                      <span className="font-mono font-num text-xs px-2 py-0.5 rounded-md bg-teal-500/15 text-[#0F766E] dark:text-teal-200">
                        {uploadProgress.percent}%
                      </span>
                    </div>
                    <div className="w-full h-2.5 neu-inset rounded-full overflow-hidden p-0.5">
                      <div 
                        className="h-full bg-[#0F766E] dark:bg-teal-400 rounded-full transition-all duration-300 ease-out"
                        style={{ width: `${uploadProgress.percent}%` }}
                      ></div>
                    </div>
                    <div className="text-[10px] text-[#475569] dark:text-[#94A3B8] text-right">
                      Mohon tidak menutup aplikasi saat pengunggahan berkas berlangsung
                    </div>
                  </div>
                )}

                <div className="pt-2">
                    <button 
                      type="submit" 
                      disabled={loading || isPulangLocked || dailyState?.isLibur} 
                      className="clay-btn clay-btn-primary btn-click w-full text-white font-bold py-2.5 sm:py-3.5 rounded-2xl text-sm flex items-center justify-center gap-2 disabled:opacity-50"
                    >
                        {loading ? (uploadProgress.active ? `Mengunggah Dokumen (${uploadProgress.percent}%)...` : (isSelfieRequired ? 'Menyimpan Presensi...' : 'Menyimpan & Mengunggah File...')) : isPulangLocked ? 'Terkunci' : <><i className="fa-solid fa-paper-plane"></i> Kirim Presensi</>}
                    </button>
                </div>
            </form>
        </div>
      </div>

      {/* Sub-Tab 2: Riwayat Kehadiran & Status Izin (lazy-mounted to avoid idle REST queries & duplicate channels) */}
      {activeTab === 'riwayat' && (
        <div
          id="panel-riwayat"
          role="tabpanel"
          aria-labelledby="tab-riwayat"
          className="block"
        >
          <HistoryView
            user={user}
            initialTab="presensi"
            onlyTab="presensi"
            hideTabSwitch={true}
            hideSectionWrapper={true}
          />
        </div>
      )}
    </section>
  );
}

