import assert from 'node:assert/strict';
import {
  deriveMapelMeta,
  resolveKodeMapel,
  resolveNamaResmiMapel,
  formatMapelOperationalLabel,
  isSameMapelScope,
  MasterMapelMeta,
} from '../src/lib/mapelResolver';
import { isJurnalMatchJadwal } from '../src/lib/workflow';
import { formatRaporSubjectName } from '../src/utils/textUtils';
import { validateMapelData } from '../src/lib/dataIntegrityGuard';

const MASTER_MAPELS: MasterMapelMeta[] = [
  {
    id: '1788832974953',
    kode_mapel: 'MTK-10',
    kode_induk: 'MTK',
    tingkat: '10',
    nama_resmi: 'Matematika Wajib',
    nama_mapel: 'X Merdeka_MTK',
    nama_mata_pelajaran: 'X Merdeka_MTK',
    kategori: 'X Merdeka',
  },
  {
    id: '1788832974969',
    kode_mapel: 'MTK-11',
    kode_induk: 'MTK',
    tingkat: '11',
    nama_resmi: 'Matematika Wajib',
    nama_mapel: 'XI Merdeka_MTK',
    nama_mata_pelajaran: 'XI Merdeka_MTK',
    kategori: 'XI Merdeka',
  },
  {
    id: '1788832974991',
    kode_mapel: 'MTK-12',
    kode_induk: 'MTK',
    tingkat: '12',
    nama_resmi: 'Matematika Wajib',
    nama_mapel: 'XII Merdeka_MTK',
    nama_mata_pelajaran: 'XII Merdeka_MTK',
    kategori: 'XII Merdeka',
  },
  {
    id: '1788832974971',
    kode_mapel: 'MTL-11',
    kode_induk: 'MTL',
    tingkat: '11',
    nama_resmi: 'Matematika Tingkat Lanjut',
    nama_mapel: 'XI Merdeka_MTL',
    nama_mata_pelajaran: 'XI Merdeka_MTL',
    kategori: 'XI Merdeka',
  },
];

// 1. Per-grade kode_mapel derivation & resolution across X, XI, XII
assert.equal(resolveKodeMapel('Matematika Wajib', 'X-A', MASTER_MAPELS), 'MTK-10');
assert.equal(resolveKodeMapel('Matematika Wajib', 'X-B', MASTER_MAPELS), 'MTK-10');
assert.equal(resolveKodeMapel('Matematika Wajib', 'XI-A', MASTER_MAPELS), 'MTK-11');
assert.equal(resolveKodeMapel('Matematika Wajib', 'XII-B', MASTER_MAPELS), 'MTK-12');
assert.equal(resolveKodeMapel('X Merdeka_MTK', 'X Merdeka', MASTER_MAPELS), 'MTK-10');
assert.equal(resolveKodeMapel('MTK', 'X Merdeka', MASTER_MAPELS), 'MTK-10');
assert.equal(resolveKodeMapel('Matematika', 'XI Merdeka', MASTER_MAPELS), 'MTK-11');

// 2. Strict separation between Matematika Wajib (MTK) and Matematika Tingkat Lanjut (MTL)
assert.equal(resolveKodeMapel('Matematika Tingkat Lanjut', 'XI-A', MASTER_MAPELS), 'MTL-11');
assert.equal(
  isSameMapelScope(
    { kode_mapel: 'MTK-11', mapel: 'Matematika Wajib', kelas: 'XI-A' },
    { kode_mapel: 'MTL-11', mapel: 'Matematika Tingkat Lanjut', kelas: 'XI-A' },
    MASTER_MAPELS
  ),
  false
);
assert.equal(
  isJurnalMatchJadwal(
    { kelas: 'XI-A', mapel: 'Matematika', kode_mapel: 'MTK-11' },
    { kelas: 'XI-A', mata_pelajaran: 'Matematika Tingkat Lanjut', kode_mapel: 'MTL-11' }
  ),
  false
);
assert.equal(
  isJurnalMatchJadwal(
    { kelas: 'XI-A', mapel: 'Matematika' },
    { kelas: 'XI-A', mata_pelajaran: 'Matematika Tingkat Lanjut' }
  ),
  false
);

