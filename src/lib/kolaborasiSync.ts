export type AttendanceCategory = 'Hadir' | 'Sakit' | 'Izin' | 'Alpa';

export function isOrangTuaRole(role?: string | null): boolean {
  const norm = (role || '').toLowerCase().replace(/[\s_-]+/g, '');
  return norm === 'orangtua' || norm === 'walimurid';
}

export function normalizeAttendanceStatus(status?: string | null): AttendanceCategory | null {
  const norm = (status || '').trim().toLowerCase();
  if (!norm) return null;
  if (norm === 'hadir' || norm === 'h') return 'Hadir';
  if (norm === 'sakit' || norm === 's') return 'Sakit';
  if (norm === 'izin' || norm === 'i') return 'Izin';
  if (norm === 'alpa' || norm === 'alpha' || norm === 'a' || norm === 'tanpa keterangan') return 'Alpa';
  return null;
}

export function summarizeAbsensi(rows: Array<{ status?: string | null }>) {
  const counts = { Hadir: 0, Sakit: 0, Izin: 0, Alpa: 0 };
  for (const r of rows || []) {
    const cat = normalizeAttendanceStatus(r?.status);
    if (cat) counts[cat]++;
  }
  const total = counts.Hadir + counts.Sakit + counts.Izin + counts.Alpa;
  const hadirPct = total > 0 ? Math.round((counts.Hadir / total) * 100) : 0;
  return { ...counts, total, hadirPct };
}

export function summarizeNilai(rows: Array<{ nilai?: number | string | null }>) {
  const validScores: number[] = [];
  for (const r of rows || []) {
    if (r?.nilai === null || r?.nilai === undefined || r?.nilai === '') continue;
    const num = Number(r.nilai);
    if (Number.isFinite(num)) validScores.push(num);
  }
  if (validScores.length === 0) {
    return { count: 0, average: null as number | null, highest: null as number | null, lowest: null as number | null };
  }
  const sum = validScores.reduce((acc, v) => acc + v, 0);
  return {
    count: validScores.length,
    average: Math.round((sum / validScores.length) * 10) / 10,
    highest: Math.max(...validScores),
    lowest: Math.min(...validScores),
  };
}

export function filterKolaborasiTopics<
  T extends {
    siswa_id: string;
    kelas: string;
    judul: string;
    kategori: string;
    status: string;
    dibuat_oleh_nama?: string;
  }
>(
  topics: T[],
  opts: {
    filterKelas?: string;
    selectedSiswaId?: string;
    isOrtu?: boolean;
    statusFilter?: 'ALL' | 'Terbuka' | 'Selesai';
    searchQuery?: string;
    studentNameLookup?: Record<string, string>;
  }
): T[] {
  const q = (opts.searchQuery || '').trim().toLowerCase();
  return (topics || []).filter((t) => {
    if (opts.filterKelas && opts.filterKelas !== 'ALL' && t.kelas !== opts.filterKelas) return false;
    if (opts.selectedSiswaId && t.siswa_id !== opts.selectedSiswaId) return false;
    if (opts.statusFilter && opts.statusFilter !== 'ALL' && t.status !== opts.statusFilter) return false;
    if (q) {
      const stuName = (opts.studentNameLookup?.[t.siswa_id] || '').toLowerCase();
      const hay = `${t.judul} ${t.kategori} ${t.kelas} ${t.dibuat_oleh_nama || ''} ${stuName}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export function filterKolaborasiIzin<
  T extends {
    siswa_id: string;
    kelas: string;
    status: string;
  }
>(
  izinList: T[],
  opts: {
    filterKelas?: string;
    selectedSiswaId?: string;
    statusFilter?: 'ALL' | 'Menunggu' | 'Disetujui' | 'Ditolak';
  }
): T[] {
  return (izinList || []).filter((item) => {
    if (opts.filterKelas && opts.filterKelas !== 'ALL' && item.kelas !== opts.filterKelas) return false;
    if (opts.selectedSiswaId && item.siswa_id !== opts.selectedSiswaId) return false;
    if (opts.statusFilter && opts.statusFilter !== 'ALL' && item.status !== opts.statusFilter) return false;
    return true;
  });
}

export function validateIzinPayload(params: {
  siswaId?: string | null;
  tanggalMulai?: string | null;
  tanggalSelesai?: string | null;
  alasan?: string | null;
  maxDays?: number;
}): { valid: boolean; error?: string } {
  if (!params.siswaId) {
    return { valid: false, error: 'Pilih siswa terlebih dahulu.' };
  }
  if (!params.alasan || !params.alasan.trim()) {
    return { valid: false, error: 'Alasan izin/sakit wajib diisi.' };
  }
  if (!params.tanggalMulai || !params.tanggalSelesai) {
    return { valid: false, error: 'Tanggal mulai dan tanggal selesai wajib diisi.' };
  }
  if (params.tanggalSelesai < params.tanggalMulai) {
    return { valid: false, error: 'Tanggal selesai tidak boleh sebelum tanggal mulai.' };
  }
  const maxDays = params.maxDays ?? 30;
  const start = new Date(`${params.tanggalMulai}T00:00:00Z`);
  const end = new Date(`${params.tanggalSelesai}T00:00:00Z`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return { valid: false, error: 'Format tanggal tidak valid.' };
  }
  const diffDays = Math.floor((end.getTime() - start.getTime()) / (24 * 60 * 60 * 1000)) + 1;
  if (diffDays > maxDays) {
    return { valid: false, error: `Rentang izin maksimal ${maxDays} hari dalam satu pengajuan.` };
  }
  return { valid: true };
}

export function expandDateRange(startDate: string, endDate: string, maxDays = 30): string[] {
  if (!startDate) return [];
  const start = new Date(`${startDate}T00:00:00Z`);
  const end = new Date(`${(endDate || startDate)}T00:00:00Z`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return [];
  const effectiveEnd = end < start ? start : end;

  const dates: string[] = [];
  const cur = new Date(start);
  while (cur <= effectiveEnd && dates.length < maxDays) {
    dates.push(cur.toISOString().slice(0, 10));
    cur.setUTCDate(cur.getUTCDate() + 1);
  }
  return dates;
}

export function buildAbsensiRowsFromIzin(params: {
  sekolahId: string;
  siswaId: string;
  nisn: string;
  namaSiswa: string;
  kelas: string;
  tanggalMulai: string;
  tanggalSelesai: string;
  jenis: 'Izin' | 'Sakit' | string;
  alasan: string;
  diubahOleh: string;
}) {
  const dates = expandDateRange(params.tanggalMulai, params.tanggalSelesai);
  return dates.map((tanggal) => ({
    sekolah_id: params.sekolahId,
    siswa_id: params.siswaId,
    nisn: params.nisn || '-',
    nama_siswa: params.namaSiswa,
    kelas: params.kelas,
    tanggal,
    status: params.jenis === 'Sakit' ? 'Sakit' : 'Izin',
    keterangan: `Izin Online Orang Tua: ${params.alasan}`,
    diubah_oleh: params.diubahOleh,
    sumber_perubahan: 'Izin Orang Tua',
  }));
}
