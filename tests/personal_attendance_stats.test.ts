import assert from 'assert';
import fs from 'fs';
import path from 'path';
import { computePersonalAttendanceStatsSync } from '../src/lib/personalAttendanceStats';
import { evaluateAndApplyAutoAlpa, getWitaYesterdayStr } from '../src/lib/attendanceAlpa';
import { getWitaDateStr } from '../src/lib/wita';

async function runTests() {
  console.log('========================================================================');
  console.log('🧪 TEST SUITE: STATISTIK PRESENSI PRIBADI & AUTO-ALPA PERGANTIAN HARI');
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

  // Reference calendar: November 2026
  // 2026-11-01 = Minggu
  // 2026-11-02 = Senin
  // 2026-11-03 = Selasa
  // 2026-11-04 = Rabu
  // 2026-11-05 = Kamis
  // 2026-11-06 = Jumat
  // 2026-11-07 = Sabtu

  await test('1. Hari ini belum dihitung Alpa (menunggu pergantian hari 00:00 WITA), tetapi kemarin & hari-hari sebelumnya langsung dihitung Alpa', () => {
    // Today is Kamis 2026-11-05.
    // Elapsed workdays (6-day school): Senin 02, Selasa 03, Rabu 04. (Minggu 01 skipped; Kamis 05 is today -> NOT Alpa yet)
    // User attended Senin 02 only. Missed Selasa 03 & Rabu 04 (yesterday).
    const res = computePersonalAttendanceStatsSync({
      selectedMonth: '2026-11',
      todayWita: '2026-11-05',
      hariSekolah: 6,
      presensiRecords: [
        {
          id: 'p-1',
          timestamp: '2026-11-02T07:05:00+08:00',
          tipe_absen: 'Datang',
          jenis_presensi: 'Sekolah',
          status_verifikasi: 'Disetujui',
          keterlambatan_detik: 0,
        },
      ],
    });

    assert.strictEqual(res.stats.hadir, 1, 'Hadir harus 1 (Senin 02)');
    assert.strictEqual(res.stats.alpa, 2, 'Alpa harus 2 (Selasa 03 + Rabu 04; Kamis 05 belum Alpa sebelum pergantian hari)');
    assert.strictEqual(res.stats.dinasLuar, 0);
    assert.strictEqual(res.stats.izin, 0);
    assert.strictEqual(res.stats.sakit, 0);
  });

  await test('2. Setelah pergantian hari (Kamis 05 -> Jumat 06 pukul 00:00 WITA), Kamis 05 yang tidak hadir langsung masuk Alpa', () => {
    const res = computePersonalAttendanceStatsSync({
      selectedMonth: '2026-11',
      todayWita: '2026-11-06',
      hariSekolah: 6,
      presensiRecords: [
        {
          id: 'p-1',
          timestamp: '2026-11-02T07:05:00+08:00',
          tipe_absen: 'Datang',
          jenis_presensi: 'Sekolah',
          status_verifikasi: 'Disetujui',
        },
      ],
    });

    assert.strictEqual(res.stats.hadir, 1);
    assert.strictEqual(res.stats.alpa, 3, 'Alpa harus 3 (Selasa 03, Rabu 04, Kamis 05; Jumat 06 belum)');
  });

  await test('3. Semua 5 kategori terbaca akurat: Hadir (termasuk Izin Terlambat), Dinas Luar, Izin (termasuk Cuti), Sakit, Alpa, tanpa double-counting DB Alpa', () => {
    // Today is Senin 2026-11-09. Elapsed workdays (6-day): 02, 03, 04, 05, 06, 07 (6 days).
    // 02: Sekolah (Hadir) + duplicate Datang + Pulang -> 1 Hadir
    // 03: Izin Terlambat (Hadir + 1800s telat) -> 1 Hadir
    // 04: Dinas Luar -> 1 Dinas Luar
    // 05: Cuti -> 1 Izin
    // 06: Sakit -> 1 Sakit
    // 07: Explicit DB Alpa + Ditolak record -> 1 Alpa (no double-count)
    const res = computePersonalAttendanceStatsSync({
      selectedMonth: '2026-11',
      todayWita: '2026-11-09',
      hariSekolah: 6,
      presensiRecords: [
        { id: '1', timestamp: '2026-11-02T07:00:00+08:00', tipe_absen: 'Datang', jenis_presensi: 'Sekolah', status_verifikasi: 'Disetujui', keterlambatan_detik: 0 },
        { id: '1b', timestamp: '2026-11-02T07:01:00+08:00', tipe_absen: 'Datang', jenis_presensi: 'Sekolah', status_verifikasi: 'Disetujui', keterlambatan_detik: 0 },
        { id: '1p', timestamp: '2026-11-02T14:00:00+08:00', tipe_absen: 'Pulang', jenis_presensi: 'Sekolah', status_verifikasi: 'Disetujui' },
        { id: '2', timestamp: '2026-11-03T07:45:00+08:00', tipe_absen: 'Datang', jenis_presensi: 'Izin Terlambat', detail_izin: 'Izin Terlambat - Macet', status_verifikasi: 'Disetujui', keterlambatan_detik: 1800 },
        { id: '3', timestamp: '2026-11-04T07:00:00+08:00', tipe_absen: 'Datang', jenis_presensi: 'Dinas Luar', status_verifikasi: 'Disetujui' },
        { id: '4', timestamp: '2026-11-05T07:00:00+08:00', tipe_absen: 'Datang', jenis_presensi: 'Cuti', status_verifikasi: 'Disetujui' },
        { id: '5', timestamp: '2026-11-06T07:00:00+08:00', tipe_absen: 'Datang', jenis_presensi: 'Sakit', status_verifikasi: 'Disetujui' },
        { id: '6a', timestamp: '2026-11-07T07:00:00+08:00', tipe_absen: 'Datang', jenis_presensi: 'Sekolah', status_verifikasi: 'Ditolak' },
        { id: '6b', timestamp: '2026-11-07T23:59:00+08:00', tipe_absen: 'Datang', jenis_presensi: 'Alpa', status_verifikasi: 'Alpa' },
      ],
    });

    assert.strictEqual(res.stats.hadir, 2, 'Hadir harus 2 (02 Sekolah + 03 Izin Terlambat)');
    assert.strictEqual(res.stats.dinasLuar, 1, 'Dinas Luar harus 1 (04)');
    assert.strictEqual(res.stats.izin, 1, 'Izin harus 1 (05 Cuti)');
    assert.strictEqual(res.stats.sakit, 1, 'Sakit harus 1 (06 Sakit)');
    assert.strictEqual(res.stats.alpa, 1, 'Alpa harus 1 (07, tanpa double-counting)');
    assert.strictEqual(res.akumulasiTelat.detik, 1800, 'Akumulasi terlambat harus 1800 detik');
  });

  await test('4. Izin/Sakit/Dinas Luar multi-hari diekspansi akurat pada hari kerja dan melindungi dari Alpa', () => {
    // Today is Senin 2026-11-09. 5-day school (Sabtu 07 libur).
    // Multi-day Sakit from 2026-11-02 (Senin) to 2026-11-04 (Rabu) -> 3 hari Sakit.
    // Multi-day Dinas Luar from 2026-11-05 (Kamis) to 2026-11-06 (Jumat) -> 2 hari Dinas Luar.
    const res = computePersonalAttendanceStatsSync({
      selectedMonth: '2026-11',
      todayWita: '2026-11-09',
      hariSekolah: 5,
      presensiRecords: [
        {
          id: 's-multi',
          timestamp: '2026-11-02T07:00:00+08:00',
          tanggal_mulai: '2026-11-02',
          tanggal_selesai: '2026-11-04',
          tipe_absen: 'Datang',
          jenis_presensi: 'Sakit',
          status_verifikasi: 'Disetujui',
        },
        {
          id: 'dl-multi',
          timestamp: '2026-11-05T07:00:00+08:00',
          tanggal_mulai: '2026-11-05',
          tanggal_selesai: '2026-11-06',
          tipe_absen: 'Datang',
          jenis_presensi: 'Dinas Luar',
          status_verifikasi: 'Disetujui',
        },
      ],
    });

    assert.strictEqual(res.stats.sakit, 3, 'Sakit multi-hari harus 3 hari kerja');
    assert.strictEqual(res.stats.dinasLuar, 2, 'Dinas Luar multi-hari harus 2 hari kerja');
    assert.strictEqual(res.stats.alpa, 0, 'Tidak boleh ada Alpa (Sabtu 07 & Minggu 08 libur)');
  });

  await test('5. Kebijakan Hari_Mengajar_Saja (Guru/Wali Kelas) vs Wajib Hadir Penuh (Guru BK / Tata Usaha)', () => {
    // Today is Jumat 2026-11-06. Elapsed workdays: Senin 02, Selasa 03, Rabu 04, Kamis 05.
    // Guru exempt only teaches Senin & Rabu -> attended Senin 02, missed Rabu 04 -> Alpa = 1 (Selasa & Kamis bebas).
    const guruExempt = computePersonalAttendanceStatsSync({
      selectedMonth: '2026-11',
      todayWita: '2026-11-06',
      hariSekolah: 6,
      isTeacherExempt: true,
      allowedDayNames: new Set(['senin', 'rabu']),
      presensiRecords: [
        { id: 'g1', timestamp: '2026-11-02T07:00:00+08:00', tipe_absen: 'Datang', jenis_presensi: 'Sekolah', status_verifikasi: 'Disetujui' },
      ],
    });
    assert.strictEqual(guruExempt.stats.hadir, 1);
    assert.strictEqual(guruExempt.stats.alpa, 1, 'Guru Hari_Mengajar_Saja hanya Alpa pada hari wajib (Rabu 04)');

    // Guru BK / Tata Usaha (non-exempt) -> attended Senin 02, missed Selasa 03, Rabu 04, Kamis 05 -> Alpa = 3.
    const bkOrTu = computePersonalAttendanceStatsSync({
      selectedMonth: '2026-11',
      todayWita: '2026-11-06',
      hariSekolah: 6,
      isTeacherExempt: false,
      presensiRecords: [
        { id: 'tu1', timestamp: '2026-11-02T07:00:00+08:00', tipe_absen: 'Datang', jenis_presensi: 'Sekolah', status_verifikasi: 'Disetujui' },
      ],
    });
    assert.strictEqual(bkOrTu.stats.hadir, 1);
    assert.strictEqual(bkOrTu.stats.alpa, 3, 'Guru BK / Tata Usaha wajib hadir setiap hari kerja (Alpa = 3)');
  });

  await test('6. Kalender pendidikan (Libur & override Masuk/Efektif) dan bulan masa depan', () => {
    // Today is Jumat 2026-11-06. Elapsed: Senin 02, Selasa 03 (Libur), Rabu 04 (Libur tapi di-override Masuk), Kamis 05.
    const res = computePersonalAttendanceStatsSync({
      selectedMonth: '2026-11',
      todayWita: '2026-11-06',
      hariSekolah: 6,
      kalenderRows: [
        { tanggal: '2026-11-03', tipe: 'Libur' },
        { tanggal: '2026-11-04', tipe: 'Libur' },
        { tanggal: '2026-11-04', tipe: 'Masuk' },
      ],
      presensiRecords: [
        { id: 'k1', timestamp: '2026-11-02T07:00:00+08:00', tipe_absen: 'Datang', jenis_presensi: 'Sekolah', status_verifikasi: 'Disetujui' },
      ],
    });
    assert.strictEqual(res.stats.hadir, 1);
    assert.strictEqual(res.stats.alpa, 2, 'Selasa 03 libur, Rabu 04 (Masuk) & Kamis 05 Alpa -> total 2');

    // Future month -> 0 Alpa
    const futureRes = computePersonalAttendanceStatsSync({
      selectedMonth: '2026-12',
      todayWita: '2026-11-06',
      hariSekolah: 6,
      presensiRecords: [],
    });
    assert.strictEqual(futureRes.stats.alpa, 0, 'Bulan masa depan harus 0 Alpa');
  });

  await test('7. getWitaYesterdayStr & evaluateAndApplyAutoAlpa menolak hari ini sebelum pergantian hari (00:00 WITA)', async () => {
    assert.strictEqual(getWitaYesterdayStr('2026-11-01'), '2026-10-31', 'Kemarin dari 1 Nov adalah 31 Okt');
    assert.strictEqual(getWitaYesterdayStr('2026-11-29'), '2026-11-28', 'Kemarin dari 29 Nov adalah 28 Nov');

    const todayWita = getWitaDateStr();
    const todayAutoAlpa = await evaluateAndApplyAutoAlpa(todayWita);
    assert.strictEqual(todayAutoAlpa.affectedCount, 0, 'Auto-alpa untuk hari ini tanpa force harus 0');
    assert.ok(
      (todayAutoAlpa.reason || '').includes('pergantian hari'),
      'Reason harus menjelaskan menunggu pergantian hari (00:00 WITA)'
    );
  });

  await test('8. Wiring & cron verification pada HomeViewGuru, HomeViewTU, auto-alpa route, dan vercel.json', () => {
    const root = path.resolve(__dirname, '..');
    const guruSrc = fs.readFileSync(path.join(root, 'src', 'components', 'HomeViewGuru.tsx'), 'utf8');
    const tuSrc = fs.readFileSync(path.join(root, 'src', 'components', 'HomeViewTU.tsx'), 'utf8');
    const routeSrc = fs.readFileSync(path.join(root, 'src', 'app', 'api', 'attendance', 'auto-alpa', 'route.ts'), 'utf8');
    const vercelSrc = fs.readFileSync(path.join(root, 'vercel.json'), 'utf8');

    assert.ok(guruSrc.includes('fetchPersonalAttendanceStats'), 'HomeViewGuru harus memakai fetchPersonalAttendanceStats');
    assert.ok(tuSrc.includes('fetchPersonalAttendanceStats'), 'HomeViewTU harus memakai fetchPersonalAttendanceStats');
    assert.ok(routeSrc.includes('evaluateAndApplyAutoAlpaThroughYesterday'), 'auto-alpa route harus memanggil evaluateAndApplyAutoAlpaThroughYesterday untuk kemarin & hari-hari sebelumnya');
    assert.ok(vercelSrc.includes('/api/attendance/auto-alpa') && vercelSrc.includes('0 16 * * *'), 'vercel.json harus menjadwalkan auto-alpa tepat 00:00 WITA (0 16 * * * UTC)');
  });

  console.log(`\n========================================================================`);
  console.log(`HASIL: ${passed} passed, ${failed} failed`);
  console.log(`========================================================================`);
  if (failed > 0) process.exit(1);
}

runTests().catch(err => {
  console.error(err);
  process.exit(1);
});