// 3. Parallel class isolation (X-A vs X-B) and cross-grade isolation (X-A vs XI-A vs XII-A)
assert.equal(
  isSameMapelScope(
    { kode_mapel: 'MTK-10', mapel: 'Matematika Wajib', kelas: 'X-A' },
    { kode_mapel: 'MTK-10', mapel: 'Matematika Wajib', kelas: 'X-B' },
    MASTER_MAPELS
  ),
  false
);
assert.equal(
  isSameMapelScope(
    { kode_mapel: 'MTK-10', mapel: 'Matematika Wajib', kelas: 'X-A' },
    { kode_mapel: 'MTK-11', mapel: 'Matematika Wajib', kelas: 'XI-A' },
    MASTER_MAPELS
  ),
  false
);

// 4. Backward compatibility: legacy journal variants in X Merdeka unify cleanly with MTK-10
assert.equal(
  isSameMapelScope(
    { mapel: 'Matematika', kelas: 'X Merdeka' },
    { kode_mapel: 'MTK-10', mapel: 'X Merdeka_MTK', kelas: 'X Merdeka' },
    MASTER_MAPELS
  ),
  true
);
assert.equal(
  isSameMapelScope(
    { mapel: 'MTK', kelas: 'X Merdeka' },
    { kode_mapel: 'MTK-10', mapel: 'X Merdeka_MTK', kelas: 'X Merdeka' },
    MASTER_MAPELS
  ),
  true
);

// 5. E-Rapor display: ONLY official subject name (no code, no class prefix/suffix)
assert.equal(resolveNamaResmiMapel('MTK-10', 'MTK-10', MASTER_MAPELS, 'X-A'), 'Matematika Wajib');
assert.equal(resolveNamaResmiMapel('X Merdeka_MTK', null, MASTER_MAPELS, 'X-A'), 'Matematika Wajib');
assert.equal(resolveNamaResmiMapel('XI Merdeka_MTK', null, MASTER_MAPELS, 'XI-B'), 'Matematika Wajib');
assert.equal(resolveNamaResmiMapel('XII Merdeka_MTK', null, MASTER_MAPELS, 'XII-C'), 'Matematika Wajib');
assert.equal(resolveNamaResmiMapel('XI Merdeka_MTL', null, MASTER_MAPELS, 'XI-A'), 'Matematika Tingkat Lanjut');
assert.equal(formatRaporSubjectName('MTK-10', MASTER_MAPELS, 'MTK-10'), 'Matematika Wajib');
assert.equal(formatRaporSubjectName('X Merdeka_MTK', MASTER_MAPELS), 'Matematika Wajib');

// 6. Operational UI display (Saran A): official name + [kode_mapel]
assert.equal(
  formatMapelOperationalLabel('X Merdeka_MTK', 'MTK-10', MASTER_MAPELS, 'X-A'),
  'Matematika Wajib [MTK-10]'
);

// 7. validateMapelData allows same subject name across different grades with distinct kode_mapel
const existingGrade10 = [
  { id: '1', kode_mapel: 'MTK-10', tingkat: '10', kategori: '10', nama_mata_pelajaran: 'Matematika Wajib' },
];
assert.equal(
  validateMapelData('Matematika Wajib', existingGrade10, undefined, {
    kodeMapel: 'MTK-11',
    tingkat: '11',
    kategori: '11',
  }).valid,
  true
);
assert.equal(
  validateMapelData('Matematika Wajib', existingGrade10, undefined, {
    kodeMapel: 'MTK-10',
    tingkat: '10',
    kategori: '10',
  }).valid,
  false
);

// 8. Non-KBM journal placeholder safely returns null kodeMapel
assert.equal(deriveMapelMeta('-', '-').kodeMapel, null);
assert.equal(deriveMapelMeta('Jurnal Kegiatan', '-').kodeMapel, null);

console.log('ALL mapel_kode_isolation TESTS PASSED!');
