'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { supabase, isSchemaCacheOrMissingTableError } from '@/lib/supabaseClient';
import {
  CatatanKhususBkRecord,
  CATATAN_BK_KATEGORI,
  getCatatanBkCategoryMeta,
  getCatatanBkStatusBadgeClass,
  filterCatatanKhususRecords,
  normalizeClassKeyForMatch,
  normalizeRecordFromDb,
} from '@/lib/catatanKhususBk';

export interface CatatanBkFollowUpPanelProps {
  user: any;
  mode: 'pelapor' | 'wali-kelas';
  assignedKelas?: string;
}

function normalizeNameToken(name?: string | null): string {
  return String(name || '')
    .split(',')[0]
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

export default function CatatanBkFollowUpPanel({
  user,
  mode,
  assignedKelas,
}: CatatanBkFollowUpPanelProps) {
  const [records, setRecords] = useState<CatatanKhususBkRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [tableUnavailable, setTableUnavailable] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [kategoriFilter, setKategoriFilter] = useState<string>('all');
  const [kelasFilter, setKelasFilter] = useState<string>('all');
  const [isExpanded, setIsExpanded] = useState(true);

  const sekolahId = user?.sekolah_id || '';

  const fetchRecords = useCallback(async () => {
    if (!sekolahId) return;
    setLoading(true);
    try {
      let query = supabase
        .from('catatan_khusus_bk')
        .select('*')
        .eq('sekolah_id', sekolahId)
        .order('tanggal', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(150);

      if (mode === 'pelapor' && user?.id) {
        // Also fetch by nama_guru fallback if guru_id wasn't matched; filter cleanly in memory
      }

      const { data, error } = await query;
      if (error) {
        if (isSchemaCacheOrMissingTableError(error)) {
          setTableUnavailable(true);
          setRecords([]);
          return;
        }
        console.warn('[CatatanBkFollowUpPanel] fetch error:', error.message);
        return;
      }

      setTableUnavailable(false);
      const normalized = (data || []).map(normalizeRecordFromDb);

      if (mode === 'pelapor') {
        const myId = String(user?.id || '').trim();
        const myNameNorm = normalizeNameToken(user?.nama);
        const mine = normalized.filter(rec => {
          if (myId && rec.guru_id && String(rec.guru_id).trim() === myId) return true;
          if (myNameNorm && normalizeNameToken(rec.nama_guru) === myNameNorm) return true;
          return false;
        });
        setRecords(mine);
      } else {
        const targetKelasNorm = normalizeClassKeyForMatch(assignedKelas);
        const scoped = targetKelasNorm
          ? normalized.filter(rec => normalizeClassKeyForMatch(rec.kelas) === targetKelasNorm)
          : normalized;
        setRecords(scoped);
      }
    } catch (err) {
      if (isSchemaCacheOrMissingTableError(err)) {
        setTableUnavailable(true);
        setRecords([]);
      }
    } finally {
      setLoading(false);
    }
  }, [sekolahId, mode, user?.id, user?.nama, assignedKelas]);

  useEffect(() => {
    fetchRecords();
  }, [fetchRecords]);

  useEffect(() => {
    const handleRefresh = () => {
      fetchRecords();
    };
    window.addEventListener('sipjam:catatan_khusus_bk_updated', handleRefresh);
    window.addEventListener('sipjam:jurnal_bk_updated', handleRefresh);
    return () => {
      window.removeEventListener('sipjam:catatan_khusus_bk_updated', handleRefresh);
      window.removeEventListener('sipjam:jurnal_bk_updated', handleRefresh);
    };
  }, [fetchRecords]);

  const availableClasses = useMemo(() => {
    const set = new Set<string>();
    records.forEach(r => {
      if (r.kelas && r.kelas !== '-') set.add(r.kelas);
    });
    return Array.from(set).sort();
  }, [records]);

  const filteredRecords = useMemo(() => {
    return filterCatatanKhususRecords(records, {
      search,
      status: statusFilter,
      kategori: kategoriFilter,
      kelas: mode === 'wali-kelas' && !assignedKelas ? kelasFilter : 'all',
    });
  }, [records, search, statusFilter, kategoriFilter, kelasFilter, mode, assignedKelas]);

  const stats = useMemo(() => {
    let baru = 0;
    let diproses = 0;
    let selesai = 0;
    records.forEach(r => {
      if (r.status_bk === 'Selesai') selesai += 1;
      else if (r.status_bk === 'Diproses') diproses += 1;
      else baru += 1;
    });
    return { total: records.length, baru, diproses, selesai };
  }, [records]);

  if (tableUnavailable) {
    return null;
  }

  const title =
    mode === 'pelapor'
      ? 'Riwayat Catatan Khusus BK & Hasil Tindak Lanjut'
      : `Catatan Khusus & Tindak Lanjut BK ${assignedKelas ? `Kelas ${assignedKelas}` : 'Kelas Binaan'}`;

  const subtitle =
    mode === 'pelapor'
      ? 'Pantau status dan hasil tindak lanjut dari Guru BK atas siswa yang Anda laporkan melalui Jurnal KBM.'
      : 'Seluruh laporan catatan khusus dari guru mata pelajaran beserta hasil tindak lanjut Guru BK untuk siswa kelas binaan Anda.';

  return (
    <div className="neu-card p-4 sm:p-5 rounded-3xl mb-4 space-y-3.5 no-print">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-start gap-2.5">
          <div className="w-9 h-9 rounded-xl neu-inset flex items-center justify-center shrink-0 text-[#0F766E] dark:text-[#14B8A6]">
            <i className="fa-solid fa-heart-pulse text-sm"></i>
          </div>
          <div>
            <h3 className="text-xs sm:text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9] flex items-center gap-2 flex-wrap">
              <span>{title}</span>
              <span className="text-[10px] font-bold font-num px-2 py-0.5 rounded-full neu-inset text-[#0F766E] dark:text-[#14B8A6]">
                {stats.total} Laporan
              </span>
              {stats.selesai > 0 && (
                <span className="text-[10px] font-bold font-num px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-800 dark:text-emerald-300">
                  {stats.selesai} Selesai
                </span>
              )}
              {stats.diproses > 0 && (
                <span className="text-[10px] font-bold font-num px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-800 dark:text-sky-300">
                  {stats.diproses} Diproses
                </span>
              )}
            </h3>
            <p className="text-[11px] text-[#475569] dark:text-[#94A3B8] mt-0.5">{subtitle}</p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 self-end sm:self-auto shrink-0">
          <button
            type="button"
            onClick={fetchRecords}
            disabled={loading}
            className="neu-btn px-2.5 py-1.5 min-h-[36px] rounded-xl text-[11px] font-bold text-[#475569] dark:text-[#CBD5E1] flex items-center gap-1.5 cursor-pointer"
            title="Muat ulang status tindak lanjut BK"
          >
            <i className={`fa-solid fa-rotate ${loading ? 'fa-spin' : ''}`}></i>
            <span className="hidden sm:inline">Muat Ulang</span>
          </button>
          <button
            type="button"
            onClick={() => setIsExpanded(prev => !prev)}
            className="neu-btn px-2.5 py-1.5 min-h-[36px] rounded-xl text-[11px] font-bold text-[#0F766E] dark:text-[#14B8A6] flex items-center gap-1 cursor-pointer"
          >
            <i className={`fa-solid ${isExpanded ? 'fa-chevron-up' : 'fa-chevron-down'}`}></i>
            <span>{isExpanded ? 'Sembunyikan' : 'Tampilkan'}</span>
          </button>
        </div>
      </div>

      {isExpanded && (
        <div className="space-y-3">
          {/* Filter Bar */}
          {records.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
              <div className="relative sm:col-span-2 lg:col-span-1">
                <i className="fa-solid fa-magnifying-glass absolute left-3 top-3 text-[#475569] dark:text-[#94A3B8] text-xs"></i>
                <input
                  type="text"
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  placeholder="Cari siswa / catatan..."
                  className="neu-input w-full pl-8 pr-3 py-2 min-h-[38px] rounded-xl text-xs"
                />
              </div>

              <select
                value={statusFilter}
                onChange={e => setStatusFilter(e.target.value)}
                className="neu-input px-3 py-2 min-h-[38px] rounded-xl text-xs font-semibold"
              >
                <option value="all">Semua Status BK</option>
                <option value="Baru">Baru ({stats.baru})</option>
                <option value="Diproses">Diproses ({stats.diproses})</option>
                <option value="Selesai">Selesai ({stats.selesai})</option>
              </select>

              <select
                value={kategoriFilter}
                onChange={e => setKategoriFilter(e.target.value)}
                className="neu-input px-3 py-2 min-h-[38px] rounded-xl text-xs font-semibold"
              >
                <option value="all">Semua Kategori</option>
                {CATATAN_BK_KATEGORI.map(cat => (
                  <option key={cat.value} value={cat.value}>
                    {cat.label}
                  </option>
                ))}
              </select>

              {mode === 'wali-kelas' && !assignedKelas && availableClasses.length > 0 && (
                <select
                  value={kelasFilter}
                  onChange={e => setKelasFilter(e.target.value)}
                  className="neu-input px-3 py-2 min-h-[38px] rounded-xl text-xs font-semibold"
                >
                  <option value="all">Semua Kelas</option>
                  {availableClasses.map(k => (
                    <option key={k} value={k}>
                      Kelas {k}
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}

          {/* Content List */}
          {loading && records.length === 0 ? (
            <div className="neu-inset p-4 rounded-2xl text-center text-xs text-[#475569] dark:text-[#94A3B8]">
              <i className="fa-solid fa-spinner fa-spin mr-1.5"></i> Memuat data catatan khusus BK...
            </div>
          ) : filteredRecords.length === 0 ? (
            <div className="neu-inset p-4 rounded-2xl text-center text-xs text-[#475569] dark:text-[#94A3B8]">
              {records.length === 0
                ? mode === 'pelapor'
                  ? 'Belum ada catatan khusus guru BK yang Anda laporkan melalui Jurnal KBM.'
                  : 'Belum ada laporan catatan khusus guru BK untuk siswa di kelas binaan ini.'
                : 'Tidak ada catatan yang cocok dengan filter pencarian.'}
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1 custom-scroll">
              {filteredRecords.map(rec => {
                const catMeta = getCatatanBkCategoryMeta(rec.kategori);
                const hasFollowUp = Boolean((rec.tindak_lanjut_bk || '').trim() || rec.status_bk !== 'Baru');
                return (
                  <div
                    key={rec.id}
                    className="neu-card-sm p-3.5 rounded-2xl space-y-2.5 text-xs"
                  >
                    {/* Top Row */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-bold font-num text-[#0F766E] dark:text-[#14B8A6]">
                          {rec.tanggal}
                        </span>
                        <span className="px-2 py-0.5 rounded-md neu-inset font-bold font-num text-[10px] text-[#0F172A] dark:text-[#F1F5F9]">
                          Kelas {rec.kelas}
                        </span>
                        <span className="font-semibold text-[#334155] dark:text-[#CBD5E1]">
                          {rec.mapel}
                        </span>
                        {mode === 'wali-kelas' && (
                          <span className="text-[11px] text-[#475569] dark:text-[#94A3B8]">
                            • Pelapor: <strong className="text-[#0F172A] dark:text-[#F1F5F9]">{rec.nama_guru}</strong>
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${catMeta.badgeClass}`}>
                          <i className={`fa-solid ${catMeta.icon} text-[9px]`}></i>
                          <span>{catMeta.label}</span>
                        </span>
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${getCatatanBkStatusBadgeClass(rec.status_bk)}`}>
                          <span>Status BK: {rec.status_bk}</span>
                        </span>
                      </div>
                    </div>

                    {/* Students Chips */}
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[10px] font-bold text-[#475569] dark:text-[#94A3B8] mr-0.5">
                        Siswa:
                      </span>
                      {rec.peserta_didik.length > 0 ? (
                        rec.peserta_didik.map((s, idx) => (
                          <span
                            key={s.id || `${s.nama_siswa}-${idx}`}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg neu-inset text-[11px] font-semibold text-[#0F172A] dark:text-[#F1F5F9]"
                          >
                            <span>{s.nama_siswa}</span>
                            {s.nisn && (
                              <span className="text-[9px] text-[#475569] dark:text-[#94A3B8] font-num">
                                ({s.nisn})
                              </span>
                            )}
                          </span>
                        ))
                      ) : (
                        <span className="font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                          {rec.nama_siswa_ringkas}
                        </span>
                      )}
                    </div>

                    {/* Teacher's Original Note */}
                    <div className="neu-inset p-2.5 rounded-xl text-[#334155] dark:text-[#CBD5E1] leading-relaxed">
                      <span className="font-bold text-[10px] uppercase tracking-wide text-[#475569] dark:text-[#94A3B8] block mb-0.5">
                        Catatan Guru:
                      </span>
                      {rec.catatan}
                    </div>

                    {/* BK Follow-Up Result */}
                    {hasFollowUp ? (
                      <div className="p-3 rounded-xl bg-emerald-500/10 dark:bg-emerald-500/15 border border-emerald-500/25 space-y-1">
                        <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] font-bold text-emerald-800 dark:text-emerald-300">
                          <span className="flex items-center gap-1.5">
                            <i className="fa-solid fa-check-double"></i>
                            <span>Hasil Tindak Lanjut Guru BK</span>
                          </span>
                          {rec.ditangani_oleh && (
                            <span className="text-[10px] font-semibold opacity-90">
                              Ditangani oleh: {rec.ditangani_oleh}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#0F172A] dark:text-[#F1F5F9] leading-relaxed">
                          {(rec.tindak_lanjut_bk || '').trim() ||
                            (rec.status_bk === 'Diproses'
                              ? 'Laporan sedang dalam proses penanganan oleh Guru BK.'
                              : 'Penanganan oleh Guru BK telah ditandai selesai.')}
                        </p>
                      </div>
                    ) : (
                      <div className="px-3 py-2 rounded-xl bg-amber-500/10 border border-amber-500/20 text-[11px] text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                        <i className="fa-solid fa-hourglass-half"></i>
                        <span>Menunggu peninjauan &amp; hasil tindak lanjut dari Guru BK.</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
