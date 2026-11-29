import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { computePersonalAttendanceStatsSync } from '../src/lib/personalAttendanceStats';
import { evaluateTeacherWarningsSync } from '../src/lib/warningSystem';

let passed = 0;
let failed = 0;

function test(name: string, fn: () => void) {
  try {
    fn();
    console.log(`  ✔ [PASS] ${name}`);
    passed++;
  } catch (err: any) {
    console.error(`  ✘ [FAIL] ${name}`);
    console.error(`    ${err?.message || err}`);
    failed++;
  }
}

console.log('========================================================================');
console.log('🧪 TEST SUITE: ATURAN KBM-ONLY (ALFA, IZIN, SAKIT, DINAS LUAR, PULANG CEPAT)');
console.log('========================================================================\n');

test('1. Guru KBM-only (Senin & Rabu): DL, Sakit, Izin multi-hari hanya dihitung pada hari KBM', () => {
  const res = computePersonalAttendanceStatsSync({
    selectedMonth: '2026-11',
    todayWita: '2026-11-21', // Sabtu setelah 3 minggu
    hariSekolah: 5,
    isTeacherExempt: true,
    allowedDayNames: new Set(['senin', 'rabu']),
    presensiRecords: [
      // Minggu 1: DL 5 hari (Senin 02 - Jumat 06) -> harusnya 2 hari (Senin & Rabu)
      {
        id: 'dl-1',
        tipe_absen: 'Datang',
        jenis_presensi: 'Dinas Luar',
        status_verifikasi: 'Disetujui',
        tanggal_mulai: '2026-11-02',
        tanggal_selesai: '2026-11-06',
        timestamp: '2026-11-02T07:30:00+08:00',
      },
      // Minggu 2: Sakit 5 hari (Senin 09 - Jumat 13) -> harusnya 2 hari (Senin & Rabu)
      {
        id: 'sk-1',
        tipe_absen: 'Datang',
        jenis_presensi: 'Sakit',
        status_verifikasi: 'Disetujui',
        tanggal_mulai: '2026-11-09',
        tanggal_selesai: '2026-11-13',
        timestamp: '2026-11-09T07:30:00+08:00',
      },
      // Minggu 3: Izin 5 hari (Senin 16 - Jumat 20) -> harusnya 2 hari (Senin & Rabu)
      {
        id: 'iz-1',
        tipe_absen: 'Datang',
        jenis_presensi: 'Izin',
        status_verifikasi: 'Disetujui',
        tanggal_mulai: '2026-11-16',
        tanggal_selesai: '2026-11-20',
        timestamp: '2026-11-16T07:30:00+08:00',
      },
    ],
  });

  assert.equal(res.stats.dinasLuar, 2, 'Dinas Luar harus 2 hari (Senin & Rabu)');
  assert.equal(res.stats.sakit, 2, 'Sakit harus 2 hari (Senin & Rabu)');
  assert.equal(res.stats.izin, 2, 'Izin harus 2 hari (Senin & Rabu)');
  assert.equal(res.stats.alpa, 0, 'Tidak ada Alpa karena semua hari KBM tertutup');
  assert.equal(res.totalWajib, 9, 'Total wajib Nov 2026 (Senin & Rabu) harus 9 hari');
});

test('2. Guru KBM-only: Hadir di hari non-KBM tetap dihitung, Alpa eksplisit di hari non-KBM diabaikan', () => {
  const res = computePersonalAttendanceStatsSync({
    selectedMonth: '2026-11',
    todayWita: '2026-11-08', // Minggu setelah pekan 1 (Senin 02, Rabu 04 adalah hari KBM)
    hariSekolah: 5,
    isTeacherExempt: true,
    allowedDayNames: new Set(['senin', 'rabu']),
    presensiRecords: [
      // Hadir di Senin (KBM)
      {
        id: 'h-mon',
        tipe_absen: 'Datang',
        jenis_presensi: 'Sekolah',
        status_verifikasi: 'Disetujui',
        timestamp: '2026-11-02T07:15:00+08:00',
      },
      // Hadir di Kamis (non-KBM) -> tetap dihitung Hadir!
      {
        id: 'h-thu',
        tipe_absen: 'Datang',
        jenis_presensi: 'Sekolah',
        status_verifikasi: 'Disetujui',
        timestamp: '2026-11-05T07:15:00+08:00',
      },
      // Alpa eksplisit di Selasa (non-KBM) -> tidak boleh dihitung Alpa!
      {
        id: 'a-tue',
        tipe_absen: 'Datang',
        jenis_presensi: 'Alpa',
        status_verifikasi: 'Alpa',
        timestamp: '2026-11-03T23:59:00+08:00',
      },
      // Rabu 04 (KBM) tidak ada presensi -> 1 Alpa
    ],
  });

  assert.equal(res.stats.hadir, 2, 'Hadir di hari KBM + hari non-KBM tetap terhitung (2)');
  assert.equal(res.stats.alpa, 1, 'Hanya Rabu 04 (hari KBM tanpa presensi) yang dihitung Alpa');
});

