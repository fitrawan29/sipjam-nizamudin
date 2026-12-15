'use client';

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { supabase } from '@/lib/supabaseClient';
import Swal from 'sweetalert2';
import ClayCard from './ClayCard';
import ClayButton from './ClayButton';
import NeuTabs from '@/components/neu/NeuTabs';
import { showToast } from '@/lib/toast';
import { formatDateWita, formatTimestampWita, getWitaDateStr } from '@/lib/wita';
import {
  buildAbsensiRowsFromIzin,
  filterKolaborasiIzin,
  filterKolaborasiTopics,
  isOrangTuaRole,
  normalizeAttendanceStatus,
  summarizeAbsensi,
  summarizeNilai,
  validateIzinPayload,
} from '@/lib/kolaborasiSync';
import { uploadToDrive, validatePresensiFile } from '@/lib/driveUpload';
import { AppUser } from '@/types/user';

interface StudentOption {
  id: string;
  nama_siswa: string;
  nisn: string;
  kelas: string;
  hubungan?: string;
}

interface TopikItem {
  id: string;
  sekolah_id: string;
  siswa_id: string;
  kelas: string;
  judul: string;
  kategori: string;
  dibuat_oleh_id: string | null;
  dibuat_oleh_nama: string;
  dibuat_oleh_role: string;
  status: string;
  last_message_at: string;
  created_at: string;
}

interface PesanItem {
  id: string;
  topik_id: string;
  pengirim_id: string | null;
  pengirim_nama: string;
  pengirim_role: string;
  isi: string;
  lampiran_url: string | null;
  created_at: string;
}

interface IzinItem {
  id: string;
  sekolah_id: string;
  siswa_id: string;
  nisn: string | null;
  nama_siswa: string;
  kelas: string;
  orang_tua_id: string | null;
  orang_tua_nama: string;
  tanggal_mulai: string;
  tanggal_selesai: string;
  jenis: string;
  alasan: string;
  lampiran_url: string | null;
  status: string;
  catatan_guru: string | null;
  diproses_oleh: string | null;
  diproses_at: string | null;
  created_at: string;
}

function getAttendanceBadgeClasses(status?: string | null): string {
  const norm = normalizeAttendanceStatus(status);
  switch (norm) {
    case 'Hadir':
      return 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300';
    case 'Sakit':
      return 'bg-amber-500/15 text-amber-800 dark:text-amber-300';
    case 'Izin':
      return 'bg-sky-500/15 text-sky-800 dark:text-sky-300';
    case 'Alpa':
      return 'bg-rose-500/15 text-rose-800 dark:text-rose-300';
    default:
      return 'bg-slate-500/15 text-slate-700 dark:text-slate-300';
  }
}

function formatGateStatus(status?: string | null): string {
  const s = (status || '').trim().toLowerCase();
  if (s === 'datang' || s === 'masuk') return 'Datang';
  if (s === 'pulang' || s === 'keluar') return 'Pulang';
  if (s === 'terlambat') return 'Terlambat';
  return status ? status.charAt(0).toUpperCase() + status.slice(1) : '-';
}

