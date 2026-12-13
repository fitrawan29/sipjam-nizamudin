/**
 * Shared domain definitions & pure helpers for Catatan Khusus Guru BK
 * submitted from Jurnal KBM Guru and reviewed/followed up in Laporan Guru BK,
 * Guru Pelapor rekap, and Wali Kelas supervisi.
 */

export type CatatanKhususBkStatus = 'Baru' | 'Diproses' | 'Selesai';

export interface CatatanKhususBkStudent {
  id?: string;
  nisn?: string;
  nama_siswa: string;
  kelas: string;
}

export interface CatatanKhususBkDraftItem {
  localId: string;
  kategori: string;
  students: CatatanKhususBkStudent[];
  catatan: string;
}

export interface CatatanKhususBkRecord {
  id: string;
  sekolah_id: string;
  jurnal_id?: string | null;
  guru_id?: string | null;
  nama_guru: string;
  tanggal: string;
  kelas: string;
  mapel: string;
  kategori: string;
  peserta_didik: CatatanKhususBkStudent[];
  nama_siswa_ringkas: string;
  catatan: string;
  status_bk: CatatanKhususBkStatus;
  tindak_lanjut_bk?: string | null;
  ditangani_oleh?: string | null;
  jurnal_bk_id?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface CatatanKhususBkCategoryMeta {
  value: string;
  label: string;
  shortLabel: string;
  icon: string;
  badgeClass: string;
  defaultBidangBk: 'Pribadi' | 'Sosial' | 'Belajar' | 'Karir';
  isViolation?: boolean;
}

export const CATATAN_BK_KATEGORI: CatatanKhususBkCategoryMeta[] = [
  {
    value: 'Pelanggaran Tata Tertib',
    label: 'Pelanggaran Tata Tertib',
    shortLabel: 'Pelanggaran',
    icon: 'fa-triangle-exclamation',
    badgeClass: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/25',
    defaultBidangBk: 'Sosial',
    isViolation: true,
  },
  {
    value: 'Perhatian Khusus Akademik',
    label: 'Perhatian Khusus Akademik',
    shortLabel: 'Akademik',
    icon: 'fa-book-open-reader',
    badgeClass: 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/25',
    defaultBidangBk: 'Belajar',
  },
  {
    value: 'Perilaku & Sosial-Emosional',
    label: 'Perilaku & Sosial-Emosional',
    shortLabel: 'Sosial-Emosional',
    icon: 'fa-heart-crack',
    badgeClass: 'bg-sky-500/15 text-sky-800 dark:text-sky-300 border border-sky-500/25',
    defaultBidangBk: 'Pribadi',
  },
  {
    value: 'Kehadiran & Kedisiplinan',
    label: 'Kehadiran & Kedisiplinan',
    shortLabel: 'Kedisiplinan',
    icon: 'fa-clock',
    badgeClass: 'bg-orange-500/15 text-orange-800 dark:text-orange-300 border border-orange-500/25',
    defaultBidangBk: 'Pribadi',
    isViolation: true,
  },
  {
    value: 'Apresiasi & Poin Positif',
    label: 'Apresiasi & Poin Positif',
    shortLabel: 'Poin Positif',
    icon: 'fa-star',
    badgeClass: 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border border-emerald-500/25',
    defaultBidangBk: 'Pribadi',
  },
];

export const DEFAULT_CATATAN_BK_KATEGORI = CATATAN_BK_KATEGORI[0].value;

export function getCatatanBkCategoryMeta(kategori: string): CatatanKhususBkCategoryMeta {
  const norm = (kategori || '').trim().toLowerCase();
  const found = CATATAN_BK_KATEGORI.find(
    c => c.value.toLowerCase() === norm || c.shortLabel.toLowerCase() === norm
  );
  return found || {
    value: kategori || DEFAULT_CATATAN_BK_KATEGORI,
    label: kategori || DEFAULT_CATATAN_BK_KATEGORI,
    shortLabel: kategori || 'Catatan',
    icon: 'fa-clipboard-list',
    badgeClass: 'bg-slate-500/15 text-slate-700 dark:text-slate-300 border border-slate-500/25',
    defaultBidangBk: 'Pribadi',
  };
}

export function getCatatanBkStatusBadgeClass(status: string): string {
  switch (status) {
    case 'Selesai':
      return 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border border-emerald-500/25';
    case 'Diproses':
      return 'bg-sky-500/15 text-sky-800 dark:text-sky-300 border border-sky-500/25';
    case 'Baru':
    default:
      return 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/25';
  }
}

export function createEmptyCatatanBkDraftItem(): CatatanKhususBkDraftItem {
  return {
    localId: `cbk_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    kategori: DEFAULT_CATATAN_BK_KATEGORI,
    students: [],
    catatan: '',
  };
}

export function normalizePesertaDidik(raw: unknown): CatatanKhususBkStudent[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const result: CatatanKhususBkStudent[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, any>;
    const nama = String(obj.nama_siswa || obj.nama || '').trim();
    if (!nama) continue;
    const id = obj.id ? String(obj.id).trim() : undefined;
    const nisn = obj.nisn ? String(obj.nisn).trim() : '';
    const kelas = String(obj.kelas || '').trim();
    const dedupKey = id || `${nama.toLowerCase()}|${nisn}`;
    if (seen.has(dedupKey)) continue;
    seen.add(dedupKey);
    result.push({ id, nisn, nama_siswa: nama, kelas });
  }
  return result;
}

export function validateCatatanKhususDrafts(items: CatatanKhususBkDraftItem[]): {
  validItems: CatatanKhususBkDraftItem[];
  incompleteCount: number;
} {
  const validItems: CatatanKhususBkDraftItem[] = [];
  let incompleteCount = 0;

  for (const item of items || []) {
    const cleanStudents = normalizePesertaDidik(item.students);
    const cleanNote = (item.catatan || '').trim();
    const cleanKategori = (item.kategori || DEFAULT_CATATAN_BK_KATEGORI).trim();

    if (cleanStudents.length === 0 && !cleanNote) {
      // Completely blank draft item — ignore silently
      continue;
    }

    if (cleanStudents.length === 0 || !cleanNote) {
      incompleteCount += 1;
      continue;
    }

    validItems.push({
      localId: item.localId,
      kategori: cleanKategori || DEFAULT_CATATAN_BK_KATEGORI,
      students: cleanStudents,
      catatan: cleanNote,
    });
  }

  return { validItems, incompleteCount };
}

export interface CatatanKhususSessionMeta {
  sekolah_id: string;
  jurnal_id?: string | null;
  guru_id?: string | null;
  nama_guru: string;
  tanggal: string;
  kelas: string;
  mapel: string;
}

export function buildCatatanKhususPayloads(
  validItems: CatatanKhususBkDraftItem[],
  meta: CatatanKhususSessionMeta
) {
  return validItems.map(item => {
    const peserta = normalizePesertaDidik(item.students).map(s => ({
      ...s,
      kelas: s.kelas || meta.kelas,
    }));
    const ringkas = peserta.map(s => s.nama_siswa).join(', ');
    return {
      sekolah_id: meta.sekolah_id,
      jurnal_id: meta.jurnal_id || null,
      guru_id: meta.guru_id || null,
      nama_guru: meta.nama_guru,
      tanggal: meta.tanggal,
      kelas: meta.kelas,
      mapel: meta.mapel,
      kategori: item.kategori || DEFAULT_CATATAN_BK_KATEGORI,
      peserta_didik: peserta,
      nama_siswa_ringkas: ringkas,
      catatan: item.catatan.trim(),
      status_bk: 'Baru' as CatatanKhususBkStatus,
    };
  });
}

export function formatCatatanKhususSummary(validItems: CatatanKhususBkDraftItem[]): string {
  if (!validItems || validItems.length === 0) return '';
  return validItems
    .map(item => {
      const names = item.students.map(s => s.nama_siswa).join(', ');
      return `[BK - ${item.kategori}] ${names}: ${item.catatan.trim()}`;
    })
    .join(' | ');
}

export interface CatatanKhususFilterParams {
  search?: string;
  kategori?: string;
  status?: string;
  kelas?: string;
  startDate?: string;
  endDate?: string;
}

export function filterCatatanKhususRecords(
  records: CatatanKhususBkRecord[],
  filters: CatatanKhususFilterParams
): CatatanKhususBkRecord[] {
  const q = (filters.search || '').trim().toLowerCase();
  const kategori = (filters.kategori || 'all').trim();
  const status = (filters.status || 'all').trim();
  const kelas = (filters.kelas || 'all').trim();
  const startDate = (filters.startDate || '').trim();
  const endDate = (filters.endDate || '').trim();

  return (records || []).filter(rec => {
    if (kategori && kategori !== 'all' && rec.kategori !== kategori) return false;
    if (status && status !== 'all' && rec.status_bk !== status) return false;
    if (kelas && kelas !== 'all' && rec.kelas !== kelas) return false;
    if (startDate && rec.tanggal < startDate) return false;
    if (endDate && rec.tanggal > endDate) return false;

    if (q) {
      const peserta = normalizePesertaDidik(rec.peserta_didik);
      const haystack = [
        rec.nama_siswa_ringkas,
        rec.nama_guru,
        rec.mapel,
        rec.kelas,
        rec.kategori,
        rec.catatan,
        rec.tindak_lanjut_bk || '',
        rec.ditangani_oleh || '',
        ...peserta.map(p => `${p.nama_siswa} ${p.nisn || ''} ${p.kelas}`),
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }

    return true;
  });
}

export function normalizeClassKeyForMatch(val?: string | null): string {
  return String(val || '')
    .trim()
    .toLowerCase()
    .replace(/^kelas\s+/i, '')
    .replace(/\s+/g, ' ');
}

export function normalizeRecordFromDb(row: any): CatatanKhususBkRecord {
  const peserta = normalizePesertaDidik(row?.peserta_didik);
  const ringkas =
    String(row?.nama_siswa_ringkas || '').trim() ||
    peserta.map(p => p.nama_siswa).join(', ') ||
    '-';
  const rawStatus = String(row?.status_bk || 'Baru');
  const status_bk: CatatanKhususBkStatus =
    rawStatus === 'Selesai' || rawStatus === 'Diproses' ? rawStatus : 'Baru';

  return {
    id: String(row?.id || ''),
    sekolah_id: String(row?.sekolah_id || ''),
    jurnal_id: row?.jurnal_id || null,
    guru_id: row?.guru_id || null,
    nama_guru: String(row?.nama_guru || '-'),
    tanggal: String(row?.tanggal || ''),
    kelas: String(row?.kelas || '-'),
    mapel: String(row?.mapel || '-'),
    kategori: String(row?.kategori || DEFAULT_CATATAN_BK_KATEGORI),
    peserta_didik: peserta,
    nama_siswa_ringkas: ringkas,
    catatan: String(row?.catatan || ''),
    status_bk,
    tindak_lanjut_bk: row?.tindak_lanjut_bk || null,
    ditangani_oleh: row?.ditangani_oleh || null,
    jurnal_bk_id: row?.jurnal_bk_id || null,
    created_at: row?.created_at || null,
    updated_at: row?.updated_at || null,
  };
}
