'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { masterSupabase } from '@/lib/supabaseClient';
import type { SatelliteSchool } from '@/lib/supabaseClient';
import type { AppUser } from '@/types/user';
import ClayCard from './ClayCard';
import ClayButton from './ClayButton';
import { getWitaDateStr, getWitaDateLong, getWitaStartOfDay, getWitaEndOfDay } from '@/lib/wita';
import { PrintHeader, PrintSignature } from './PrintHeader';
import { triggerPrintWithGps } from '@/utils/printWithGps';

export interface DinasDashboardProps {
  user: AppUser;
  onSelectSchool?: (school: SatelliteSchool) => void;
  onSelectTargetSchool?: (school: SatelliteSchool) => void;
  satelliteSchools?: SatelliteSchool[];
  schools?: SatelliteSchool[];
  setView?: (viewId: string) => void;
}

export interface SchoolAttendanceMetrics {
  school: SatelliteSchool;
  totalGuru: number;
  hadirGuru: number;
  guruPct: number;
  totalSiswa: number;
  hadirSiswa: number;
  siswaPct: number;
  alpaSiswa: number;
  alpaPct: number;
  jurnalCount: number;
  needsAttention: boolean;
  attentionReason?: string;
  isOnline: boolean;
}

export const DinasDashboard: React.FC<DinasDashboardProps> = ({
  user,
  onSelectSchool,
  onSelectTargetSchool,
  satelliteSchools: propSatelliteSchools,
  schools: propSchools,
  setView: _setView,
}) => {
  const userRegion = useMemo(() => {
    return (user?.kota_kabupaten || '').trim();
  }, [user?.kota_kabupaten]);
  const assignedRegion = userRegion;

  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [scopedSchools, setScopedSchools] = useState<SatelliteSchool[]>([]);
  const [schoolMetrics, setSchoolMetrics] = useState<SchoolAttendanceMetrics[]>([]);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<'semua' | 'aktif' | 'perhatian' | 'nonaktif'>('semua');
  const [lastRefreshed, setLastRefreshed] = useState<string>('');

  const handleDrilldown = useCallback((school: SatelliteSchool) => {
    if (onSelectSchool) {
      onSelectSchool(school);
    } else if (onSelectTargetSchool) {
      onSelectTargetSchool(school);
    }
  }, [onSelectSchool, onSelectTargetSchool]);

  const fetchDashboardData = useCallback(async () => {
    if (!assignedRegion) {
      setLoading(false);
      setRefreshing(false);
      return;
    }

    try {
      // 1. Resolve schools in assigned region
      let rawSchools: SatelliteSchool[] = [];

      const providedSchools = propSatelliteSchools || propSchools;
      if (providedSchools && providedSchools.length > 0) {
        rawSchools = providedSchools;
      } else {
        try {
          const { data: regData, error: regErr } = await masterSupabase
            .from('sekolah_registry')
            .select('*')
            .order('nama', { ascending: true });
          if (!regErr && regData && regData.length > 0) {
            rawSchools = regData as SatelliteSchool[];
          }
        } catch (_) {}

        if (rawSchools.length === 0) {
          try {
            const { data: schData } = await masterSupabase
              .from('sekolah')
              .select('*')
              .order('nama', { ascending: true });
            if (schData && schData.length > 0) {
              rawSchools = schData.map((s: any) => ({
                id: s.id,
                nama: s.nama,
                npsn: s.npsn,
                kota_kabupaten: s.kota_kabupaten,
                provinsi: s.provinsi,
                vercel_url: s.vercel_url || s.website || null,
                supabase_url: s.supabase_url || null,
                supabase_anon_key: s.supabase_anon_key || null,
                status: s.status || 'aktif',
              }));
            }
          } catch (_) {}
        }
      }

      // Strict client-side region scoping (Zero leakage to or from other regions)
      const normalizedAssigned = assignedRegion.toLowerCase();
      const regionFilteredSchools = rawSchools.filter((s) => {
        const schRegion = (s.kota_kabupaten || '').trim().toLowerCase();
        return schRegion === normalizedAssigned;
      });

      setScopedSchools(regionFilteredSchools);

      if (regionFilteredSchools.length === 0) {
        setSchoolMetrics([]);
        setLoading(false);
        setRefreshing(false);
        setLastRefreshed(new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }));
        return;
      }

      const schoolIds = regionFilteredSchools.map((s) => s.id);
      const todayStr = getWitaDateStr();
      const todayStart = getWitaStartOfDay(todayStr);
      const todayEnd = getWitaEndOfDay(todayStr);

      // 2. Query transactional attendance & school data in parallel across all schools
      const [
        guruRes,
        siswaRes,
        presensiGuruRes,
        presensiSiswaRes,
        absensiRes,
        jurnalRes,
      ] = await Promise.all([
        // Teachers per school
        (async () => {
          try {
            const { data } = await masterSupabase
              .from('data_guru')
              .select('id, nama_guru, sekolah_id')
              .in('sekolah_id', schoolIds);
            return data || [];
          } catch (_) {
            return [];
          }
        })(),

        // Students per school
        (async () => {
          try {
            const { data } = await masterSupabase
              .from('data_siswa')
              .select('id, nama_siswa, nisn, sekolah_id')
              .in('sekolah_id', schoolIds);
            return data || [];
          } catch (_) {
            return [];
          }
        })(),

        // Presensi Guru today (approved or verified)
        (async () => {
          try {
            const { data } = await masterSupabase
              .from('presensi_guru')
              .select('id, nama_guru, sekolah_id, jenis_presensi, status_verifikasi, timestamp')
              .in('sekolah_id', schoolIds)
              .gte('timestamp', todayStart)
              .lte('timestamp', todayEnd)
              .in('status_verifikasi', ['Disetujui', 'Diverifikasi']);
            return data || [];
          } catch (_) {
            return [];
          }
        })(),

        // Presensi Siswa Gate / QR today (status datang)
        (async () => {
          try {
            const { data } = await masterSupabase
              .from('presensi_siswa')
              .select('id, siswa_id, nisn, sekolah_id, status, tanggal')
              .in('sekolah_id', schoolIds)
              .eq('tanggal', todayStr)
              .eq('status', 'datang');
            return data || [];
          } catch (_) {
            return [];
          }
        })(),

        // Absensi Siswa Kelas today (detecting Alpa / Bolos)
        (async () => {
          try {
            const { data } = await masterSupabase
              .from('absensi')
              .select('id, siswa_id, sekolah_id, status, tanggal')
              .in('sekolah_id', schoolIds)
              .eq('tanggal', todayStr);
            return data || [];
          } catch (_) {
            return [];
          }
        })(),

        // Class Journals recorded today
        (async () => {
          try {
            const { data } = await masterSupabase
              .from('jurnal_pembelajaran')
              .select('id, nama_guru, sekolah_id, kelas, mapel, tanggal')
              .in('sekolah_id', schoolIds)
              .eq('tanggal', todayStr);
            return data || [];
          } catch (_) {
            return [];
          }
        })(),
      ]);

      // 3. Aggregate metrics per school
      const computed: SchoolAttendanceMetrics[] = regionFilteredSchools.map((school) => {
        const schoolTeachers = (guruRes as any[]).filter((g) => g.sekolah_id === school.id);
        const schoolStudents = (siswaRes as any[]).filter((s) => s.sekolah_id === school.id);

        const schoolTeacherPresensi = (presensiGuruRes as any[]).filter((p) => p.sekolah_id === school.id);
        const distinctHadirGuru = new Set(
          schoolTeacherPresensi
            .filter((p) => !p.jenis_presensi || ['Sekolah', 'Hadir', 'Dinas Luar', 'Tepat Waktu', 'Terlambat'].includes(p.jenis_presensi))
            .map((p) => (p.nama_guru || '').trim().toLowerCase())
        ).size;

        const schoolStudentPresensi = (presensiSiswaRes as any[]).filter((p) => p.sekolah_id === school.id);
        const distinctHadirSiswa = new Set(
          schoolStudentPresensi.map((p) => p.siswa_id || p.nisn)
        ).size;

        const schoolAbsensi = (absensiRes as any[]).filter((a) => a.sekolah_id === school.id);
        const alpaSiswaCount = schoolAbsensi.filter(
          (a) => a.status === 'Alpa' || a.status === 'Bolos' || a.status === 'A'
        ).length;

        const schoolJurnal = (jurnalRes as any[]).filter((j) => j.sekolah_id === school.id);

        const totalGuru = schoolTeachers.length;
        const totalSiswa = schoolStudents.length;
        const guruPct = totalGuru > 0 ? Math.round((distinctHadirGuru / totalGuru) * 100) : 0;
        const siswaPct = totalSiswa > 0 ? Math.round((distinctHadirSiswa / totalSiswa) * 100) : 0;
        const alpaPct = totalSiswa > 0 ? Math.round((alpaSiswaCount / totalSiswa) * 100) : 0;

        const isOnline = (school.status || 'aktif').toLowerCase() !== 'nonaktif';

        // Attention needed rule:
        // 1. High student absence (> 10%)
        // 2. Low teacher attendance (< 70%) on non-zero teachers
        // 3. School status inactive
        const isNonaktif = (school.status || '').toLowerCase() === 'nonaktif';
        const hasHighAlpa = alpaPct >= 10;
        const hasLowGuru = totalGuru > 0 && guruPct < 70;
        const needsAttention = isNonaktif || hasHighAlpa || hasLowGuru;

        let attentionReason = '';
        if (isNonaktif) {
          attentionReason = 'Sekolah Nonaktif';
        } else if (hasHighAlpa) {
          attentionReason = `Alpa Siswa Tinggi (${alpaPct}%)`;
        } else if (hasLowGuru) {
          attentionReason = `Kehadiran Guru Rendah (${guruPct}%)`;
        }

        return {
          school,
          totalGuru,
          hadirGuru: distinctHadirGuru,
          guruPct,
          totalSiswa,
          hadirSiswa: distinctHadirSiswa,
          siswaPct,
          alpaSiswa: alpaSiswaCount,
          alpaPct,
          jurnalCount: schoolJurnal.length,
          needsAttention,
          attentionReason,
          isOnline,
        };
      });

      setSchoolMetrics(computed);
      setLastRefreshed(new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }));
    } catch (err) {
      console.error('[DinasDashboard] Error fetching cross-school regional data:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [assignedRegion, propSatelliteSchools]);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await fetchDashboardData();
  };

  const handlePrintSummary = async () => {
    await triggerPrintWithGps({
      onErrorAlert: () => {
        window.print();
      },
    });
  };

  // Aggregated Overall Totals
  const aggregates = useMemo(() => {
    const totalSekolah = scopedSchools.length;
    const activeSekolahCount = scopedSchools.filter(
      (s) => (s.status || 'aktif').toLowerCase() !== 'nonaktif'
    ).length;
    const nonActiveSekolahCount = totalSekolah - activeSekolahCount;

    let totalSemuaGuru = 0;
    let totalHadirGuru = 0;
    let totalSemuaSiswa = 0;
    let totalHadirSiswa = 0;
    let totalAlpaSiswa = 0;
    let totalJurnal = 0;
    let onlineSatelitCount = 0;
    let attentionSchoolsCount = 0;

    for (const m of schoolMetrics) {
      totalSemuaGuru += m.totalGuru;
      totalHadirGuru += m.hadirGuru;
      totalSemuaSiswa += m.totalSiswa;
      totalHadirSiswa += m.hadirSiswa;
      totalAlpaSiswa += m.alpaSiswa;
      totalJurnal += m.jurnalCount;
      if (m.isOnline) onlineSatelitCount++;
      if (m.needsAttention) attentionSchoolsCount++;
    }

    const aggregateGuruPct =
      totalSemuaGuru > 0 ? Math.round((totalHadirGuru / totalSemuaGuru) * 100) : 0;
    const aggregateSiswaPct =
      totalSemuaSiswa > 0 ? Math.round((totalHadirSiswa / totalSemuaSiswa) * 100) : 0;

    return {
      totalSekolah,
      activeSekolahCount,
      nonActiveSekolahCount,
      totalSemuaGuru,
      totalHadirGuru,
      aggregateGuruPct,
      totalSemuaSiswa,
      totalHadirSiswa,
      aggregateSiswaPct,
      totalAlpaSiswa,
      totalJurnal,
      onlineSatelitCount,
      attentionSchoolsCount,
    };
  }, [scopedSchools, schoolMetrics]);

  // Filtered List based on Search & Status
  const filteredMetrics = useMemo(() => {
    return schoolMetrics.filter((m) => {
      // 1. Search Query (Nama Sekolah / NPSN)
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesName = (m.school.nama || '').toLowerCase().includes(q);
        const matchesNpsn = (m.school.npsn || '').toLowerCase().includes(q);
        if (!matchesName && !matchesNpsn) return false;
      }

      // 2. Status Filter
      if (statusFilter === 'aktif') {
        return m.isOnline;
      }
      if (statusFilter === 'perhatian') {
        return m.needsAttention;
      }
      if (statusFilter === 'nonaktif') {
        return !m.isOnline;
      }

      return true;
    });
  }, [schoolMetrics, searchQuery, statusFilter]);

  const todayLong = useMemo(() => getWitaDateLong(), []);

  // If no region assigned by Superadmin
  if (!assignedRegion) {
    return (
      <div className="w-full max-w-4xl mx-auto py-10 px-4">
        <ClayCard variant="rose" rounded="3xl" className="p-8 text-center space-y-4 shadow-xl">
          <div className="w-16 h-16 rounded-full bg-rose-100 dark:bg-rose-900/50 text-rose-600 dark:text-rose-300 mx-auto flex items-center justify-center text-2xl shadow-inner">
            <i className="fa-solid fa-triangle-exclamation"></i>
          </div>
          <h2 className="text-xl sm:text-2xl font-black text-rose-950 dark:text-rose-100">
            Wilayah Binaan Belum Ditetapkan
          </h2>
          <p className="text-sm text-rose-800 dark:text-rose-200 max-w-lg mx-auto leading-relaxed">
            Akun <b>Dinas Pendidikan</b> Anda belum memiliki penugasan daerah binaan (<code>kota_kabupaten</code>). 
            Silakan hubungi <b>Superadmin SIPJAM</b> untuk menetapkan daerah binaan pada akun Anda agar dapat memantau sekolah.
          </p>
        </ClayCard>
      </div>
    );
  }

  return (
    <div className="space-y-3.5 sm:space-y-6">
      {/* --------------------------------------------------------------------- */}
      {/* 1. TOP EXECUTIVE HEADER BANNER (SCREEN ONLY)                          */}
      {/* --------------------------------------------------------------------- */}
      <ClayCard variant="default" rounded="3xl" className="p-3.5 sm:p-6 no-print">
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-2.5 sm:gap-4">
          <div className="space-y-1.5 sm:space-y-2">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <span className="inline-flex items-center gap-1 sm:gap-1.5 px-2 py-0.5 sm:px-3 sm:py-1 rounded-full text-[10px] sm:text-xs font-black uppercase tracking-wider neu-inset text-[#0F766E] dark:text-teal-300">
                <i className="fa-solid fa-building-columns text-[10px] sm:text-[11px]"></i>
                Dinas Pendidikan
              </span>
              <span className="inline-flex items-center gap-1 sm:gap-1.5 px-2 py-0.5 sm:px-3 sm:py-1 rounded-full text-[10px] sm:text-xs font-bold neu-inset text-emerald-800 dark:text-emerald-300">
                <i className="fa-solid fa-map-location-dot text-[#0F766E] dark:text-teal-400 text-[10px] sm:text-[11px]"></i>
                Wilayah Binaan: <strong>{assignedRegion}</strong>
              </span>
            </div>
            <div>
              <h1 className="text-base sm:text-2xl lg:text-3xl font-black text-[#0F172A] dark:text-[#F1F5F9] tracking-tight leading-snug sm:leading-tight">
                Dashboard Eksekutif Pemantauan Wilayah
              </h1>
              <p className="text-[11px] sm:text-sm text-[#475569] dark:text-[#CBD5E1] font-medium flex flex-wrap items-center gap-1.5 sm:gap-2 mt-0.5">
                <span>{todayLong}</span>
                {lastRefreshed && (
                  <>
                    <span>&bull;</span>
                    <span className="text-[10px] sm:text-[11px] font-num text-[#475569] dark:text-[#94A3B8]">
                      Diperbarui {lastRefreshed} WITA
                    </span>
                  </>
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5 flex-wrap w-full sm:w-auto">
            <ClayButton
              variant="mint"
              size="sm"
              icon="fa-arrows-rotate"
              loading={refreshing}
              onClick={handleRefresh}
              title="Perbarui data kehadiran satelit sekarang"
            >
              Segarkan
            </ClayButton>
            <ClayButton
              variant="primary"
              size="sm"
              icon="fa-print"
              onClick={handlePrintSummary}
              title="Cetak laporan rekapitulasi resmi dinas wilayah binaan"
            >
              Cetak Rekap Wilayah
            </ClayButton>
          </div>
        </div>
      </ClayCard>

      {/* --------------------------------------------------------------------- */}
      {/* 2. 5 KEY AGGREGATE METRIC CARDS (SCREEN ONLY)                        */}
      {/* --------------------------------------------------------------------- */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-2 sm:gap-4 no-print">
        {/* Card 1: Total Sekolah Binaan */}
        <ClayCard variant="mint" rounded="2xl" className="p-2.5 sm:p-4 flex flex-col justify-between">
          <div className="flex justify-between items-start gap-1.5">
            <div className="min-w-0">
              <p className="text-[10px] sm:text-[11px] font-bold text-[#0F766E] dark:text-teal-300 uppercase tracking-wider truncate">
                Total Sekolah
              </p>
              <h3 className="text-lg sm:text-3xl font-black font-num text-[#0F172A] dark:text-[#F1F5F9] mt-0.5 sm:mt-1 leading-tight">
                {aggregates.totalSekolah}
              </h3>
            </div>
            <div className="w-7 h-7 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl neu-inset text-[#0F766E] dark:text-teal-300 flex items-center justify-center text-xs sm:text-lg shrink-0">
              <i className="fa-solid fa-school"></i>
            </div>
          </div>
          <div className="mt-2 pt-2 sm:mt-3 sm:pt-2.5 border-t border-slate-300/60 dark:border-slate-700/60 text-[10px] sm:text-[11px] font-medium font-num text-[#475569] dark:text-[#94A3B8] truncate">
            <span>{aggregates.activeSekolahCount} Aktif</span> &bull;{' '}
            <span>{aggregates.nonActiveSekolahCount} Nonaktif</span>
          </div>
        </ClayCard>

        {/* Card 2: Kehadiran Guru Hari Ini */}
        <ClayCard variant="blue" rounded="2xl" className="p-2.5 sm:p-4 flex flex-col justify-between">
          <div className="flex justify-between items-start gap-1.5">
            <div className="min-w-0">
              <p className="text-[10px] sm:text-[11px] font-bold text-sky-700 dark:text-sky-300 uppercase tracking-wider truncate">
                Hadir Guru Hari Ini
              </p>
              <h3 className="text-lg sm:text-3xl font-black font-num text-[#0F172A] dark:text-[#F1F5F9] mt-0.5 sm:mt-1 leading-tight">
                {aggregates.aggregateGuruPct}%
              </h3>
            </div>
            <div className="w-7 h-7 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl neu-inset text-sky-700 dark:text-sky-300 flex items-center justify-center text-xs sm:text-lg shrink-0">
              <i className="fa-solid fa-chalkboard-user"></i>
            </div>
          </div>
          <div className="mt-2 sm:mt-3 space-y-1 sm:space-y-1.5">
            <div className="w-full neu-inset rounded-full h-1.5 sm:h-2 overflow-hidden p-0.5">
              <div
                className="bg-sky-600 dark:bg-sky-400 h-full rounded-full transition-all duration-500"
                style={{ width: `${Math.min(100, aggregates.aggregateGuruPct)}%` }}
              ></div>
            </div>
            <p className="text-[10px] sm:text-[11px] font-medium font-num text-[#475569] dark:text-[#94A3B8] truncate">
              {aggregates.totalHadirGuru} dari {aggregates.totalSemuaGuru} Guru
            </p>
          </div>
        </ClayCard>

        {/* Card 3: Kehadiran Siswa Hari Ini */}
        <ClayCard variant="purple" rounded="2xl" className="p-2.5 sm:p-4 flex flex-col justify-between">
          <div className="flex justify-between items-start gap-1.5">
            <div className="min-w-0">
              <p className="text-[10px] sm:text-[11px] font-bold text-[#0F766E] dark:text-teal-300 uppercase tracking-wider truncate">
                Hadir Siswa Hari Ini
              </p>
              <h3 className="text-lg sm:text-3xl font-black font-num text-[#0F172A] dark:text-[#F1F5F9] mt-0.5 sm:mt-1 leading-tight">
                {aggregates.aggregateSiswaPct}%
              </h3>
            </div>
            <div className="w-7 h-7 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl neu-inset text-[#0F766E] dark:text-teal-300 flex items-center justify-center text-xs sm:text-lg shrink-0">
              <i className="fa-solid fa-user-graduate"></i>
            </div>
          </div>
          <div className="mt-2 sm:mt-3 space-y-1 sm:space-y-1.5">
            <div className="w-full neu-inset rounded-full h-1.5 sm:h-2 overflow-hidden p-0.5">
              <div
                className="bg-[#0F766E] dark:bg-teal-400 h-full rounded-full transition-all duration-500"
                style={{ width: `${Math.min(100, aggregates.aggregateSiswaPct)}%` }}
              ></div>
            </div>
            <p className="text-[10px] sm:text-[11px] font-medium font-num text-[#475569] dark:text-[#94A3B8] truncate">
              {aggregates.totalHadirSiswa} dari {aggregates.totalSemuaSiswa} Siswa
            </p>
          </div>
        </ClayCard>

        {/* Card 4: Kesehatan Satelit */}
        <ClayCard variant="peach" rounded="2xl" className="p-2.5 sm:p-4 flex flex-col justify-between">
          <div className="flex justify-between items-start gap-1.5">
            <div className="min-w-0">
              <p className="text-[10px] sm:text-[11px] font-bold text-amber-700 dark:text-amber-300 uppercase tracking-wider truncate">
                Kesehatan Satelit
              </p>
              <h3 className="text-lg sm:text-3xl font-black font-num text-[#0F172A] dark:text-[#F1F5F9] mt-0.5 sm:mt-1 leading-tight">
                {aggregates.onlineSatelitCount}/{aggregates.totalSekolah}
              </h3>
            </div>
            <div className="w-7 h-7 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl neu-inset text-amber-700 dark:text-amber-300 flex items-center justify-center text-xs sm:text-lg shrink-0">
              <i className="fa-solid fa-satellite-dish"></i>
            </div>
          </div>
          <div className="mt-2 pt-2 sm:mt-3 sm:pt-2.5 border-t border-slate-300/60 dark:border-slate-700/60 text-[10px] sm:text-[11px] font-medium text-[#475569] dark:text-[#94A3B8] flex items-center gap-1.5 min-w-0">
            <span
              className={`w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full shrink-0 ${
                aggregates.onlineSatelitCount === aggregates.totalSekolah
                  ? 'bg-emerald-500 animate-pulse'
                  : 'bg-amber-500'
              }`}
            ></span>
            <span className="truncate">
              {aggregates.onlineSatelitCount === aggregates.totalSekolah
                ? 'Semua Satelit Terhubung'
                : `${aggregates.totalSekolah - aggregates.onlineSatelitCount} Perlu Perhatian`}
            </span>
          </div>
        </ClayCard>

        {/* Card 5: Sekolah Perlu Perhatian */}
        <ClayCard variant="rose" rounded="2xl" className="p-2.5 sm:p-4 flex flex-col justify-between col-span-2 lg:col-span-1">
          <div className="flex justify-between items-start gap-1.5">
            <div className="min-w-0">
              <p className="text-[10px] sm:text-[11px] font-bold text-rose-700 dark:text-rose-300 uppercase tracking-wider truncate">
                Perlu Perhatian
              </p>
              <h3 className="text-lg sm:text-3xl font-black font-num text-[#0F172A] dark:text-[#F1F5F9] mt-0.5 sm:mt-1 leading-tight">
                {aggregates.attentionSchoolsCount}
              </h3>
            </div>
            <div className="w-7 h-7 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl neu-inset text-rose-700 dark:text-rose-300 flex items-center justify-center text-xs sm:text-lg shrink-0">
              <i className="fa-solid fa-triangle-exclamation"></i>
            </div>
          </div>
          <div className="mt-2 pt-2 sm:mt-3 sm:pt-2.5 border-t border-slate-300/60 dark:border-slate-700/60 text-[10px] sm:text-[11px] font-medium text-[#475569] dark:text-[#94A3B8] truncate">
            {aggregates.attentionSchoolsCount === 0
              ? 'Seluruh Sekolah Terkendali'
              : 'Alpa Tinggi / Guru Rendah'}
          </div>
        </ClayCard>
      </div>

      {/* --------------------------------------------------------------------- */}
      {/* 3. SEARCH & FILTERS BAR (STRICTLY SCOPED TO REGION) (SCREEN ONLY)     */}
      {/* --------------------------------------------------------------------- */}
      <ClayCard variant="default" rounded="2xl" className="p-3 sm:p-4 no-print space-y-2.5 sm:space-y-3">
        <div className="flex flex-col md:flex-row justify-between items-stretch md:items-center gap-2 sm:gap-3">
          {/* Search Field */}
          <div className="relative flex-1">
            <i className="fa-solid fa-magnifying-glass absolute left-3 sm:left-3.5 top-1/2 -translate-y-1/2 text-[#475569] dark:text-[#94A3B8] text-[11px] sm:text-xs"></i>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={`Cari nama sekolah / NPSN di ${assignedRegion}...`}
              className="neu-input w-full pl-8 sm:pl-9 pr-8 py-1.5 sm:py-2 text-xs sm:text-sm rounded-xl text-[#0F172A] dark:text-[#F1F5F9]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#475569] hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:text-[#F1F5F9] text-xs"
              >
                <i className="fa-solid fa-circle-xmark"></i>
              </button>
            )}
          </div>

          {/* Status Filter Buttons */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => setStatusFilter('semua')}
              className={`neu-btn px-2.5 py-1.5 sm:px-3 sm:py-2 min-h-[34px] sm:min-h-[40px] rounded-xl text-[11px] sm:text-xs font-bold transition-all ${
                statusFilter === 'semua'
                  ? 'neu-btn-primary text-white'
                  : 'text-[#334155] dark:text-[#CBD5E1]'
              }`}
            >
              Semua ({schoolMetrics.length})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('aktif')}
              className={`neu-btn px-2.5 py-1.5 sm:px-3 sm:py-2 min-h-[34px] sm:min-h-[40px] rounded-xl text-[11px] sm:text-xs font-bold transition-all ${
                statusFilter === 'aktif'
                  ? 'neu-btn-primary text-white'
                  : 'text-emerald-700 dark:text-emerald-300'
              }`}
            >
              Aktif ({aggregates.activeSekolahCount})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('perhatian')}
              className={`neu-btn px-2.5 py-1.5 sm:px-3 sm:py-2 min-h-[34px] sm:min-h-[40px] rounded-xl text-[11px] sm:text-xs font-bold transition-all ${
                statusFilter === 'perhatian'
                  ? 'neu-tab-active text-rose-700 dark:text-rose-300 ring-1 ring-rose-500/40'
                  : 'text-rose-700 dark:text-rose-300'
              }`}
            >
              Perlu Perhatian ({aggregates.attentionSchoolsCount})
            </button>
            {aggregates.nonActiveSekolahCount > 0 && (
              <button
                type="button"
                onClick={() => setStatusFilter('nonaktif')}
                className={`neu-btn px-2.5 py-1.5 sm:px-3 sm:py-2 min-h-[34px] sm:min-h-[40px] rounded-xl text-[11px] sm:text-xs font-bold transition-all ${
                  statusFilter === 'nonaktif'
                    ? 'neu-tab-active text-[#0F766E] dark:text-teal-300'
                    : 'text-[#475569] dark:text-[#94A3B8]'
                }`}
              >
                Nonaktif ({aggregates.nonActiveSekolahCount})
              </button>
            )}
          </div>
        </div>
      </ClayCard>

      {/* --------------------------------------------------------------------- */}
      {/* 4. SCHOOL BREAKDOWN TABLE (SCREEN ONLY)                                */}
      {/* --------------------------------------------------------------------- */}
      <ClayCard variant="default" rounded="3xl" className="p-3 sm:p-6 no-print space-y-3 sm:space-y-4">
        <div className="flex justify-between items-center">
          <div>
            <h2 className="text-sm sm:text-lg font-black text-[#0F172A] dark:text-[#F1F5F9]">
              Daftar Satuan Pendidikan Binaan
            </h2>
            <p className="text-[11px] sm:text-xs text-[#475569] dark:text-[#94A3B8]">
              Menampilkan {filteredMetrics.length} sekolah terdaftar di wilayah {assignedRegion}
            </p>
          </div>
        </div>

        {loading ? (
          <div className="py-16 text-center space-y-3">
            <div className="inline-block animate-spin text-[#0F766E] dark:text-teal-400 text-3xl">
              <i className="fa-solid fa-circle-notch"></i>
            </div>
            <p className="text-xs font-bold text-[#475569] dark:text-[#94A3B8]">
              Memuat data kehadiran sekolah binaan di {assignedRegion}...
            </p>
          </div>
        ) : filteredMetrics.length === 0 ? (
          <div className="py-12 text-center space-y-2">
            <div className="w-12 h-12 rounded-full neu-inset text-[#475569] dark:text-[#94A3B8] mx-auto flex items-center justify-center text-xl">
              <i className="fa-solid fa-school-circle-xmark"></i>
            </div>
            <p className="text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9]">
              Tidak ada data sekolah yang cocok
            </p>
            <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
              Periksa kembali kata kunci pencarian atau ganti filter status.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-300/60 dark:border-slate-700/60 text-[11px] font-black uppercase tracking-wider text-[#475569] dark:text-[#94A3B8]">
                  <th className="py-3 px-3">No</th>
                  <th className="py-3 px-3">Satuan Pendidikan</th>
                  <th className="py-3 px-3">Satelit</th>
                  <th className="py-3 px-3">Kehadiran Guru</th>
                  <th className="py-3 px-3">Kehadiran Siswa</th>
                  <th className="py-3 px-3 text-center">Jurnal KBM</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-300/50 dark:divide-slate-700/50 font-medium">
                {filteredMetrics.map((item, idx) => (
                  <tr
                    key={item.school.id}
                    className="hover:bg-white/30 dark:hover:bg-white/5 transition-colors"
                  >
                    <td className="py-3.5 px-3 font-bold font-num text-[#475569] dark:text-[#94A3B8]">{idx + 1}</td>
                    <td className="py-3.5 px-3">
                      <div className="font-bold text-[#0F172A] dark:text-[#F1F5F9] leading-tight">
                        {item.school.nama}
                      </div>
                      <div className="text-[10px] text-[#475569] dark:text-[#94A3B8] font-mono mt-0.5">
                        NPSN: {item.school.npsn || '-'}
                      </div>
                    </td>
                    <td className="py-3.5 px-3">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          item.isOnline
                            ? 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300'
                            : 'bg-rose-500/15 text-rose-800 dark:text-rose-300'
                        }`}
                      >
                        <i
                          className={`fa-solid fa-circle text-[6px] ${
                            item.isOnline ? 'text-emerald-600 animate-pulse' : 'text-rose-600'
                          }`}
                        ></i>
                        {item.isOnline ? 'Online' : 'Nonaktif'}
                      </span>
                    </td>
                    <td className="py-3.5 px-3">
                      <div className="flex items-center gap-2">
                        <div className="w-16 neu-inset h-2 rounded-full overflow-hidden p-0.5">
                          <div
                            className={`h-full rounded-full ${
                              item.guruPct >= 70 ? 'bg-sky-600 dark:bg-sky-400' : 'bg-rose-500'
                            }`}
                            style={{ width: `${Math.min(100, item.guruPct)}%` }}
                          ></div>
                        </div>
                        <span className="font-bold font-num text-[#0F172A] dark:text-[#F1F5F9]">
                          {item.guruPct}%
                        </span>
                      </div>
                      <div className="text-[10px] font-num text-[#475569] dark:text-[#94A3B8] mt-0.5">
                        {item.hadirGuru}/{item.totalGuru} Hadir
                      </div>
                    </td>
                    <td className="py-3.5 px-3">
                      <div className="flex items-center gap-2">
                        <div className="w-16 neu-inset h-2 rounded-full overflow-hidden p-0.5">
                          <div
                            className={`h-full rounded-full ${
                              item.siswaPct >= 75 ? 'bg-[#0F766E] dark:bg-teal-400' : 'bg-rose-500'
                            }`}
                            style={{ width: `${Math.min(100, item.siswaPct)}%` }}
                          ></div>
                        </div>
                        <span className="font-bold font-num text-[#0F172A] dark:text-[#F1F5F9]">
                          {item.siswaPct}%
                        </span>
                      </div>
                      <div className="text-[10px] font-num text-[#475569] dark:text-[#94A3B8] mt-0.5">
                        {item.hadirSiswa}/{item.totalSiswa} Hadir{' '}
                        {item.alpaSiswa > 0 && (
                          <span className="text-rose-600 dark:text-rose-400">
                            ({item.alpaSiswa} Alpa)
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-3 text-center">
                      <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-bold font-num bg-amber-500/15 text-amber-800 dark:text-amber-300">
                        {item.jurnalCount} KBM
                      </span>
                    </td>
                    <td className="py-3.5 px-3">
                      {item.needsAttention ? (
                        <span
                          className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/15 text-rose-800 dark:text-rose-300"
                          title={item.attentionReason}
                        >
                          <i className="fa-solid fa-triangle-exclamation text-rose-600 text-[9px]"></i>
                          {item.attentionReason || 'Perlu Perhatian'}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-800 dark:text-emerald-300">
                          <i className="fa-solid fa-circle-check text-emerald-600 text-[9px]"></i>
                          Aman
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-3 text-right">
                      <ClayButton
                        variant="primary"
                        size="sm"
                        icon="fa-arrow-right"
                        iconPosition="right"
                        onClick={() => handleDrilldown(item.school)}
                        title={`Tinjau rekap presensi dan jurnal ${item.school.nama}`}
                      >
                        Tinjau
                      </ClayButton>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </ClayCard>

      {/* --------------------------------------------------------------------- */}
      {/* 5. OFFICIAL PRINT-ONLY EXECUTIVE REGIONAL SUMMARY                     */}
      {/* --------------------------------------------------------------------- */}
      <div className="print-only hidden print:block text-black bg-white p-6 max-w-4xl mx-auto">
        <PrintHeader user={user} />

        <div className="text-center my-4 border-b-2 border-black pb-3">
          <h2 className="text-base font-black uppercase tracking-wider text-black">
            Laporan Eksekutif Pemantauan Kehadiran Satuan Pendidikan
          </h2>
          <p className="text-xs font-semibold text-gray-800 mt-1">
            Daerah Penugasan: <strong>{assignedRegion}</strong> &bull; Tanggal: <strong>{todayLong}</strong>
          </p>
        </div>

        {/* Print Summary Table */}
        <table className="w-full text-left text-[9pt] border-collapse border border-black my-4">
          <thead>
            <tr className="bg-gray-100 text-black border-b border-black font-bold">
              <th className="border border-black p-1.5 text-center w-8">No</th>
              <th className="border border-black p-1.5 w-24">NPSN</th>
              <th className="border border-black p-1.5">Nama Satuan Pendidikan</th>
              <th className="border border-black p-1.5 text-center w-28">Guru Hadir / Total (%)</th>
              <th className="border border-black p-1.5 text-center w-28">Siswa Hadir / Total (%)</th>
              <th className="border border-black p-1.5 text-center w-16">Alpa</th>
              <th className="border border-black p-1.5 text-center w-16">Jurnal</th>
              <th className="border border-black p-1.5 w-24">Keterangan</th>
            </tr>
          </thead>
          <tbody>
            {schoolMetrics.map((item, idx) => (
              <tr key={item.school.id} className="border-b border-black">
                <td className="border border-black p-1.5 text-center">{idx + 1}</td>
                <td className="border border-black p-1.5 font-mono text-[8pt]">
                  {item.school.npsn || '-'}
                </td>
                <td className="border border-black p-1.5 font-bold">
                  {item.school.nama}
                </td>
                <td className="border border-black p-1.5 text-center">
                  {item.hadirGuru}/{item.totalGuru} ({item.guruPct}%)
                </td>
                <td className="border border-black p-1.5 text-center">
                  {item.hadirSiswa}/{item.totalSiswa} ({item.siswaPct}%)
                </td>
                <td className="border border-black p-1.5 text-center">
                  {item.alpaSiswa}
                </td>
                <td className="border border-black p-1.5 text-center">
                  {item.jurnalCount}
                </td>
                <td className="border border-black p-1.5 text-[8pt]">
                  {item.needsAttention ? item.attentionReason : 'Terkendali'}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="bg-gray-100 font-bold border-t-2 border-black">
              <td colSpan={3} className="border border-black p-1.5 text-center">
                TOTAL AKUMULASI WILAYAH ({aggregates.totalSekolah} SEKOLAH)
              </td>
              <td className="border border-black p-1.5 text-center">
                {aggregates.totalHadirGuru}/{aggregates.totalSemuaGuru} ({aggregates.aggregateGuruPct}%)
              </td>
              <td className="border border-black p-1.5 text-center">
                {aggregates.totalHadirSiswa}/{aggregates.totalSemuaSiswa} ({aggregates.aggregateSiswaPct}%)
              </td>
              <td className="border border-black p-1.5 text-center">
                {aggregates.totalAlpaSiswa}
              </td>
              <td className="border border-black p-1.5 text-center">
                {aggregates.totalJurnal}
              </td>
              <td className="border border-black p-1.5 text-[8pt]">
                {aggregates.onlineSatelitCount}/{aggregates.totalSekolah} Online
              </td>
            </tr>
          </tfoot>
        </table>

        {/* Print Signature Block */}
        <PrintSignature
          user={user}
          singleColumn={true}
          rightTitle="Pengawas Pembina / Pejabat Dinas"
          rightName={user.nama}
          rightNip={user.nip || '-'}
        />
      </div>
    </div>
  );
};

export default DinasDashboard;
