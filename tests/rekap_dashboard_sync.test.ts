import assert from 'assert';
import fs from 'fs';
import path from 'path';
import { computePersonalAttendanceStatsSync } from '../src/lib/personalAttendanceStats';
import { isTeacherRecordMatch } from '../src/lib/workflow';

async function runTests() {
  console.log('========================================================================');
  console.log('🧪 TEST SUITE: SINKRONISASI STATISTIK DASHBOARD ROLE & REKAP ADMIN');
  console.log('========================================================================\n');

  let passed = 0;
  let failed = 0;

  async function test(name: string, fn: () => void | Promise<void>) {
    try {
      await fn();
      console.log(`  ✔ [PASS] ${name}`);
      passed++;
    } catch (e: any) {
      console.error(`  ❌ [FAIL] ${name}: ${e.message}`);
      failed++;
    }
  }

  await test('1. Mode bulanan dashboard vs mode rentang tanggal AdminRekapView menghasilkan angka identik di bulan berjalan', () => {
    const presensiRecords = [
      { id: '1', timestamp: '2026-11-02T07:05:00+08:00', tipe_absen: 'Datang', jenis_presensi: 'Sekolah', status_verifikasi: 'Disetujui', keterlambatan_detik: 0 },
      { id: '1b', timestamp: '2026-11-02T07:10:00+08:00', tipe_absen: 'Datang', jenis_presensi: 'Sekolah', status_verifikasi: 'Disetujui', keterlambatan_detik: 0 }, // duplicate same day
      { id: '2', timestamp: '2026-11-03T08:00:00+08:00', tipe_absen: 'Datang', jenis_presensi: 'Dinas Luar', status_verifikasi: 'Disetujui' },
      { id: '3', timestamp: '2026-11-04T07:00:00+08:00', tipe_absen: 'Datang', jenis_presensi: 'Sakit', status_verifikasi: 'Disetujui' },
      { id: '4', timestamp: '2026-11-05T07:00:00+08:00', tipe_absen: 'Datang', jenis_presensi: 'Izin', status_verifikasi: 'Disetujui', durasi_hari: 2, tanggal_mulai: '2026-11-05' },
    ];

    const dashboardStats = computePersonalAttendanceStatsSync({
      selectedMonth: '2026-11',
      todayWita: '2026-11-10',
      hariSekolah: 6,
      presensiRecords,
    });

    const adminRekapStats = computePersonalAttendanceStatsSync({
      selectedMonth: '2026-11',
      startDateStr: '2026-11-01',
      endDateStr: '2026-11-30',
      todayWita: '2026-11-10',
      hariSekolah: 6,
      presensiRecords,
    });

    assert.deepStrictEqual(adminRekapStats.stats, dashboardStats.stats);
    assert.strictEqual(adminRekapStats.totalWajib, dashboardStats.totalWajib);
    // 2026-11-02..07 = 6 workdays, 2026-11-09 (Senin) = 1 workday -> 7 elapsed workdays before 2026-11-10.
    // Attended: 02 (hadir), 03 (DL), 04 (Sakit), 05-06 (Izin 2 days) = 5 days. Elapsed missing: 07 (Sabtu), 09 (Senin) = 2 Alpa.
    assert.strictEqual(adminRekapStats.stats.hadir, 1);
    assert.strictEqual(adminRekapStats.stats.dinasLuar, 1);
    assert.strictEqual(adminRekapStats.stats.sakit, 1);
    assert.strictEqual(adminRekapStats.stats.izin, 2);
    assert.strictEqual(adminRekapStats.stats.alpa, 2);
  });

  await test('2. Override kalender pendidikan (Libur dibatalkan Masuk/Efektif) dan Dinas Luar multi-hari konsisten', () => {
    const kalenderRows = [
      { tanggal: '2026-11-04', tipe: 'Libur' },
      { tanggal: '2026-11-04', tipe: 'Masuk' }, // overrides Libur
    ];
    const presensiRecords = [
      {
        id: 'dl-1',
        timestamp: '2026-11-02T07:00:00+08:00',
        tipe_absen: 'Datang',
        jenis_presensi: 'Dinas Luar',
        status_verifikasi: 'Disetujui',
        detail_izin: '2026-11-02 s/d 2026-11-04',
      },
    ];

    const res = computePersonalAttendanceStatsSync({
      selectedMonth: '2026-11',
      startDateStr: '2026-11-01',
      endDateStr: '2026-11-30',
      todayWita: '2026-11-05',
      hariSekolah: 6,
      kalenderRows,
      presensiRecords,
    });

    assert.strictEqual(res.stats.dinasLuar, 3, '2026-11-02, 03, 04 (Masuk override) semua dihitung Dinas Luar');
    assert.strictEqual(res.stats.alpa, 0, 'Belum ada hari wajib bolong sebelum 2026-11-05');
    assert.deepStrictEqual(res.datangWorkDates, ['2026-11-02', '2026-11-03', '2026-11-04']);
  });

  await test('3. AdminRekapView.tsx menggunakan computePersonalAttendanceStatsSync, buildHolidaySet, resolveSchoolAturanKehadiran, isInvalidMapel, dan query selaras', () => {
    const root = process.cwd();
    const rekapSrc = fs.readFileSync(path.join(root, 'src', 'components', 'AdminRekapView.tsx'), 'utf8');
    assert.ok(rekapSrc.includes('computePersonalAttendanceStatsSync'), 'AdminRekapView harus memakai computePersonalAttendanceStatsSync');
    assert.ok(rekapSrc.includes('buildHolidaySet'), 'AdminRekapView harus memakai buildHolidaySet');
    assert.ok(rekapSrc.includes('resolveSchoolAturanKehadiran'), 'AdminRekapView harus memakai resolveSchoolAturanKehadiran');
    assert.ok(rekapSrc.includes('isInvalidMapel'), 'AdminRekapView harus memfilter jadwal dengan isInvalidMapel');
    assert.ok(rekapSrc.includes('wajib_hadir_hanya_mengajar'), 'AdminRekapView harus mengambil wajib_hadir_hanya_mengajar dari users');
    assert.ok(!rekapSrc.includes(".in('tipe', ['Libur', 'Masuk', 'Efektif'])"), 'AdminRekapView tidak boleh memakai filter tipe kalender yang case-sensitive');
    assert.ok(!rekapSrc.includes(".in('status_verifikasi', ['Disetujui', 'Diverifikasi', 'Pulang Cepat'"), 'AdminRekapView presensi_guru tidak boleh memakai filter status_verifikasi yang case-sensitive');
  });

  await test('4. Pencarian matchedGuru pada personalAttendanceStats & HomeViewTU tidak boleh membajak profil guru baris pertama', () => {
    const guruRows = [
      { id: 'g-1', user_id: 'u-1', nama_guru: 'Ade Fitrawan Ibrahim', nip: 'Fitrawan' },
      { id: 'g-2', user_id: 'u-2', nama_guru: 'Dinda Putri Kurniawati', nip: 'Dinda' },
    ];
    const loggedInUser = { id: 'u-2', nama: 'Dinda Putri Kurniawati', username: 'Dinda' };
    const matched = guruRows.find((g) =>
      isTeacherRecordMatch({ nama_guru: loggedInUser.nama, user_id: loggedInUser.id, username: loggedInUser.username }, g, null)
    );
    assert.strictEqual(matched?.id, 'g-2', 'Harus cocok dengan Dinda Putri Kurniawati, bukan guru baris pertama');

    const root = process.cwd();
    const statsSrc = fs.readFileSync(path.join(root, 'src', 'lib', 'personalAttendanceStats.ts'), 'utf8');
    const tuSrc = fs.readFileSync(path.join(root, 'src', 'components', 'HomeViewTU.tsx'), 'utf8');
    assert.ok(
      statsSrc.includes('isTeacherRecordMatch({ nama_guru: user.nama, user_id: user.id, username: user.username }, g, null)'),
      'personalAttendanceStats.ts harus meneruskan null sebagai argumen ke-3 saat mencocokkan matchedGuru'
    );
    assert.ok(
      tuSrc.includes('isTeacherRecordMatch({ nama_guru: user.nama, user_id: user.id, username: user.username }, g, null)'),
      'HomeViewTU.tsx harus meneruskan null sebagai argumen ke-3 saat mencocokkan matchedGuru'
    );
  });

  console.log(`\n========================================================================`);
  console.log(`TOTAL TESTS: ${passed + failed} | PASSED: ${passed} | FAILED: ${failed}`);
  console.log(`========================================================================`);
  if (failed > 0) process.exit(1);
}

runTests();
