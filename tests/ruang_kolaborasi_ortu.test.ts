import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { getConsolidatedMenuItems, evaluateTabRBAC } from '../src/lib/navigation';
import {
  isOrangTuaRole,
  expandDateRange,
  buildAbsensiRowsFromIzin,
  normalizeAttendanceStatus,
  summarizeAbsensi,
  summarizeNilai,
  filterKolaborasiTopics,
  filterKolaborasiIzin,
  validateIzinPayload,
} from '../src/lib/kolaborasiSync';

console.log('Running Ruang Kolaborasi Guru & Orang Tua verification tests...');

// 1. Role detection
assert.equal(isOrangTuaRole('orang_tua'), true);
assert.equal(isOrangTuaRole('Orang Tua'), true);
assert.equal(isOrangTuaRole('wali_murid'), true);
assert.equal(isOrangTuaRole('guru'), false);

// 2. Consolidated menu items include view-kolaborasi for orang_tua, guru, bk, admin, kepsek
const ortuMenu = getConsolidatedMenuItems({ role: 'orang_tua' });
assert.deepEqual(
  ortuMenu.map((m) => m.id),
  ['view-kolaborasi', 'view-informasi', 'view-pengaturan-akun']
);

for (const role of ['guru', 'bk', 'admin', 'kepalasekolah']) {
  const menu = getConsolidatedMenuItems({ role });
  assert.ok(
    menu.some((m) => m.id === 'view-kolaborasi'),
    `Role ${role} should have view-kolaborasi in consolidated menu`
  );
}

// 3. RBAC isolation for orang_tua
assert.equal(evaluateTabRBAC('view-kolaborasi', '', { role: 'orang_tua' }).allowed, true);
assert.equal(evaluateTabRBAC('view-informasi', '', { role: 'orang_tua' }).allowed, true);
assert.equal(evaluateTabRBAC('view-pengaturan-akun', '', { role: 'orang_tua' }).allowed, true);
const blockedAdmin = evaluateTabRBAC('view-admin-data', '', { role: 'orang_tua' });
assert.equal(blockedAdmin.allowed, false);
assert.equal(blockedAdmin.fallbackTab, 'view-kolaborasi');
const blockedJurnalBk = evaluateTabRBAC('view-jurnal-bk', '', { role: 'orang_tua' });
assert.equal(blockedJurnalBk.allowed, false);

// 4. BK role allowed to access view-kolaborasi
assert.equal(evaluateTabRBAC('view-kolaborasi', '', { role: 'bk', isBk: true }).allowed, true);

// 5. Date range & absensi sync payload builder
const dates = expandDateRange('2026-11-25', '2026-11-27');
assert.deepEqual(dates, ['2026-11-25', '2026-11-26', '2026-11-27']);

const absensiRows = buildAbsensiRowsFromIzin({
  sekolahId: 'sch-1',
  siswaId: 'sis-1',
  nisn: '123456',
  namaSiswa: 'Budi',
  kelas: 'X-A',
  tanggalMulai: '2026-11-25',
  tanggalSelesai: '2026-11-26',
  jenis: 'Sakit',
  alasan: 'Demam tinggi',
  diubahOleh: 'Wali Kelas A',
});
assert.equal(absensiRows.length, 2);
assert.equal(absensiRows[0].status, 'Sakit');
assert.equal(absensiRows[0].sumber_perubahan, 'Izin Orang Tua');
assert.equal(absensiRows[1].tanggal, '2026-11-26');

// 6. Attendance status normalization & summary
assert.equal(normalizeAttendanceStatus('hadir'), 'Hadir');
assert.equal(normalizeAttendanceStatus('S'), 'Sakit');
assert.equal(normalizeAttendanceStatus('Izin'), 'Izin');
assert.equal(normalizeAttendanceStatus('alpha'), 'Alpa');
assert.equal(normalizeAttendanceStatus(''), null);

const attSummary = summarizeAbsensi([
  { status: 'Hadir' },
  { status: 'hadir' },
  { status: 'Sakit' },
  { status: 'Alpa' },
]);
assert.deepEqual(attSummary, { Hadir: 2, Sakit: 1, Izin: 0, Alpa: 1, total: 4, hadirPct: 50 });

// 7. Nilai summary
const nilaiSummary = summarizeNilai([
  { nilai: 80 },
  { nilai: 90 },
  { nilai: null },
  { nilai: '85' },
]);
assert.deepEqual(nilaiSummary, { count: 3, average: 85, highest: 90, lowest: 80 });
assert.deepEqual(summarizeNilai([]), { count: 0, average: null, highest: null, lowest: null });