export default function KolaborasiOrtuView({ user }: { user: AppUser }) {
  const isOrtu = isOrangTuaRole(user?.role);
  const sekolahId = user?.sekolah_id || 'a0000000-0000-0000-0000-000000000001';

  const [activeTab, setActiveTab] = useState<'diskusi' | 'monitoring' | 'izin'>('diskusi');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [students, setStudents] = useState<StudentOption[]>([]);
  const [selectedSiswaId, setSelectedSiswaId] = useState<string>('');
  const [filterKelas, setFilterKelas] = useState<string>('ALL');

  // Diskusi state
  const [topics, setTopics] = useState<TopikItem[]>([]);
  const [selectedTopicId, setSelectedTopicId] = useState<string | null>(null);
  const [topicSearch, setTopicSearch] = useState('');
  const [topicStatusFilter, setTopicStatusFilter] = useState<'ALL' | 'Terbuka' | 'Selesai'>('ALL');
  const [messages, setMessages] = useState<PesanItem[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [sendingReply, setSendingReply] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  // Create Topic React Modal state (replaces raw HTML Swal)
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [modalSiswaSearch, setModalSiswaSearch] = useState('');
  const [modalSiswaId, setModalSiswaId] = useState('');
  const [modalKategori, setModalKategori] = useState<'Akademik' | 'Kehadiran' | 'Perilaku & BK' | 'Umum'>('Akademik');
  const [modalJudul, setModalJudul] = useState('');
  const [modalIsi, setModalIsi] = useState('');
  const [creatingTopic, setCreatingTopic] = useState(false);

  // Monitoring state
  const [absensiRows, setAbsensiRows] = useState<any[]>([]);
  const [presensiGerbangRows, setPresensiGerbangRows] = useState<any[]>([]);
  const [nilaiRows, setNilaiRows] = useState<any[]>([]);
  const [loadingMonitor, setLoadingMonitor] = useState(false);
  const [monitorError, setMonitorError] = useState<string | null>(null);

  // Izin state
  const [izinList, setIzinList] = useState<IzinItem[]>([]);
  const [izinStatusFilter, setIzinStatusFilter] = useState<'ALL' | 'Menunggu' | 'Disetujui' | 'Ditolak'>('ALL');
  const [izinSiswaId, setIzinSiswaId] = useState<string>('');
  const [izinJenis, setIzinJenis] = useState<'Izin' | 'Sakit'>('Izin');
  const [izinMulai, setIzinMulai] = useState(getWitaDateStr());
  const [izinSelesai, setIzinSelesai] = useState(getWitaDateStr());
  const [izinAlasan, setIzinAlasan] = useState('');
  const [izinLampiran, setIzinLampiran] = useState('');
  const [uploadingLampiran, setUploadingLampiran] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [submittingIzin, setSubmittingIzin] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const monitorCacheRef = useRef<
    Map<string, { ts: number; absensi: any[]; gerbang: any[]; nilai: any[] }>
  >(new Map());
  const lastTopicsFetchRef = useRef<number>(0);
  const lastManualRefreshRef = useRef<number>(0);

  const selectedStudent = useMemo(
    () => students.find((s) => s.id === selectedSiswaId) || null,
    [students, selectedSiswaId]
  );

  const kelasOptions = useMemo(() => {
    const set = new Set(students.map((s) => s.kelas).filter(Boolean));
    return Array.from(set).sort();
  }, [students]);

  const studentMap = useMemo(() => {
    const map: Record<string, StudentOption> = {};
    students.forEach((s) => {
      map[s.id] = s;
    });
    return map;
  }, [students]);

  const studentNameLookup = useMemo(() => {
    const map: Record<string, string> = {};
    students.forEach((s) => {
      map[s.id] = s.nama_siswa;
    });
    return map;
  }, [students]);

  // 1. Load linked students (for Orang Tua) or all school students (for Guru/BK/Admin)
  const loadStudents = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      if (isOrtu) {
        const { data: links, error: linkErr } = await supabase
          .from('orang_tua_siswa')
          .select('siswa_id, hubungan')
          .eq('sekolah_id', sekolahId)
          .eq('user_id', user.id);

        if (linkErr) throw linkErr;

        const ids = (links || []).map((l: any) => l.siswa_id).filter(Boolean);
        if (ids.length === 0) {
          setStudents([]);
          setSelectedSiswaId('');
          setIzinSiswaId('');
          return;
        }
        const hubMap: Record<string, string> = {};
        (links || []).forEach((l: any) => {
          hubMap[l.siswa_id] = l.hubungan;
        });

        const { data: siswaRows, error: siswaErr } = await supabase
          .from('data_siswa')
          .select('id, nama_siswa, nisn, kelas')
          .in('id', ids)
          .order('nama_siswa');

        if (siswaErr) throw siswaErr;

        const mapped: StudentOption[] = (siswaRows || []).map((s: any) => ({
          id: s.id,
          nama_siswa: s.nama_siswa || '-',
          nisn: s.nisn || '-',
          kelas: s.kelas || '-',
          hubungan: hubMap[s.id] || 'Orang Tua',
        }));
        setStudents(mapped);
        if (mapped.length > 0) {
          setSelectedSiswaId((prev) => (prev && mapped.some((s) => s.id === prev) ? prev : mapped[0].id));
          setIzinSiswaId((prev) => (prev && mapped.some((s) => s.id === prev) ? prev : mapped[0].id));
        }
      } else {
        const { data: siswaRows, error: siswaErr } = await supabase
          .from('data_siswa')
          .select('id, nama_siswa, nisn, kelas')
          .eq('sekolah_id', sekolahId)
          .order('kelas')
          .order('nama_siswa');

        if (siswaErr) throw siswaErr;

        const mapped: StudentOption[] = (siswaRows || []).map((s: any) => ({
          id: s.id,
          nama_siswa: s.nama_siswa || '-',
          nisn: s.nisn || '-',
          kelas: s.kelas || '-',
        }));
        setStudents(mapped);
        // For Guru/BK/Admin, keep default selectedSiswaId = '' (Semua Siswa) so all topics & leave requests are immediately visible
      }
    } catch (err: any) {
      console.error('[KolaborasiOrtuView] loadStudents error:', err);
      setLoadError(err?.message || 'Gagal memuat data siswa.');
    } finally {
      setLoading(false);
    }
  }, [isOrtu, sekolahId, user?.id]);

  // 2. Load topics & izin list (parallel, explicit column projection, bounded limits)
  const loadTopicsAndIzin = useCallback(async () => {
    if (isOrtu && students.length === 0) {
      setTopics([]);
      setIzinList([]);
      return;
    }
    const allowedIds = isOrtu ? students.map((s) => s.id) : null;

    try {
      let topQuery = supabase
        .from('kolaborasi_topik')
        .select('id, sekolah_id, siswa_id, kelas, judul, kategori, dibuat_oleh_id, dibuat_oleh_nama, dibuat_oleh_role, status, last_message_at, created_at')
        .eq('sekolah_id', sekolahId)
        .order('last_message_at', { ascending: false })
        .limit(100);
      if (allowedIds) {
        topQuery = topQuery.in('siswa_id', allowedIds);
      }

      let izinQuery = supabase
        .from('izin_siswa_ortu')
        .select('id, sekolah_id, siswa_id, nisn, nama_siswa, kelas, orang_tua_id, orang_tua_nama, tanggal_mulai, tanggal_selesai, jenis, alasan, lampiran_url, status, catatan_guru, diproses_oleh, diproses_at, created_at')
        .eq('sekolah_id', sekolahId)
        .order('created_at', { ascending: false })
        .limit(100);
      if (allowedIds) {
        izinQuery = izinQuery.in('siswa_id', allowedIds);
      }

      const [topRes, izinRes] = await Promise.all([topQuery, izinQuery]);
      if (topRes.error) throw topRes.error;
      if (izinRes.error) throw izinRes.error;

      setTopics((topRes.data || []) as TopikItem[]);
      setIzinList((izinRes.data || []) as IzinItem[]);
      lastTopicsFetchRef.current = Date.now();
      setLoadError(null);
    } catch (err: any) {
      console.error('[KolaborasiOrtuView] loadTopicsAndIzin error:', err);
      setLoadError(err?.message || 'Gagal memuat data kolaborasi.');
    }
  }, [isOrtu, sekolahId, students]);

  useEffect(() => {
    loadStudents();
  }, [loadStudents]);

  useEffect(() => {
    loadTopicsAndIzin();
  }, [loadTopicsAndIzin]);

  // 3. Load messages for selected topic (explicit column projection + bounded limit)
  const loadMessages = useCallback(async (topicId: string | null) => {
    if (!topicId) {
      setMessages([]);
      return;
    }
    setLoadingMessages(true);
    try {
      const { data, error } = await supabase
        .from('kolaborasi_pesan')
        .select('id, topik_id, pengirim_id, pengirim_nama, pengirim_role, isi, lampiran_url, created_at')
        .eq('topik_id', topicId)
        .order('created_at', { ascending: true })
        .limit(150);
      if (error) throw error;
      setMessages((data || []) as PesanItem[]);
    } catch (err: any) {
      console.error('[KolaborasiOrtuView] loadMessages error:', err);
      showToast('Gagal Memuat Pesan', err?.message || 'Tidak dapat mengambil riwayat percakapan.', 'error');
    } finally {
      setLoadingMessages(false);
    }
  }, []);

  useEffect(() => {
    loadMessages(selectedTopicId);
  }, [selectedTopicId, loadMessages]);

  // Auto-scroll to newest message
  useEffect(() => {
    if (messagesEndRef.current && messages.length > 0) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [messages.length, selectedTopicId]);

  // Lightweight visibility-aware refresh (0 persistent WebSocket connections; throttled >= 30s)
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const VISIBILITY_THROTTLE_MS = 30_000;
    const handleVisibilityChange = () => {
      if (document.visibilityState !== 'visible') return;
      if (Date.now() - lastTopicsFetchRef.current < VISIBILITY_THROTTLE_MS) return;
      loadTopicsAndIzin();
      if (selectedTopicId) {
        loadMessages(selectedTopicId);
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [loadTopicsAndIzin, loadMessages, selectedTopicId]);

  // Sync izinSiswaId when parent changes header student selector
  useEffect(() => {
    if (isOrtu && selectedSiswaId) {
      setIzinSiswaId(selectedSiswaId);
    }
  }, [isOrtu, selectedSiswaId]);

  // Escape key closes Create Topic modal
  useEffect(() => {
    if (!showCreateModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !creatingTopic) {
        setShowCreateModal(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showCreateModal, creatingTopic]);

  // 4. Load monitoring data with 60s per-student TTL cache & explicit column projections
  const fetchMonitorData = useCallback(
    async (student: StudentOption | null, signal?: { cancelled: boolean }, forceRefresh = false) => {
      if (!student) {
        setAbsensiRows([]);
        setPresensiGerbangRows([]);
        setNilaiRows([]);
        setMonitorError(null);
        return;
      }

      const MONITOR_CACHE_TTL_MS = 60_000;
      const cached = monitorCacheRef.current.get(student.id);
      if (!forceRefresh && cached && Date.now() - cached.ts < MONITOR_CACHE_TTL_MS) {
        setAbsensiRows(cached.absensi);
        setPresensiGerbangRows(cached.gerbang);
        setNilaiRows(cached.nilai);
        setMonitorError(null);
        return;
      }

      setLoadingMonitor(true);
      setMonitorError(null);
      try {
        const [absRes, presRes, nilRes] = await Promise.all([
          supabase
            .from('absensi')
            .select('id, tanggal, status, keterangan, sumber_perubahan')
            .eq('sekolah_id', sekolahId)
            .eq('siswa_id', student.id)
            .order('tanggal', { ascending: false })
            .limit(30),
          supabase
            .from('presensi_siswa')
            .select('id, tanggal, jam, status')
            .eq('sekolah_id', sekolahId)
            .eq('siswa_id', student.id)
            .order('tanggal', { ascending: false })
            .limit(20),
          supabase
            .from('nilai_siswa')
            .select('id, mapel, nilai, nama_guru, catatan, asesmen_kolom(nama, kategori)')
            .eq('sekolah_id', sekolahId)
            .eq('siswa_id', student.id)
            .order('updated_at', { ascending: false })
            .limit(40),
        ]);

        let finalAbs = absRes.data || [];
        if (finalAbs.length === 0 && student.nisn && student.nisn !== '-') {
          const { data: fbAbs } = await supabase
            .from('absensi')
            .select('id, tanggal, status, keterangan, sumber_perubahan')
            .eq('sekolah_id', sekolahId)
            .eq('nisn', student.nisn)
            .order('tanggal', { ascending: false })
            .limit(30);
          if (fbAbs && fbAbs.length > 0) finalAbs = fbAbs;
        }

        let finalNil: any[] = nilRes.data || [];
        if (nilRes.error) {
          // Fallback without relation join if PostgREST relationship cache is stale
          const { data: plainNil } = await supabase
            .from('nilai_siswa')
            .select('id, mapel, nilai, nama_guru, catatan')
            .eq('sekolah_id', sekolahId)
            .eq('siswa_id', student.id)
            .order('updated_at', { ascending: false })
            .limit(40);
          finalNil = plainNil || [];
        }
        if (finalNil.length === 0 && student.nisn && student.nisn !== '-') {
          const { data: fbNil } = await supabase
            .from('nilai_siswa')
            .select('id, mapel, nilai, nama_guru, catatan')
            .eq('sekolah_id', sekolahId)
            .eq('nisn', student.nisn)
            .order('updated_at', { ascending: false })
            .limit(40);
          if (fbNil && fbNil.length > 0) finalNil = fbNil;
        }

        const finalGerbang = presRes.data || [];
        monitorCacheRef.current.set(student.id, {
          ts: Date.now(),
          absensi: finalAbs,
          gerbang: finalGerbang,
          nilai: finalNil,
        });

        if (!signal?.cancelled) {
          setAbsensiRows(finalAbs);
          setPresensiGerbangRows(finalGerbang);
          setNilaiRows(finalNil);
        }
      } catch (err: any) {
        if (!signal?.cancelled) {
          setMonitorError(err?.message || 'Gagal memuat data monitoring siswa.');
        }
      } finally {
        if (!signal?.cancelled) setLoadingMonitor(false);
      }
    },
    [sekolahId]
  );

  useEffect(() => {
    if (activeTab !== 'monitoring') return;
    const signal = { cancelled: false };
    fetchMonitorData(selectedStudent, signal);
    return () => {
      signal.cancelled = true;
    };
  }, [activeTab, selectedStudent, fetchMonitorData]);

  // Manual refresh handler with 3s cooldown to prevent spam clicks
  const handleManualRefresh = async () => {
    const now = Date.now();
    if (refreshing || now - lastManualRefreshRef.current < 3000) return;
    lastManualRefreshRef.current = now;
    setRefreshing(true);
    try {
      await loadTopicsAndIzin();
      if (selectedTopicId) await loadMessages(selectedTopicId);
      if (activeTab === 'monitoring' && selectedStudent) {
        await fetchMonitorData(selectedStudent, undefined, true);
      }
    } finally {
      setRefreshing(false);
    }
  };

  // Open accessible React modal for creating a new discussion topic
  const handleOpenCreateModal = () => {
    if (students.length === 0) {
      showToast('Belum Ada Siswa', 'Tidak ada data siswa yang tersedia untuk diskusi.', 'warning');
      return;
    }
    const candidates = filterKelas === 'ALL' ? students : students.filter((s) => s.kelas === filterKelas);
    const defaultStu = selectedSiswaId && candidates.some((s) => s.id === selectedSiswaId)
      ? selectedSiswaId
      : (candidates[0]?.id || students[0]?.id || '');
    setModalSiswaId(defaultStu);
    setModalSiswaSearch('');
    setModalKategori('Akademik');
    setModalJudul('');
    setModalIsi('');
    setShowCreateModal(true);
  };

  // Submit new topic via React modal (zero raw HTML injection)
  const handleCreateTopicSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const judulClean = modalJudul.trim();
    const isiClean = modalIsi.trim();
    if (!modalSiswaId || !judulClean || !isiClean) {
      showToast('Lengkapi Form', 'Siswa, Judul Topik, dan Pesan Pembuka wajib diisi.', 'warning');
      return;
    }
    setCreatingTopic(true);
    try {
      const stu = studentMap[modalSiswaId];
      const nowIso = new Date().toISOString();
      const { data: insertedTopic, error: topErr } = await supabase
        .from('kolaborasi_topik')
        .insert({
          sekolah_id: sekolahId,
          siswa_id: modalSiswaId,
          kelas: stu?.kelas || '-',
          judul: judulClean,
          kategori: modalKategori,
          dibuat_oleh_id: user.id,
          dibuat_oleh_nama: user.nama,
          dibuat_oleh_role: isOrtu ? 'Orang Tua' : user.role || 'Guru',
          status: 'Terbuka',
          last_message_at: nowIso,
        })
        .select()
        .single();

      if (topErr || !insertedTopic) {
        throw new Error(topErr?.message || 'Gagal membuat topik diskusi.');
      }

      const { data: insertedMsg, error: msgErr } = await supabase
        .from('kolaborasi_pesan')
        .insert({
          sekolah_id: sekolahId,
          topik_id: insertedTopic.id,
          pengirim_id: user.id,
          pengirim_nama: user.nama,
          pengirim_role: isOrtu ? 'Orang Tua' : user.role || 'Guru',
          isi: isiClean,
        })
        .select('id, topik_id, pengirim_id, pengirim_nama, pengirim_role, isi, lampiran_url, created_at')
        .single();

      if (msgErr) {
        // Roll back orphaned topic so no empty ghost thread remains
        await supabase.from('kolaborasi_topik').delete().eq('id', insertedTopic.id);
        throw new Error(`Topik dibatalkan karena pesan pembuka gagal disimpan: ${msgErr.message}`);
      }

      setShowCreateModal(false);
      showToast('Berhasil', 'Topik diskusi berhasil dibuat.', 'success');
      // Direct local state update (0 redundant full-table re-fetch queries)
      setTopics((prev) => [insertedTopic as TopikItem, ...prev.filter((t) => t.id !== insertedTopic.id)]);
      if (insertedMsg) {
        setMessages([insertedMsg as PesanItem]);
      }
      setSelectedTopicId(insertedTopic.id);
    } catch (err: any) {
      showToast('Gagal Membuat Topik', err?.message || 'Terjadi kesalahan.', 'error');
    } finally {
      setCreatingTopic(false);
    }
  };

  // Send reply (direct local state update — 0 redundant re-fetches)
  const handleSendReply = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!selectedTopicId || !replyText.trim() || sendingReply) return;
    setSendingReply(true);
    try {
      const nowIso = new Date().toISOString();
      const { data: insertedMsg, error } = await supabase
        .from('kolaborasi_pesan')
        .insert({
          sekolah_id: sekolahId,
          topik_id: selectedTopicId,
          pengirim_id: user.id,
          pengirim_nama: user.nama,
          pengirim_role: isOrtu ? 'Orang Tua' : user.role || 'Guru',
          isi: replyText.trim(),
        })
        .select('id, topik_id, pengirim_id, pengirim_nama, pengirim_role, isi, lampiran_url, created_at')
        .single();
      if (error) throw error;

      const { error: updErr } = await supabase
        .from('kolaborasi_topik')
        .update({ last_message_at: nowIso, updated_at: nowIso })
        .eq('id', selectedTopicId);
      if (updErr) {
        console.warn('[KolaborasiOrtuView] failed updating last_message_at:', updErr.message);
      }

      setReplyText('');
      if (insertedMsg) {
        setMessages((prev) => [...prev, insertedMsg as PesanItem]);
      }
      setTopics((prev) => {
        const updated = prev.map((t) => (t.id === selectedTopicId ? { ...t, last_message_at: nowIso } : t));
        return updated.sort((a, b) => (b.last_message_at || '').localeCompare(a.last_message_at || ''));
      });
    } catch (err: any) {
      showToast('Gagal Mengirim', err?.message || 'Terjadi kesalahan.', 'error');
    } finally {
      setSendingReply(false);
    }
  };

  const handleToggleTopicStatus = async (topic: TopikItem) => {
    const nextStatus = topic.status === 'Terbuka' ? 'Selesai' : 'Terbuka';
    const { error } = await supabase
      .from('kolaborasi_topik')
      .update({ status: nextStatus, updated_at: new Date().toISOString() })
      .eq('id', topic.id);
    if (error) {
      showToast('Gagal', error.message, 'error');
      return;
    }
    showToast('Status Diperbarui', `Topik ditandai ${nextStatus}.`, 'success');
    setTopics((prev) => prev.map((t) => (t.id === topic.id ? { ...t, status: nextStatus } : t)));
  };

  // Upload attachment for parent leave request using existing driveUpload utility
  const handleUploadLampiranFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const validation = validatePresensiFile(file);
    if (!validation.valid) {
      showToast('Berkas Tidak Valid', validation.error || 'Format berkas tidak didukung.', 'warning');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }
    setUploadingLampiran(true);
    setUploadProgress(15);
    try {
      const targetStu = studentMap[izinSiswaId] || selectedStudent;
      const folderOwner = targetStu ? `${targetStu.kelas}_${targetStu.nama_siswa}` : (user.nama || 'OrangTua');
      const url = await uploadToDrive(
        file,
        folderOwner,
        'Kolaborasi_Izin',
        `Izin_${izinJenis}`,
        undefined,
        (pct) => setUploadProgress(pct)
      );
      setIzinLampiran(url);
      showToast('Lampiran Terunggah', 'Bukti surat berhasil diunggah ke Google Drive.', 'success');
    } catch (err: any) {
      showToast('Gagal Unggah', err?.message || 'Gagal mengunggah berkas bukti.', 'error');
    } finally {
      setUploadingLampiran(false);
      setUploadProgress(0);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  // Submit parent leave request
  const handleSubmitIzin = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetStudent = studentMap[izinSiswaId] || selectedStudent;
    const check = validateIzinPayload({
      siswaId: targetStudent?.id,
      tanggalMulai: izinMulai,
      tanggalSelesai: izinSelesai,
      alasan: izinAlasan,
    });
    if (!check.valid || !targetStudent) {
      showToast('Periksa Form Izin', check.error || 'Pilih siswa dan isi alasan izin/sakit.', 'warning');
      return;
    }
    setSubmittingIzin(true);
    try {
      const { data: insertedIzin, error } = await supabase
        .from('izin_siswa_ortu')
        .insert({
          sekolah_id: sekolahId,
          siswa_id: targetStudent.id,
          nisn: targetStudent.nisn,
          nama_siswa: targetStudent.nama_siswa,
          kelas: targetStudent.kelas,
          orang_tua_id: user.id,
          orang_tua_nama: user.nama,
          tanggal_mulai: izinMulai,
          tanggal_selesai: izinSelesai,
          jenis: izinJenis,
          alasan: izinAlasan.trim(),
          lampiran_url: izinLampiran.trim() || null,
          status: 'Menunggu',
        })
        .select('id, sekolah_id, siswa_id, nisn, nama_siswa, kelas, orang_tua_id, orang_tua_nama, tanggal_mulai, tanggal_selesai, jenis, alasan, lampiran_url, status, catatan_guru, diproses_oleh, diproses_at, created_at')
        .single();
      if (error) throw error;
      setIzinAlasan('');
      setIzinLampiran('');
      showToast('Pengajuan Terkirim', 'Permohonan izin berhasil dikirim ke pihak sekolah.', 'success');
      if (insertedIzin) {
        setIzinList((prev) => [insertedIzin as IzinItem, ...prev]);
      }
    } catch (err: any) {
      showToast('Gagal Mengajukan', err?.message || 'Terjadi kesalahan.', 'error');
    } finally {
      setSubmittingIzin(false);
    }
  };

  // Parent cancel own pending leave request
  const handleCancelIzin = async (item: IzinItem) => {
    const confirm = await Swal.fire({
      title: 'Batalkan Pengajuan Izin?',
      text: `${item.nama_siswa} (${formatDateWita(item.tanggal_mulai)} s.d. ${formatDateWita(item.tanggal_selesai)})`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Ya, Batalkan',
      confirmButtonColor: '#DC2626',
      cancelButtonText: 'Tidak',
    });
    if (!confirm.isConfirmed) return;
    const { error } = await supabase
      .from('izin_siswa_ortu')
      .delete()
      .eq('id', item.id)
      .eq('status', 'Menunggu');
    if (error) {
      showToast('Gagal Membatalkan', error.message, 'error');
      return;
    }
    showToast('Dibatalkan', 'Pengajuan izin berhasil dibatalkan.', 'success');
    setIzinList((prev) => prev.filter((i) => i.id !== item.id));
  };

  // Teacher/Admin approve or reject leave request with batched absensi sync (anti N+1)
  const handleProcessIzin = async (item: IzinItem, decision: 'Disetujui' | 'Ditolak') => {
    const { value: catatan, isConfirmed } = await Swal.fire({
      title: decision === 'Disetujui' ? 'Setujui Pengajuan Izin?' : 'Tolak Pengajuan Izin?',
      text: `${item.nama_siswa} (${item.kelas}) — ${item.jenis} (${formatDateWita(item.tanggal_mulai)} s.d. ${formatDateWita(item.tanggal_selesai)})`,
      input: 'text',
      inputLabel: decision === 'Ditolak' ? 'Alasan Penolakan *' : 'Catatan Guru / Wali Kelas (opsional)',
      inputPlaceholder: decision === 'Disetujui' ? 'Disetujui, semoga lekas membaik...' : 'Jelaskan alasan penolakan...',
      inputValidator: (value) => {
        if (decision === 'Ditolak' && !value?.trim()) {
          return 'Mohon isi alasan penolakan agar orang tua mengetahui tindak lanjutnya.';
        }
        return null;
      },
      showCancelButton: true,
      confirmButtonText: decision === 'Disetujui' ? 'Ya, Setujui & Sinkron Absensi' : 'Ya, Tolak',
      confirmButtonColor: decision === 'Disetujui' ? '#0F766E' : '#DC2626',
      cancelButtonText: 'Batal',
    });

    if (!isConfirmed) return;

    try {
      const nowIso = new Date().toISOString();
      const catatanClean = (catatan || '').trim() || null;
      const { error: updErr } = await supabase
        .from('izin_siswa_ortu')
        .update({
          status: decision,
          catatan_guru: catatanClean,
          diproses_oleh: user.nama,
          diproses_at: nowIso,
          updated_at: nowIso,
        })
        .eq('id', item.id);

      if (updErr) throw updErr;

      // Update local state immediately (0 full-table re-fetch)
      setIzinList((prev) =>
        prev.map((i) =>
          i.id === item.id
            ? { ...i, status: decision, catatan_guru: catatanClean, diproses_oleh: user.nama, diproses_at: nowIso }
            : i
        )
      );

      if (decision === 'Disetujui') {
        const rows = buildAbsensiRowsFromIzin({
          sekolahId,
          siswaId: item.siswa_id,
          nisn: item.nisn || '-',
          namaSiswa: item.nama_siswa,
          kelas: item.kelas,
          tanggalMulai: item.tanggal_mulai,
          tanggalSelesai: item.tanggal_selesai,
          jenis: item.jenis,
          alasan: item.alasan,
          diubahOleh: user.nama,
        });

        const dates = rows.map((r) => r.tanggal);
        const syncErrors: string[] = [];

        // 1 single query to fetch all existing attendance rows in the date range
        const { data: existingRows, error: findErr } = await supabase
          .from('absensi')
          .select('id, tanggal')
          .eq('sekolah_id', sekolahId)
          .eq('siswa_id', item.siswa_id)
          .in('tanggal', dates);

        if (findErr) {
          syncErrors.push(findErr.message);
        } else {
          const existingByDate = new Map<string, string>();
          (existingRows || []).forEach((e: any) => {
            if (e.tanggal && e.id) existingByDate.set(e.tanggal, e.id);
          });

          const toInsert = rows.filter((r) => !existingByDate.has(r.tanggal));
          const toUpdate = rows
            .filter((r) => existingByDate.has(r.tanggal))
            .map((r) => ({ id: existingByDate.get(r.tanggal)!, row: r }));

          // 1 single batch insert for all new dates
          if (toInsert.length > 0) {
            const { error: insErr } = await supabase.from('absensi').insert(toInsert);
            if (insErr) syncErrors.push(insErr.message);
          }

          // Parallel updates only for pre-existing dates
          if (toUpdate.length > 0) {
            const updateResults = await Promise.all(
              toUpdate.map(({ id, row }) => supabase.from('absensi').update(row).eq('id', id))
            );
            updateResults.forEach((res, idx) => {
              if (res.error) syncErrors.push(`${toUpdate[idx].row.tanggal}: ${res.error.message}`);
            });
          }
        }

        // Invalidate Monitoring cache for this student so next view shows updated attendance
        monitorCacheRef.current.delete(item.siswa_id);

        if (syncErrors.length > 0) {
          showToast(
            'Disetujui dengan Peringatan',
            `Status izin disetujui, namun sinkron absensi mengalami kendala (${syncErrors[0]}).`,
            'warning'
          );
          return;
        }
      }

      showToast(
        'Berhasil',
        decision === 'Disetujui'
          ? 'Pengajuan izin disetujui dan tersinkron ke absensi siswa.'
          : 'Pengajuan izin telah ditolak.',
        'success'
      );
    } catch (err: any) {
      showToast('Gagal Memproses', err?.message || 'Terjadi kesalahan.', 'error');
    }
  };

  const visibleStudents = useMemo(() => {
    if (filterKelas === 'ALL') return students;
    return students.filter((s) => s.kelas === filterKelas);
  }, [students, filterKelas]);

  const modalFilteredStudents = useMemo(() => {
    const base = filterKelas === 'ALL' ? students : students.filter((s) => s.kelas === filterKelas);
    const list = base.length > 0 ? base : students;
    const q = modalSiswaSearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter((s) => `${s.nama_siswa} ${s.kelas} ${s.nisn}`.toLowerCase().includes(q));
  }, [students, filterKelas, modalSiswaSearch]);

  const visibleTopics = useMemo(
    () =>
      filterKolaborasiTopics(topics, {
        filterKelas,
        selectedSiswaId,
        isOrtu,
        statusFilter: topicStatusFilter,
        searchQuery: topicSearch,
        studentNameLookup,
      }),
    [topics, filterKelas, selectedSiswaId, isOrtu, topicStatusFilter, topicSearch, studentNameLookup]
  );

  // Clear stale selectedTopicId if filtered out
  useEffect(() => {
    if (selectedTopicId && !visibleTopics.some((t) => t.id === selectedTopicId)) {
      setSelectedTopicId(null);
    }
  }, [visibleTopics, selectedTopicId]);

  const visibleIzinList = useMemo(
    () =>
      filterKolaborasiIzin(izinList, {
        filterKelas,
        selectedSiswaId,
        statusFilter: izinStatusFilter,
      }),
    [izinList, filterKelas, selectedSiswaId, izinStatusFilter]
  );

  const openTopicsCount = useMemo(
    () => topics.filter((t) => t.status === 'Terbuka').length,
    [topics]
  );

  const pendingIzinCount = useMemo(
    () => izinList.filter((i) => i.status === 'Menunggu').length,
    [izinList]
  );

  const selectedTopic = useMemo(
    () => visibleTopics.find((t) => t.id === selectedTopicId) || null,
    [visibleTopics, selectedTopicId]
  );

  const absensiSummary = useMemo(() => summarizeAbsensi(absensiRows), [absensiRows]);
  const nilaiSummary = useMemo(() => summarizeNilai(nilaiRows), [nilaiRows]);

  return (
    <div className="space-y-3 sm:space-y-5 animate-fade-in">
      {/* Header */}
      <ClayCard variant="primary" className="p-3.5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 sm:gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 sm:gap-2 text-teal-50/90 text-[10px] sm:text-xs font-bold uppercase tracking-wider mb-0.5 sm:mb-1">
              <i className="fa-solid fa-comments"></i>
              <span>Kolaborasi Sekolah & Keluarga</span>
            </div>
            <h1 className="text-base sm:text-2xl font-black text-white tracking-tight leading-snug">
              Ruang Kolaborasi Guru & Orang Tua
            </h1>
            <p className="text-[11px] sm:text-sm text-teal-50/90 mt-0.5 sm:mt-1 max-w-2xl leading-snug sm:leading-relaxed line-clamp-2 sm:line-clamp-none">
              {isOrtu
                ? 'Pantau perkembangan belajar, kehadiran anak, diskusi 2 arah dengan guru, serta pengajuan izin online.'
                : 'Komunikasi 2 arah dengan orang tua/wali murid, pemantauan perkembangan siswa, dan persetujuan izin online.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 shrink-0">
            {!isOrtu && kelasOptions.length > 0 && (
              <select
                value={filterKelas}
                aria-label="Filter Kelas"
                onChange={(e) => {
                  setFilterKelas(e.target.value);
                  setSelectedSiswaId('');
                }}
                className="px-2.5 py-1.5 sm:px-3.5 sm:py-2 min-h-[38px] sm:min-h-[44px] rounded-xl bg-white/15 hover:bg-white/20 text-white text-[11px] sm:text-xs font-bold border border-white/25 transition cursor-pointer"
              >
                <option value="ALL" className="text-[#0F172A] dark:text-[#F1F5F9] bg-[#E6ECF2] dark:bg-[#1F242D]">
                  Semua Kelas
                </option>
                {kelasOptions.map((k) => (
                  <option key={k} value={k} className="text-[#0F172A] dark:text-[#F1F5F9] bg-[#E6ECF2] dark:bg-[#1F242D]">
                    Kelas {k}
                  </option>
                ))}
              </select>
            )}

            <select
              value={selectedSiswaId}
              aria-label="Pilih Siswa"
              onChange={(e) => setSelectedSiswaId(e.target.value)}
              className="px-2.5 py-1.5 sm:px-3.5 sm:py-2 min-h-[38px] sm:min-h-[44px] rounded-xl bg-[#E6ECF2] dark:bg-[#1F242D] text-[#0F172A] dark:text-[#F1F5F9] text-[11px] sm:text-xs font-bold border border-white/40 dark:border-slate-600/60 max-w-full sm:max-w-[240px] cursor-pointer"
            >
              {!isOrtu && <option value="">Semua Siswa ({visibleStudents.length})</option>}
              {visibleStudents.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nama_siswa} ({s.kelas})
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleManualRefresh}
              disabled={refreshing}
              aria-label="Muat Ulang Data Kolaborasi"
              title="Muat ulang data terbaru"
              className="min-h-[38px] min-w-[38px] sm:min-h-[44px] sm:min-w-[44px] px-2.5 sm:px-3 rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/25 flex items-center justify-center gap-1.5 text-xs font-bold transition active:scale-95 disabled:opacity-60 cursor-pointer"
            >
              <i className={`fa-solid fa-arrows-rotate ${refreshing ? 'fa-spin' : ''}`}></i>
              <span className="hidden sm:inline">Segarkan</span>
            </button>
          </div>
        </div>
      </ClayCard>

      {loadError && (
        <ClayCard variant="rose" className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs text-rose-800 dark:text-rose-200 font-semibold">
            <i className="fa-solid fa-triangle-exclamation text-base shrink-0"></i>
            <span>{loadError}</span>
          </div>
          <ClayButton variant="secondary" size="sm" onClick={handleManualRefresh}>
            Coba Lagi
          </ClayButton>
        </ClayCard>
      )}

      {isOrtu && !loading && students.length === 0 ? (
        <ClayCard className="p-8 text-center">
          <div className="w-12 h-12 mx-auto mb-3 rounded-2xl neu-inset flex items-center justify-center text-amber-600 dark:text-amber-400 text-xl">
            <i className="fa-solid fa-user-clock"></i>
          </div>
          <h2 className="text-base font-black text-[#0F172A] dark:text-[#F1F5F9]">
            Akun Belum Terhubung ke Data Siswa
          </h2>
          <p className="text-xs text-[#475569] dark:text-[#94A3B8] mt-1.5 max-w-md mx-auto leading-relaxed">
            Silakan hubungi Admin Sekolah untuk menautkan akun Anda dengan data putra/putri Anda agar dapat memantau kehadiran, nilai, dan berdiskusi dengan guru.
          </p>
        </ClayCard>
      ) : (
        <>
          {/* Tabs */}
          <NeuTabs
            ariaLabel="Menu Kolaborasi Orang Tua"
            variant="mint"
            activeTab={activeTab}
            onTabChange={(id) => setActiveTab(id as 'diskusi' | 'monitoring' | 'izin')}
            items={[
              {
                id: 'diskusi',
                label: 'Diskusi 2 Arah',
                icon: 'fa-solid fa-comments',
                badge: openTopicsCount > 0 ? openTopicsCount : undefined,
                badgeVariant: 'mint',
              },
              {
                id: 'monitoring',
                label: 'Monitoring Kehadiran & Nilai',
                icon: 'fa-solid fa-chart-line',
              },
              {
                id: 'izin',
                label: 'Pengajuan Izin Online',
                icon: 'fa-solid fa-envelope-open-text',
                badge: pendingIzinCount > 0 ? pendingIzinCount : undefined,
                badgeVariant: 'amber',
              },
            ]}
          />

          {/* TAB 1: DISKUSI 2 ARAH */}
          {activeTab === 'diskusi' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 sm:gap-5">
              {/* Topic List Pane — hidden on mobile when a topic is open */}
              <ClayCard
                className={`p-3 sm:p-4 lg:col-span-4 space-y-2.5 sm:space-y-3.5 ${selectedTopic ? 'hidden lg:block' : 'block'}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-xs sm:text-sm font-black text-[#0F172A] dark:text-[#F1F5F9]">
                      Daftar Topik
                    </h2>
                    <p className="text-[10px] sm:text-[11px] text-[#475569] dark:text-[#94A3B8]">
                      <span className="font-num font-bold">{visibleTopics.length}</span> percakapan ditampilkan
                    </p>
                  </div>
                  <ClayButton variant="primary" size="sm" onClick={handleOpenCreateModal} className="min-h-[38px] sm:min-h-[44px]">
                    <i className="fa-solid fa-plus mr-1"></i> Topik Baru
                  </ClayButton>
                </div>

                {/* Search & Status Filters */}
                <div className="space-y-2">
                  <div className="relative">
                    <i className="fa-solid fa-magnifying-glass text-xs text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"></i>
                    <input
                      type="search"
                      value={topicSearch}
                      onChange={(e) => setTopicSearch(e.target.value)}
                      placeholder="Cari judul, siswa, atau kategori..."
                      aria-label="Cari topik diskusi"
                      className="neu-input w-full pl-8 pr-3 py-2 min-h-[40px] rounded-xl text-xs text-[#0F172A] dark:text-[#F1F5F9]"
                    />
                  </div>
                  <div className="flex items-center gap-1.5" role="group" aria-label="Filter status topik">
                    {(['ALL', 'Terbuka', 'Selesai'] as const).map((st) => {
                      const active = topicStatusFilter === st;
                      return (
                        <button
                          key={st}
                          type="button"
                          onClick={() => setTopicStatusFilter(st)}
                          className={`flex-1 py-1.5 px-2 min-h-[36px] rounded-xl text-[11px] font-bold transition cursor-pointer ${
                            active
                              ? 'neu-card-primary text-white'
                              : 'neu-inset text-[#475569] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
                          }`}
                        >
                          {st === 'ALL' ? 'Semua' : st}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {loading ? (
                  <div className="py-10 text-center text-xs text-[#475569] dark:text-[#94A3B8]">
                    <i className="fa-solid fa-circle-notch fa-spin mr-1.5"></i> Memuat daftar topik...
                  </div>
                ) : visibleTopics.length === 0 ? (
                  <div className="py-8 px-3 text-center space-y-2.5 neu-inset rounded-2xl">
                    <i className="fa-regular fa-comment-dots text-2xl text-[#64748B]"></i>
                    <p className="text-xs font-semibold text-[#334155] dark:text-[#CBD5E1]">
                      Belum ada topik diskusi yang sesuai.
                    </p>
                    <ClayButton variant="secondary" size="sm" onClick={handleOpenCreateModal}>
                      Mulai Topik Pertama
                    </ClayButton>
                  </div>
                ) : (
                  <div className="space-y-2.5 max-h-[520px] overflow-y-auto p-1">
                    {visibleTopics.map((t) => {
                      const stu = studentMap[t.siswa_id];
                      const active = t.id === selectedTopicId;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setSelectedTopicId(t.id)}
                          className={`w-full text-left p-3.5 rounded-2xl transition cursor-pointer ${
                            active
                              ? 'neu-inset ring-2 ring-[#0F766E] dark:ring-teal-400'
                              : 'neu-card-sm hover:-translate-y-0.5'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 mb-1.5">
                            <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-sky-500/15 text-sky-800 dark:text-sky-300">
                              {t.kategori}
                            </span>
                            <span
                              className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                                t.status === 'Selesai'
                                  ? 'neu-inset text-[#475569] dark:text-[#94A3B8]'
                                  : 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300'
                              }`}
                            >
                              {t.status}
                            </span>
                          </div>
                          <p className="text-xs font-black text-[#0F172A] dark:text-[#F1F5F9] line-clamp-1">
                            {t.judul}
                          </p>
                          <p className="text-[11px] text-[#475569] dark:text-[#94A3B8] mt-1 line-clamp-1">
                            {stu ? `${stu.nama_siswa} (${stu.kelas})` : t.kelas} • {formatDateWita(t.last_message_at)}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                )}
              </ClayCard>

              {/* Conversation Thread Pane */}
              <ClayCard
                className={`p-4 sm:p-5 lg:col-span-8 flex flex-col min-h-[460px] ${
                  selectedTopic ? 'flex' : 'hidden lg:flex'
                }`}
              >
                {!selectedTopic ? (
                  <div className="flex-1 flex flex-col items-center justify-center text-center text-[#475569] dark:text-[#94A3B8] py-14 px-4">
                    <div className="w-14 h-14 rounded-2xl neu-inset flex items-center justify-center text-2xl text-[#0F766E] dark:text-teal-400 mb-3">
                      <i className="fa-regular fa-comments"></i>
                    </div>
                    <h3 className="text-sm font-black text-[#0F172A] dark:text-[#F1F5F9]">
                      Pilih Percakapan Kolaborasi
                    </h3>
                    <p className="text-xs mt-1 max-w-sm leading-relaxed">
                      Pilih salah satu topik di sebelah kiri untuk membaca riwayat pesan, atau buat topik baru untuk memulai diskusi.
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-3.5 border-b border-slate-300/60 dark:border-slate-700/60">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <button
                          type="button"
                          onClick={() => setSelectedTopicId(null)}
                          aria-label="Kembali ke Daftar Topik"
                          className="lg:hidden min-h-[44px] min-w-[44px] rounded-xl neu-card-sm flex items-center justify-center text-[#0F172A] dark:text-[#F1F5F9] shrink-0 cursor-pointer"
                        >
                          <i className="fa-solid fa-arrow-left"></i>
                        </button>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2 mb-0.5">
                            <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-800 dark:text-sky-300">
                              {selectedTopic.kategori}
                            </span>
                            <span
                              className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                                selectedTopic.status === 'Selesai'
                                  ? 'neu-inset text-[#475569] dark:text-[#94A3B8]'
                                  : 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300'
                              }`}
                            >
                              {selectedTopic.status}
                            </span>
                          </div>
                          <h3 className="text-sm sm:text-base font-black text-[#0F172A] dark:text-[#F1F5F9] break-words">
                            {selectedTopic.judul}
                          </h3>
                          <p className="text-[11px] text-[#475569] dark:text-[#94A3B8] mt-0.5">
                            Siswa: <strong className="text-[#0F172A] dark:text-[#F1F5F9]">{studentMap[selectedTopic.siswa_id]?.nama_siswa || '-'}</strong> ({selectedTopic.kelas}) • Dibuat oleh {selectedTopic.dibuat_oleh_nama} ({selectedTopic.dibuat_oleh_role})
                          </p>
                        </div>
                      </div>
                      {!isOrtu && (
                        <ClayButton
                          variant={selectedTopic.status === 'Terbuka' ? 'secondary' : 'primary'}
                          size="sm"
                          onClick={() => handleToggleTopicStatus(selectedTopic)}
                          className="min-h-[44px] shrink-0"
                        >
                          <i className={`fa-solid ${selectedTopic.status === 'Terbuka' ? 'fa-circle-check' : 'fa-rotate-left'} mr-1`}></i>
                          {selectedTopic.status === 'Terbuka' ? 'Tandai Selesai' : 'Buka Kembali'}
                        </ClayButton>
                      )}
                    </div>

                    <div className="flex-1 space-y-3 py-4 max-h-[400px] overflow-y-auto pr-1">
                      {loadingMessages ? (
                        <div className="py-10 text-center text-xs text-[#475569] dark:text-[#94A3B8]">
                          <i className="fa-solid fa-circle-notch fa-spin mr-1.5"></i> Memuat percakapan...
                        </div>
                      ) : messages.length === 0 ? (
                        <div className="py-10 text-center text-xs text-[#475569] dark:text-[#94A3B8]">
                          Belum ada pesan pada topik ini.
                        </div>
                      ) : (
                        messages.map((m) => {
                          const isMine = m.pengirim_id === user.id;
                          return (
                            <div key={m.id} className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}>
                              <div
                                className={`max-w-[85%] px-4 py-3 rounded-2xl text-xs ${
                                  isMine
                                    ? 'neu-card-primary text-white rounded-br-none'
                                    : 'neu-card-sm text-[#0F172A] dark:text-[#F1F5F9] rounded-bl-none'
                                }`}
                              >
                                <div className="text-[11px] font-bold opacity-85 mb-1">
                                  {m.pengirim_nama} ({m.pengirim_role})
                                </div>
                                <p className="whitespace-pre-wrap leading-relaxed break-words">{m.isi}</p>
                              </div>
                              <span className="text-[11px] font-num text-[#475569] dark:text-[#94A3B8] mt-1 px-1">
                                {formatTimestampWita(m.created_at)}
                              </span>
                            </div>
                          );
                        })
                      )}
                      <div ref={messagesEndRef} />
                    </div>

                    <form
                      onSubmit={handleSendReply}
                      className="pt-3 border-t border-slate-300/60 dark:border-slate-700/60 flex items-end gap-2.5"
                    >
                      <textarea
                        rows={2}
                        value={replyText}
                        onChange={(e) => setReplyText(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && !e.shiftKey) {
                            e.preventDefault();
                            handleSendReply();
                          }
                        }}
                        placeholder={
                          selectedTopic.status === 'Selesai'
                            ? 'Topik sudah selesai...'
                            : 'Tulis balasan pesan... (Enter kirim, Shift+Enter baris baru)'
                        }
                        aria-label="Tulis balasan pesan"
                        disabled={selectedTopic.status === 'Selesai' || sendingReply}
                        className="neu-input flex-1 px-3.5 py-2.5 rounded-xl text-xs text-[#0F172A] dark:text-[#F1F5F9] resize-none"
                      />
                      <ClayButton
                        type="submit"
                        variant="primary"
                        size="md"
                        loading={sendingReply}
                        disabled={selectedTopic.status === 'Selesai' || sendingReply || !replyText.trim()}
                        className="shrink-0 min-h-[44px]"
                      >
                        <i className="fa-solid fa-paper-plane mr-1"></i> Kirim
                      </ClayButton>
                    </form>
                  </>
                )}
              </ClayCard>
            </div>
          )}

          {/* TAB 2: MONITORING KEHADIRAN & NILAI */}
          {activeTab === 'monitoring' && (
            <div className="space-y-3 sm:space-y-5">
              {!selectedStudent ? (
                <ClayCard className="p-6 sm:p-8 text-center space-y-4">
                  <div className="w-12 h-12 mx-auto rounded-2xl neu-inset flex items-center justify-center text-[#0F766E] dark:text-teal-400 text-lg">
                    <i className="fa-solid fa-user-graduate"></i>
                  </div>
                  <div>
                    <h2 className="text-sm sm:text-base font-black text-[#0F172A] dark:text-[#F1F5F9]">
                      Pilih Siswa untuk Melihat Monitoring
                    </h2>
                    <p className="text-xs text-[#475569] dark:text-[#94A3B8] mt-1 max-w-md mx-auto">
                      Pilih salah satu siswa untuk meninjau ringkasan kehadiran, presensi gerbang/QR, dan rekap nilai asesmen terbaru.
                    </p>
                  </div>
                  {visibleStudents.length > 0 && (
                    <div className="max-w-xs mx-auto">
                      <select
                        value=""
                        aria-label="Pilih Siswa Monitoring"
                        onChange={(e) => setSelectedSiswaId(e.target.value)}
                        className="neu-input w-full px-3.5 py-2.5 min-h-[44px] rounded-xl text-xs font-bold text-[#0F172A] dark:text-[#F1F5F9]"
                      >
                        <option value="">-- Pilih Siswa --</option>
                        {visibleStudents.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.nama_siswa} ({s.kelas})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </ClayCard>
              ) : loadingMonitor ? (
                <ClayCard className="p-8 text-center text-xs text-[#475569] dark:text-[#94A3B8]">
                  <i className="fa-solid fa-circle-notch fa-spin mr-1.5"></i> Memuat data monitoring {selectedStudent.nama_siswa}...
                </ClayCard>
              ) : monitorError ? (
                <ClayCard variant="rose" className="p-6 text-center space-y-3">
                  <p className="text-xs font-semibold text-rose-800 dark:text-rose-200">{monitorError}</p>
                  <ClayButton variant="secondary" size="sm" onClick={() => fetchMonitorData(selectedStudent)}>
                    Muat Ulang Monitoring
                  </ClayButton>
                </ClayCard>
              ) : (
                <>
                  {/* Attendance KPI Cards */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3.5">
                    <ClayCard variant="mint" className="p-2.5 sm:p-4 text-center flex flex-col items-center">
                      <div className="w-7 h-7 sm:w-9 sm:h-9 rounded-lg sm:rounded-xl neu-inset flex items-center justify-center text-[#0F766E] dark:text-teal-400 text-[11px] sm:text-xs mb-1 sm:mb-1.5">
                        <i className="fa-solid fa-check-double"></i>
                      </div>
                      <div className="text-lg sm:text-2xl font-black font-num text-[#0F766E] dark:text-teal-400 leading-tight">
                        {absensiSummary.Hadir}
                      </div>
                      <div className="text-[11px] sm:text-xs font-bold text-[#334155] dark:text-[#CBD5E1]">Hadir</div>
                    </ClayCard>
                    <ClayCard variant="amber" className="p-2.5 sm:p-4 text-center flex flex-col items-center">
                      <div className="w-7 h-7 sm:w-9 sm:h-9 rounded-lg sm:rounded-xl neu-inset flex items-center justify-center text-[#D97706] dark:text-amber-400 text-[11px] sm:text-xs mb-1 sm:mb-1.5">
                        <i className="fa-solid fa-notes-medical"></i>
                      </div>
                      <div className="text-lg sm:text-2xl font-black font-num text-[#D97706] dark:text-amber-400 leading-tight">
                        {absensiSummary.Sakit}
                      </div>
                      <div className="text-[11px] sm:text-xs font-bold text-[#334155] dark:text-[#CBD5E1]">Sakit</div>
                    </ClayCard>
                    <ClayCard variant="blue" className="p-2.5 sm:p-4 text-center flex flex-col items-center">
                      <div className="w-7 h-7 sm:w-9 sm:h-9 rounded-lg sm:rounded-xl neu-inset flex items-center justify-center text-sky-600 dark:text-sky-400 text-[11px] sm:text-xs mb-1 sm:mb-1.5">
                        <i className="fa-solid fa-envelope-open-text"></i>
                      </div>
                      <div className="text-lg sm:text-2xl font-black font-num text-sky-700 dark:text-sky-400 leading-tight">
                        {absensiSummary.Izin}
                      </div>
                      <div className="text-[11px] sm:text-xs font-bold text-[#334155] dark:text-[#CBD5E1]">Izin</div>
                    </ClayCard>
                    <ClayCard variant="rose" className="p-2.5 sm:p-4 text-center flex flex-col items-center">
                      <div className="w-7 h-7 sm:w-9 sm:h-9 rounded-lg sm:rounded-xl neu-inset flex items-center justify-center text-rose-600 dark:text-rose-400 text-[11px] sm:text-xs mb-1 sm:mb-1.5">
                        <i className="fa-solid fa-circle-xmark"></i>
                      </div>
                      <div className="text-lg sm:text-2xl font-black font-num text-rose-700 dark:text-rose-400 leading-tight">
                        {absensiSummary.Alpa}
                      </div>
                      <div className="text-[11px] sm:text-xs font-bold text-[#334155] dark:text-[#CBD5E1]">Alpa</div>
                    </ClayCard>
                  </div>

                  {/* Summary Strip: Attendance Rate + Score Average */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 sm:gap-4">
                    <ClayCard className="p-3 sm:p-4 space-y-2 sm:space-y-2.5">
                      <div className="flex items-center justify-between text-[11px] sm:text-xs">
                        <span className="font-bold text-[#334155] dark:text-[#CBD5E1]">
                          Persentase Kehadiran ({absensiSummary.total} Catatan Terakhir)
                        </span>
                        <span className="font-black font-num text-[#0F766E] dark:text-teal-400">
                          {absensiSummary.hadirPct}%
                        </span>
                      </div>
                      <div className="w-full h-2 sm:h-2.5 rounded-full neu-inset overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#0F766E] dark:bg-teal-400 transition-all duration-500"
                          style={{ width: `${absensiSummary.hadirPct}%` }}
                        />
                      </div>
                    </ClayCard>

                    <ClayCard className="p-3 sm:p-4 flex items-center justify-between gap-2.5 sm:gap-3">
                      <div>
                        <div className="text-[11px] sm:text-xs font-bold text-[#334155] dark:text-[#CBD5E1]">
                          Ringkasan Nilai Asesmen
                        </div>
                        <div className="text-[10px] sm:text-[11px] text-[#475569] dark:text-[#94A3B8] mt-0.5">
                          <span className="font-num font-bold">{nilaiSummary.count}</span> penilaian • Tertinggi:{' '}
                          <span className="font-num font-bold">{nilaiSummary.highest ?? '-'}</span> • Terendah:{' '}
                          <span className="font-num font-bold">{nilaiSummary.lowest ?? '-'}</span>
                        </div>
                      </div>
                      <div className="px-2.5 py-1.5 sm:px-3.5 sm:py-2 rounded-xl sm:rounded-2xl neu-inset text-center shrink-0">
                        <div className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-[#475569] dark:text-[#94A3B8]">
                          Rata-rata
                        </div>
                        <div className="text-base sm:text-lg font-black font-num text-[#0F766E] dark:text-teal-400">
                          {nilaiSummary.average ?? '-'}
                        </div>
                      </div>
                    </ClayCard>
                  </div>

                  {/* Detail Lists */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 sm:gap-5">
                    <ClayCard className="p-3 sm:p-5 space-y-3 sm:space-y-4">
                      <h3 className="text-xs sm:text-sm font-black text-[#0F172A] dark:text-[#F1F5F9]">
                        Riwayat Kehadiran ({selectedStudent.nama_siswa})
                      </h3>
                      {absensiRows.length === 0 && presensiGerbangRows.length === 0 ? (
                        <p className="text-xs text-[#475569] dark:text-[#94A3B8] py-6 text-center">
                          Belum ada catatan kehadiran.
                        </p>
                      ) : (
                        <div className="space-y-4 max-h-[380px] overflow-y-auto pr-1">
                          {absensiRows.length > 0 && (
                            <div className="space-y-2">
                              <div className="text-[11px] font-bold uppercase tracking-wider text-[#475569] dark:text-[#94A3B8]">
                                Absensi Harian / Kelas
                              </div>
                              {absensiRows.map((a) => (
                                <div key={a.id} className="neu-inset flex items-center justify-between gap-2 p-3 rounded-xl text-xs">
                                  <div className="min-w-0">
                                    <div className="font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                                      {formatDateWita(a.tanggal)}
                                    </div>
                                    <div className="text-[11px] text-[#475569] dark:text-[#94A3B8] truncate">
                                      {a.keterangan || a.sumber_perubahan || 'Absensi Kelas'}
                                    </div>
                                  </div>
                                  <span
                                    className={`px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0 ${getAttendanceBadgeClasses(a.status)}`}
                                  >
                                    {a.status}
                                  </span>
                                </div>
                              ))}
                            </div>
                          )}

                          {presensiGerbangRows.length > 0 && (
                            <div className="space-y-2">
                              <div className="text-[11px] font-bold uppercase tracking-wider text-[#475569] dark:text-[#94A3B8]">
                                Presensi Gerbang / QR
                              </div>
                              {presensiGerbangRows.map((p) => (
                                <div key={p.id} className="neu-inset flex items-center justify-between gap-2 p-3 rounded-xl text-xs">
                                  <div>
                                    <div className="font-bold text-[#0F172A] dark:text-[#F1F5F9] font-num">
                                      {formatDateWita(p.tanggal)} • {p.jam || '-'}
                                    </div>
                                    <div className="text-[11px] text-[#475569] dark:text-[#94A3B8]">
                                      Scan QR Gerbang Sekolah
                                    </div>
                                  </div>
                                  <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-sky-500/15 text-sky-800 dark:text-sky-300 shrink-0">
                                    {formatGateStatus(p.status)}
                                  </span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </ClayCard>

                    <ClayCard className="p-3 sm:p-5">
                      <h3 className="text-xs sm:text-sm font-black text-[#0F172A] dark:text-[#F1F5F9] mb-2.5 sm:mb-3.5">
                        Rekap Nilai Asesmen Terbaru
                      </h3>
                      {nilaiRows.length === 0 ? (
                        <p className="text-xs text-[#475569] dark:text-[#94A3B8] py-6 text-center">
                          Belum ada nilai asesmen yang tercatat.
                        </p>
                      ) : (
                        <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
                          {nilaiRows.map((n) => (
                            <div key={n.id} className="neu-inset flex items-center justify-between gap-2 p-3 rounded-xl text-xs">
                              <div className="min-w-0">
                                <div className="font-bold text-[#0F172A] dark:text-[#F1F5F9] truncate">
                                  {n.mapel} — {n.asesmen_kolom?.nama || 'Asesmen'}
                                </div>
                                <div className="text-[11px] text-[#475569] dark:text-[#94A3B8] truncate">
                                  Guru: {n.nama_guru} {n.catatan ? `• ${n.catatan}` : ''}
                                </div>
                              </div>
                              <span className="px-3 py-1 rounded-xl text-xs font-black font-num bg-teal-500/15 text-[#0F766E] dark:text-teal-300 shrink-0">
                                {n.nilai ?? '-'}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </ClayCard>
                  </div>
                </>
              )}
            </div>
          )}

          {/* TAB 3: PENGAJUAN IZIN ONLINE */}
          {activeTab === 'izin' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 sm:gap-5">
              {isOrtu && (
                <ClayCard className="p-3 sm:p-5 lg:col-span-4">
                  <h2 className="text-xs sm:text-sm font-black text-[#0F172A] dark:text-[#F1F5F9] mb-2.5 sm:mb-3.5">
                    Form Pengajuan Izin / Sakit
                  </h2>
                  <form onSubmit={handleSubmitIzin} className="space-y-3 text-xs">
                    <div>
                      <label htmlFor="izin-siswa-select" className="font-bold block mb-1 text-[#334155] dark:text-[#CBD5E1]">
                        Siswa *
                      </label>
                      {students.length > 1 ? (
                        <select
                          id="izin-siswa-select"
                          value={izinSiswaId}
                          onChange={(e) => setIzinSiswaId(e.target.value)}
                          className="neu-input w-full px-3 py-2 min-h-[44px] rounded-xl text-[#0F172A] dark:text-[#F1F5F9]"
                        >
                          {students.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.nama_siswa} ({s.kelas})
                            </option>
                          ))}
                        </select>
                      ) : (
                        <input
                          id="izin-siswa-select"
                          type="text"
                          readOnly
                          value={selectedStudent ? `${selectedStudent.nama_siswa} (${selectedStudent.kelas})` : '-'}
                          className="neu-input w-full px-3 py-2 min-h-[44px] rounded-xl text-[#475569] dark:text-[#94A3B8]"
                        />
                      )}
                    </div>

                    <div>
                      <label htmlFor="izin-jenis-select" className="font-bold block mb-1 text-[#334155] dark:text-[#CBD5E1]">
                        Jenis Permohonan *
                      </label>
                      <select
                        id="izin-jenis-select"
                        value={izinJenis}
                        onChange={(e) => setIzinJenis(e.target.value as 'Izin' | 'Sakit')}
                        className="neu-input w-full px-3 py-2 min-h-[44px] rounded-xl text-[#0F172A] dark:text-[#F1F5F9]"
                      >
                        <option value="Izin">Izin</option>
                        <option value="Sakit">Sakit</option>
                      </select>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label htmlFor="izin-mulai" className="font-bold block mb-1 text-[#334155] dark:text-[#CBD5E1]">
                          Tanggal Mulai *
                        </label>
                        <input
                          id="izin-mulai"
                          type="date"
                          value={izinMulai}
                          onChange={(e) => setIzinMulai(e.target.value)}
                          className="neu-input w-full px-2.5 py-2 min-h-[44px] rounded-xl text-[#0F172A] dark:text-[#F1F5F9]"
                        />
                      </div>
                      <div>
                        <label htmlFor="izin-selesai" className="font-bold block mb-1 text-[#334155] dark:text-[#CBD5E1]">
                          Tanggal Selesai *
                        </label>
                        <input
                          id="izin-selesai"
                          type="date"
                          value={izinSelesai}
                          min={izinMulai}
                          onChange={(e) => setIzinSelesai(e.target.value)}
                          className="neu-input w-full px-2.5 py-2 min-h-[44px] rounded-xl text-[#0F172A] dark:text-[#F1F5F9]"
                        />
                      </div>
                    </div>

                    <div>
                      <label htmlFor="izin-alasan" className="font-bold block mb-1 text-[#334155] dark:text-[#CBD5E1]">
                        Alasan *
                      </label>
                      <textarea
                        id="izin-alasan"
                        rows={3}
                        required
                        value={izinAlasan}
                        onChange={(e) => setIzinAlasan(e.target.value)}
                        placeholder="Jelaskan alasan izin/sakit anak..."
                        className="neu-input w-full px-3 py-2 rounded-xl text-[#0F172A] dark:text-[#F1F5F9]"
                      />
                    </div>

                    <div className="space-y-2">
                      <label className="font-bold block text-[#334155] dark:text-[#CBD5E1]">
                        Surat Dokter / Bukti Lampiran (Opsional)
                      </label>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*,.pdf"
                        onChange={handleUploadLampiranFile}
                        className="hidden"
                      />
                      <ClayButton
                        type="button"
                        variant="secondary"
                        size="sm"
                        fullWidth
                        loading={uploadingLampiran}
                        onClick={() => fileInputRef.current?.click()}
                        className="min-h-[44px]"
                      >
                        <i className="fa-solid fa-cloud-arrow-up mr-1.5"></i>
                        {uploadingLampiran ? `Mengunggah (${uploadProgress}%)...` : 'Unggah Foto / PDF Surat'}
                      </ClayButton>
                      <input
                        type="url"
                        value={izinLampiran}
                        onChange={(e) => setIzinLampiran(e.target.value)}
                        placeholder="Atau tempel link bukti (https://...)"
                        aria-label="Link bukti surat"
                        className="neu-input w-full px-3 py-2 min-h-[40px] rounded-xl text-[#0F172A] dark:text-[#F1F5F9]"
                      />
                    </div>

                    <ClayButton
                      type="submit"
                      variant="primary"
                      fullWidth
                      loading={submittingIzin}
                      disabled={submittingIzin || uploadingLampiran}
                      className="min-h-[44px]"
                    >
                      {submittingIzin ? 'Mengirim...' : 'Kirim Pengajuan Izin'}
                    </ClayButton>
                  </form>
                </ClayCard>
              )}

              <ClayCard className={`p-4 sm:p-5 ${isOrtu ? 'lg:col-span-8' : 'lg:col-span-12'}`}>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                  <div>
                    <h2 className="text-sm font-black text-[#0F172A] dark:text-[#F1F5F9]">
                      Daftar Pengajuan Izin Siswa
                    </h2>
                    <p className="text-[11px] text-[#475569] dark:text-[#94A3B8]">
                      <span className="font-num font-bold">{visibleIzinList.length}</span> pengajuan ditemukan
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter status izin">
                    {(['ALL', 'Menunggu', 'Disetujui', 'Ditolak'] as const).map((st) => {
                      const active = izinStatusFilter === st;
                      return (
                        <button
                          key={st}
                          type="button"
                          onClick={() => setIzinStatusFilter(st)}
                          className={`px-3 py-1.5 min-h-[36px] rounded-xl text-[11px] font-bold transition cursor-pointer ${
                            active
                              ? 'neu-card-primary text-white'
                              : 'neu-inset text-[#475569] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
                          }`}
                        >
                          {st === 'ALL' ? 'Semua' : st}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {visibleIzinList.length === 0 ? (
                  <div className="py-10 text-center neu-inset rounded-2xl text-xs text-[#475569] dark:text-[#94A3B8]">
                    Belum ada pengajuan izin yang sesuai filter.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {visibleIzinList.map((item) => (
                      <div
                        key={item.id}
                        className="neu-inset p-4 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3.5"
                      >
                        <div className="space-y-1.5 text-xs min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-black text-[#0F172A] dark:text-[#F1F5F9]">
                              {item.nama_siswa} ({item.kelas})
                            </span>
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                                item.jenis === 'Sakit'
                                  ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                                  : 'bg-sky-500/15 text-sky-800 dark:text-sky-300'
                              }`}
                            >
                              {item.jenis}
                            </span>
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                                item.status === 'Disetujui'
                                  ? 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300'
                                  : item.status === 'Ditolak'
                                  ? 'bg-rose-500/15 text-rose-800 dark:text-rose-300'
                                  : 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                              }`}
                            >
                              {item.status}
                            </span>
                          </div>
                          <p className="text-[11px] text-[#475569] dark:text-[#94A3B8]">
                            Tanggal: <strong className="text-[#0F172A] dark:text-[#F1F5F9]">{formatDateWita(item.tanggal_mulai)}</strong> s.d.{' '}
                            <strong className="text-[#0F172A] dark:text-[#F1F5F9]">{formatDateWita(item.tanggal_selesai)}</strong> • Oleh: {item.orang_tua_nama}
                          </p>
                          <p className="text-xs text-[#334155] dark:text-[#CBD5E1] leading-relaxed">{item.alasan}</p>
                          {item.lampiran_url && (
                            <a
                              href={item.lampiran_url}
                              target="_blank"
                              rel="noreferrer"
                              className="text-[11px] text-[#0F766E] dark:text-teal-400 font-bold underline inline-flex items-center gap-1"
                            >
                              <i className="fa-solid fa-paperclip"></i> Lihat Lampiran Bukti
                            </a>
                          )}
                          {item.catatan_guru && (
                            <p className="text-[11px] text-[#0F766E] dark:text-teal-300 font-medium">
                              Catatan Sekolah ({item.diproses_oleh || 'Guru'}): {item.catatan_guru}
                            </p>
                          )}
                        </div>

                        <div className="flex flex-wrap gap-2 shrink-0">
                          {!isOrtu && item.status === 'Menunggu' && (
                            <>
                              <ClayButton
                                variant="primary"
                                size="sm"
                                className="min-h-[44px]"
                                onClick={() => handleProcessIzin(item, 'Disetujui')}
                              >
                                <i className="fa-solid fa-check mr-1"></i> Setujui
                              </ClayButton>
                              <ClayButton
                                variant="rose"
                                size="sm"
                                className="min-h-[44px]"
                                onClick={() => handleProcessIzin(item, 'Ditolak')}
                              >
                                <i className="fa-solid fa-xmark mr-1"></i> Tolak
                              </ClayButton>
                            </>
                          )}
                          {isOrtu && item.status === 'Menunggu' && item.orang_tua_id === user.id && (
                            <ClayButton
                              variant="rose"
                              size="sm"
                              className="min-h-[44px]"
                              onClick={() => handleCancelIzin(item)}
                            >
                              <i className="fa-solid fa-trash-can mr-1"></i> Batalkan
                            </ClayButton>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </ClayCard>
            </div>
          )}
        </>
      )}

      {/* Accessible React Modal: Buat Topik Kolaborasi Baru */}
      {showCreateModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-create-topic-title"
          onClick={(e) => {
            if (e.target === e.currentTarget && !creatingTopic) setShowCreateModal(false);
          }}
        >
          <ClayCard className="w-full max-w-lg p-5 sm:p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-300/60 dark:border-slate-700/60">
              <h2 id="modal-create-topic-title" className="text-base font-black text-[#0F172A] dark:text-[#F1F5F9]">
                Buat Topik Kolaborasi Baru
              </h2>
              <button
                type="button"
                onClick={() => !creatingTopic && setShowCreateModal(false)}
                aria-label="Tutup modal"
                className="min-h-[40px] min-w-[40px] rounded-xl neu-card-sm flex items-center justify-center text-[#475569] dark:text-[#94A3B8] cursor-pointer"
              >
                <i className="fa-solid fa-xmark"></i>
              </button>
            </div>

            <form onSubmit={handleCreateTopicSubmit} className="space-y-3.5 text-xs">
              <div>
                <label htmlFor="modal-topic-siswa" className="font-bold block mb-1 text-[#334155] dark:text-[#CBD5E1]">
                  Siswa *
                </label>
                {students.length > 8 && (
                  <input
                    type="search"
                    value={modalSiswaSearch}
                    onChange={(e) => setModalSiswaSearch(e.target.value)}
                    placeholder="Ketik nama atau kelas untuk menyaring..."
                    aria-label="Cari siswa di modal topik"
                    className="neu-input w-full px-3 py-2 mb-2 min-h-[40px] rounded-xl text-[#0F172A] dark:text-[#F1F5F9]"
                  />
                )}
                <select
                  id="modal-topic-siswa"
                  value={modalSiswaId}
                  onChange={(e) => setModalSiswaId(e.target.value)}
                  required
                  className="neu-input w-full px-3 py-2 min-h-[44px] rounded-xl text-[#0F172A] dark:text-[#F1F5F9]"
                >
                  {modalFilteredStudents.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.kelas} — {s.nama_siswa}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="modal-topic-kat" className="font-bold block mb-1 text-[#334155] dark:text-[#CBD5E1]">
                  Kategori *
                </label>
                <select
                  id="modal-topic-kat"
                  value={modalKategori}
                  onChange={(e) => setModalKategori(e.target.value as any)}
                  className="neu-input w-full px-3 py-2 min-h-[44px] rounded-xl text-[#0F172A] dark:text-[#F1F5F9]"
                >
                  <option value="Akademik">Akademik</option>
                  <option value="Kehadiran">Kehadiran</option>
                  <option value="Perilaku & BK">Perilaku & BK</option>
                  <option value="Umum">Umum</option>
                </select>
              </div>

              <div>
                <label htmlFor="modal-topic-judul" className="font-bold block mb-1 text-[#334155] dark:text-[#CBD5E1]">
                  Judul Topik *
                </label>
                <input
                  id="modal-topic-judul"
                  type="text"
                  required
                  value={modalJudul}
                  onChange={(e) => setModalJudul(e.target.value)}
                  placeholder="Contoh: Perkembangan tugas matematika..."
                  className="neu-input w-full px-3 py-2 min-h-[44px] rounded-xl text-[#0F172A] dark:text-[#F1F5F9]"
                />
              </div>

              <div>
                <label htmlFor="modal-topic-isi" className="font-bold block mb-1 text-[#334155] dark:text-[#CBD5E1]">
                  Pesan Pembuka *
                </label>
                <textarea
                  id="modal-topic-isi"
                  rows={3}
                  required
                  value={modalIsi}
                  onChange={(e) => setModalIsi(e.target.value)}
                  placeholder="Tulis pesan untuk memulai diskusi..."
                  className="neu-input w-full px-3 py-2 rounded-xl text-[#0F172A] dark:text-[#F1F5F9]"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <ClayButton
                  type="button"
                  variant="secondary"
                  size="md"
                  disabled={creatingTopic}
                  onClick={() => setShowCreateModal(false)}
                >
                  Batal
                </ClayButton>
                <ClayButton type="submit" variant="primary" size="md" loading={creatingTopic}>
                  Buat Topik
                </ClayButton>
              </div>
            </form>
          </ClayCard>
        </div>
      )}
    </div>
  );
}