test('3. Guru wajib hadir setiap hari (isTeacherExempt=false) tetap menghitung penuh 5 hari kerja', () => {
  const res = computePersonalAttendanceStatsSync({
    selectedMonth: '2026-11',
    todayWita: '2026-11-08',
    hariSekolah: 5,
    isTeacherExempt: false,
    presensiRecords: [
      {
        id: 'dl-reg',
        tipe_absen: 'Datang',
        jenis_presensi: 'Dinas Luar',
        status_verifikasi: 'Disetujui',
        tanggal_mulai: '2026-11-02',
        tanggal_selesai: '2026-11-06',
        timestamp: '2026-11-02T07:30:00+08:00',
      },
    ],
  });

  assert.equal(res.stats.dinasLuar, 5, 'Guru wajib setiap hari tetap terhitung 5 hari DL');
  assert.equal(res.stats.alpa, 0);
  assert.equal(res.totalWajib, 21, 'Total wajib Nov 2026 (5 hari kerja/minggu) harus 21 hari');
});

test('4. evaluateTeacherWarningsSync untuk guru KBM-only hanya mengevaluasi hari KBM (mengabaikan piket non-KBM)', () => {
  const summary = evaluateTeacherWarningsSync(
    'g-1',
    'Guru KBM',
    true,
    'sek-1',
    [{ key: 'hari_sekolah', value: '5' }],
    [],
    [{ nama_guru: 'Guru KBM', hari: 'Senin', kelas: 'X-A', mata_pelajaran: 'Matematika' }],
    [{ guru_nama: 'Guru KBM', hari: 'Selasa' }], // Piket di hari non-KBM
    [],
    [],
    [],
    [],
    '2026-11'
  );

  // November 2026 has Mondays on Nov 2, 9, 16, 23, 30 -> 5 Mondays (todayWita is Nov 30 or earlier; at least <= 5 Mondays, zero Tuesdays)
  assert.ok((summary.stats?.presensi.required ?? 99) <= 5, 'Hanya hari Senin yang wajib (maks 5 hari di Nov 2026), Selasa piket tidak dihitung');
});

test('5. AdminRekapView & attendanceAlpa memiliki guard KBM-only untuk DL, Sakit, Izin, Pulang Cepat, dan menjaga Hadir non-KBM', () => {
  const rekapSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/AdminRekapView.tsx'), 'utf8');
  assert.ok(rekapSrc.includes('isRequiredKbmDateForPerson'), 'AdminRekapView harus memiliki filter isRequiredKbmDateForPerson');
  assert.ok(rekapSrc.includes('pMap[canonicalNama].hadirKbm++'), 'AdminRekapView harus memisahkan hadirKbm untuk rumus alpaMurni');
  assert.ok(rekapSrc.includes('totalHariKerja - hadirKbm - dinasLuar - sakit - izin'), 'alpaMurni harus memakai hadirKbm agar Hadir non-KBM tetap terhitung tanpa menutupi Alpa hari KBM');

  const alpaSrc = fs.readFileSync(path.join(process.cwd(), 'src/lib/attendanceAlpa.ts'), 'utf8');
  assert.ok(alpaSrc.includes('if (policy.isTeacherExempt && !hasTeachingToday)'), 'runAutoCheckout harus melewati Pulang Cepat pada hari non-KBM untuk guru KBM-only');
});

console.log('\n========================================================================');
console.log(`HASIL: ${passed} passed, ${failed} failed`);
console.log('========================================================================');
if (failed > 0) process.exit(1);