// 8. Topic filtering (Guru default selectedSiswaId = '' sees ALL topics, search & status work)
const sampleTopics = [
  { id: 't1', siswa_id: 's1', kelas: 'X-A', judul: 'Tugas Matematika', kategori: 'Akademik', status: 'Terbuka', dibuat_oleh_nama: 'Ibu Budi' },
  { id: 't2', siswa_id: 's2', kelas: 'X-B', judul: 'Absensi Minggu Ini', kategori: 'Kehadiran', status: 'Selesai', dibuat_oleh_nama: 'Ayah Siti' },
];
assert.equal(
  filterKolaborasiTopics(sampleTopics, { filterKelas: 'ALL', selectedSiswaId: '', isOrtu: false }).length,
  2,
  'Guru with empty selectedSiswaId must see all topics'
);
assert.equal(
  filterKolaborasiTopics(sampleTopics, { filterKelas: 'X-A', statusFilter: 'Terbuka' }).length,
  1
);
assert.equal(
  filterKolaborasiTopics(sampleTopics, {
    searchQuery: 'siti',
    studentNameLookup: { s1: 'Budi', s2: 'Siti Aminah' },
  })[0].id,
  't2'
);

// 9. Izin filtering & validation
const sampleIzin = [
  { id: 'i1', siswa_id: 's1', kelas: 'X-A', status: 'Menunggu' },
  { id: 'i2', siswa_id: 's2', kelas: 'X-B', status: 'Disetujui' },
];
assert.equal(filterKolaborasiIzin(sampleIzin, { filterKelas: 'X-A' }).length, 1);
assert.equal(filterKolaborasiIzin(sampleIzin, { statusFilter: 'Menunggu' }).length, 1);

assert.equal(validateIzinPayload({ siswaId: '', tanggalMulai: '2026-11-25', tanggalSelesai: '2026-11-25', alasan: 'Sakit' }).valid, false);
assert.equal(validateIzinPayload({ siswaId: 's1', tanggalMulai: '2026-11-27', tanggalSelesai: '2026-11-25', alasan: 'Sakit' }).valid, false);
assert.equal(validateIzinPayload({ siswaId: 's1', tanggalMulai: '2026-11-01', tanggalSelesai: '2026-12-15', alasan: 'Panjang' }).valid, false);
assert.equal(validateIzinPayload({ siswaId: 's1', tanggalMulai: '2026-11-25', tanggalSelesai: '2026-11-27', alasan: 'Demam' }).valid, true);

// 10. Static verification on KolaborasiOrtuView.tsx (no XSS Swal HTML modal, zero Realtime WebSocket burden, explicit column projection + limits, anti N+1 batch sync, TTL cache, semantic badges, upload)
const kolabViewSrc = fs.readFileSync(path.join(process.cwd(), 'src', 'components', 'KolaborasiOrtuView.tsx'), 'utf8');
assert.ok(!kolabViewSrc.includes('swal-kolab-siswa'), 'Create topic modal must use React state, not raw HTML Swal');
assert.ok(!kolabViewSrc.includes('postgres_changes') && !kolabViewSrc.includes('.channel('), 'KolaborasiOrtuView must not hold persistent Supabase Realtime WebSocket channels');
assert.ok(!kolabViewSrc.includes(".select('*')"), 'KolaborasiOrtuView must use explicit column projection instead of SELECT * to minimize Supabase egress');
assert.ok(kolabViewSrc.includes('visibilitychange'), 'KolaborasiOrtuView must use throttled visibility-aware refresh');
assert.ok(kolabViewSrc.includes('monitorCacheRef'), 'KolaborasiOrtuView must cache Monitoring tab queries with TTL');
assert.ok(kolabViewSrc.includes(".in('tanggal', dates)"), 'handleProcessIzin must batch-query existing attendance rows instead of N+1 loop');
assert.ok(kolabViewSrc.includes('uploadToDrive'), 'KolaborasiOrtuView must support file upload via uploadToDrive');
assert.ok(kolabViewSrc.includes('getAttendanceBadgeClasses'), 'KolaborasiOrtuView must render semantic attendance badges');
assert.ok(kolabViewSrc.includes('syncErrors'), 'handleProcessIzin must track and surface absensi sync errors');

// 11. Static verification on AdminPenggunaView.tsx (Ortu role label, unlink/link students, delete Ortu, no TU/BK/NIP27 on Ortu)
const adminUsersSrc = fs.readFileSync(path.join(process.cwd(), 'src', 'components', 'AdminPenggunaView.tsx'), 'utf8');
assert.ok(adminUsersSrc.includes("item.role === 'orang_tua' ? 'Orang Tua / Wali'"), 'AdminPenggunaView must show friendly Orang Tua / Wali role label');
assert.ok(adminUsersSrc.includes('handleManageOrtuLinks'), 'AdminPenggunaView must support managing linked students for Ortu accounts');
assert.ok(adminUsersSrc.includes('handleDeleteOrtu'), 'AdminPenggunaView must support deleting Ortu accounts');

// 12. Migration SQL file exists and defines all 4 tables
const migrationPath = path.join(process.cwd(), 'supabase', 'migrations', '20261125_ruang_kolaborasi_ortu.sql');
assert.ok(fs.existsSync(migrationPath), 'Migration file must exist');
const sql = fs.readFileSync(migrationPath, 'utf8');
for (const tbl of ['orang_tua_siswa', 'kolaborasi_topik', 'kolaborasi_pesan', 'izin_siswa_ortu']) {
  assert.ok(sql.includes(`public.${tbl}`), `Migration must define public.${tbl}`);
}

console.log('✅ All Ruang Kolaborasi Guru & Orang Tua tests passed!');
