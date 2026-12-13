import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import {
  CATATAN_BK_KATEGORI,
  createEmptyCatatanBkDraftItem,
  validateCatatanKhususDrafts,
  buildCatatanKhususPayloads,
  formatCatatanKhususSummary,
  filterCatatanKhususRecords,
  normalizeClassKeyForMatch,
  normalizeRecordFromDb,
  getCatatanBkCategoryMeta,
} from '../src/lib/catatanKhususBk';
import { isSchemaCacheOrMissingTableError } from '../src/lib/supabaseClient';

const ROOT = process.cwd();

function readProjectFile(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf-8');
}

console.log('=== Verifikasi Fitur Catatan Khusus Guru BK (Jurnal KBM -> Laporan BK -> Guru Pelapor & Wali Kelas) ===');

// 1. Domain categories & defaults
assert.equal(CATATAN_BK_KATEGORI.length, 5, 'Harus memiliki 5 kategori standar');
assert.equal(getCatatanBkCategoryMeta('Pelanggaran Tata Tertib').isViolation, true);
assert.equal(getCatatanBkCategoryMeta('Perhatian Khusus Akademik').defaultBidangBk, 'Belajar');

// 2. Multi-student draft validation
const emptyItem = createEmptyCatatanBkDraftItem();
const validMultiItem = {
  localId: 'item_1',
  kategori: 'Pelanggaran Tata Tertib',
  students: [
    { id: 's1', nisn: '001', nama_siswa: 'Ahmad Fauzi', kelas: 'VIII A' },
    { id: 's2', nisn: '002', nama_siswa: 'Budi Santoso', kelas: 'VIII A' },
    // Duplicate student should be deduplicated
    { id: 's1', nisn: '001', nama_siswa: 'Ahmad Fauzi', kelas: 'VIII A' },
  ],
  catatan: 'Ribut dan keluar kelas tanpa izin saat KBM berlangsung.',
};
const incompleteNoNote = {
  localId: 'item_2',
  kategori: 'Perhatian Khusus Akademik',
  students: [{ id: 's3', nisn: '003', nama_siswa: 'Citra Dewi', kelas: 'VIII A' }],
  catatan: '   ',
};
const incompleteNoStudent = {
  localId: 'item_3',
  kategori: 'Kehadiran & Kedisiplinan',
  students: [],
  catatan: 'Sering terlambat masuk jam pertama.',
};

const valRes = validateCatatanKhususDrafts([emptyItem, validMultiItem, incompleteNoNote, incompleteNoStudent]);
assert.equal(valRes.validItems.length, 1, 'Hanya 1 item yang lengkap');
assert.equal(valRes.validItems[0].students.length, 2, 'Duplikat siswa harus terdeduplikasi');
assert.equal(valRes.incompleteCount, 2, '2 item tidak lengkap harus terdeteksi');

// 3. Payload builder & summary formatter
const payloads = buildCatatanKhususPayloads(valRes.validItems, {
  sekolah_id: 'sec-1',
  jurnal_id: 'jrn-1',
  guru_id: 'guru-1',
  nama_guru: 'Ibu Sari, S.Pd',
  tanggal: '2026-12-15',
  kelas: 'VIII A',
  mapel: 'Matematika',
});
assert.equal(payloads.length, 1);
assert.equal(payloads[0].nama_siswa_ringkas, 'Ahmad Fauzi, Budi Santoso');
assert.equal(payloads[0].peserta_didik.length, 2);
assert.equal(payloads[0].status_bk, 'Baru');

const summary = formatCatatanKhususSummary(valRes.validItems);
assert.ok(summary.includes('[BK - Pelanggaran Tata Tertib]'));
assert.ok(summary.includes('Ahmad Fauzi, Budi Santoso'));

// 4. Filtering & normalization (search by student inside peserta_didik, status, kategori, kelas, date)
const records = [
  normalizeRecordFromDb({
    ...payloads[0],
    id: 'rec-1',
    status_bk: 'Selesai',
    tindak_lanjut_bk: 'Sudah dilakukan konseling kelompok dan pembinaan.',
    ditangani_oleh: 'Pak Hendra (BK)',
  }),
  normalizeRecordFromDb({
    ...payloads[0],
    id: 'rec-2',
    tanggal: '2026-12-10',
    kelas: 'IX B',
    kategori: 'Perhatian Khusus Akademik',
    peserta_didik: [{ id: 's4', nisn: '004', nama_siswa: 'Dina Lestari', kelas: 'IX B' }],
    nama_siswa_ringkas: 'Dina Lestari',
    catatan: 'Kesulitan memahami materi persamaan linear.',
    status_bk: 'Baru',
  }),
];

assert.equal(filterCatatanKhususRecords(records, { search: '002' }).length, 1, 'Search by NISN inside peserta_didik');
assert.equal(filterCatatanKhususRecords(records, { search: 'konseling kelompok' }).length, 1, 'Search by tindak_lanjut_bk');
assert.equal(filterCatatanKhususRecords(records, { status: 'Baru' }).length, 1);
assert.equal(filterCatatanKhususRecords(records, { kategori: 'Perhatian Khusus Akademik' }).length, 1);
assert.equal(filterCatatanKhususRecords(records, { kelas: 'VIII A' }).length, 1);
assert.equal(filterCatatanKhususRecords(records, { startDate: '2026-12-12' }).length, 1);
assert.equal(normalizeClassKeyForMatch('Kelas VIII A'), normalizeClassKeyForMatch('VIII A'));

// 5. Schema-cache resilience check
assert.equal(
  isSchemaCacheOrMissingTableError({ message: "Could not find the table 'public.catatan_khusus_bk' in the schema cache" }),
  true,
  'Harus mengenali schema cache error untuk catatan_khusus_bk'
);

// 6. SQL migration structural check
const migrationSql = readProjectFile('supabase/migrations/20261215_create_catatan_khusus_bk.sql');
for (const token of [
  'CREATE TABLE IF NOT EXISTS public.catatan_khusus_bk',
  'sekolah_id UUID NOT NULL',
  'jurnal_id UUID REFERENCES public.jurnal_pembelajaran(id)',
  'peserta_didik JSONB NOT NULL',
  'status_bk TEXT NOT NULL DEFAULT',
  'tindak_lanjut_bk TEXT',
  'ditangani_oleh TEXT',
  'jurnal_bk_id UUID REFERENCES public.jurnal_bk(id)',
  'ENABLE ROW LEVEL SECURITY',
  'GRANT ALL ON public.catatan_khusus_bk',
  "NOTIFY pgrst, 'reload schema'",
]) {
  assert.ok(migrationSql.includes(token), `Migrasi SQL harus memuat: ${token}`);
}

// 7. Component integration checks
const guruJurnalSrc = readProjectFile('src/components/GuruJurnal.tsx');
assert.ok(guruJurnalSrc.includes("from('catatan_khusus_bk')"), 'GuruJurnal.tsx harus menyimpan ke catatan_khusus_bk');
assert.ok(guruJurnalSrc.includes('Catatan Khusus Guru BK (Opsional)'), 'GuruJurnal.tsx harus menampilkan blok Catatan Khusus Guru BK');
assert.ok(guruJurnalSrc.includes('mode="pelapor"'), 'GuruJurnal.tsx harus menampilkan panel tindak lanjut BK untuk Guru Pelapor');
assert.ok(guruJurnalSrc.includes('mode="wali-kelas"'), 'GuruJurnal.tsx harus menampilkan panel tindak lanjut BK untuk Wali Kelas');

const bkViewSrc = readProjectFile('src/components/BkJurnalView.tsx');
assert.ok(bkViewSrc.includes("activeTab === 'laporan-guru'"), 'BkJurnalView.tsx harus memiliki tab laporan-guru');
assert.ok(bkViewSrc.includes("from('catatan_khusus_bk')"), 'BkJurnalView.tsx harus memuat & update catatan_khusus_bk');
assert.ok(bkViewSrc.includes('Tindak Lanjuti ke Jurnal BK'), 'BkJurnalView.tsx harus memiliki tombol eskalasi ke Jurnal BK');
assert.ok(bkViewSrc.includes('LAPORAN CATATAN KHUSUS GURU MAPEL KEPADA GURU BK'), 'BkJurnalView.tsx harus mendukung cetak laporan resmi');

const followUpPanelSrc = readProjectFile('src/components/CatatanBkFollowUpPanel.tsx');
assert.ok(followUpPanelSrc.includes('Hasil Tindak Lanjut Guru BK'), 'CatatanBkFollowUpPanel.tsx harus menampilkan hasil tindak lanjut BK');

console.log('ALL CHECKS PASSED: Catatan Khusus Guru BK (Jurnal KBM + Laporan BK + Guru Pelapor & Wali Kelas) verified!');
