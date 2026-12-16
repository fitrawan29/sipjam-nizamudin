import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  extractEffectiveSemesterBounds,
  resolveEffectiveSemesterStatus,
  resolveEffectiveSemesterStatusFromBounds,
} from '../src/lib/kalenderHoliday';
import { resolveDashboardDayTheme } from '../src/lib/dashboardDayTheme';
import { computePersonalAttendanceStatsSync } from '../src/lib/personalAttendanceStats';
import { evaluateTeacherWarningsSync } from '../src/lib/warningSystem';

const projectRoot = path.resolve(__dirname, '..');
const readSrc = (rel: string) => fs.readFileSync(path.join(projectRoot, rel), 'utf8');

async function runTests() {
  // 1. resolveEffectiveSemesterStatus — after_end, before_start, within, and explicit activity override
  const pengaturan = [
    { key: 'waktu_efektif_mulai', value: '2026-07-13' },
    { key: 'waktu_efektif_akhir', value: '2026-12-15' },
  ];

  const bounds = extractEffectiveSemesterBounds(pengaturan);
  assert.equal(bounds.mulai, '2026-07-13');
  assert.equal(bounds.akhir, '2026-12-15');

  const afterEnd = resolveEffectiveSemesterStatus(pengaturan, '2026-12-17', false);
  assert.equal(afterEnd.isOutsideEffectiveSemester, true, 'Tanggal setelah waktu_efektif_akhir harus di luar semester efektif');
  assert.equal(afterEnd.phase, 'after_end');
  assert.ok(afterEnd.keterangan?.includes('Berakhir'));
  assert.ok(afterEnd.lockedReason?.includes('2026-12-15'));

  const beforeStart = resolveEffectiveSemesterStatus(pengaturan, '2026-07-10', false);
  assert.equal(beforeStart.isOutsideEffectiveSemester, true, 'Tanggal sebelum waktu_efektif_mulai harus di luar semester efektif');
  assert.equal(beforeStart.phase, 'before_start');
  assert.ok(beforeStart.keterangan?.includes('Belum Dimulai'));

  const within = resolveEffectiveSemesterStatus(pengaturan, '2026-12-15', false);
  assert.equal(within.isOutsideEffectiveSemester, false, 'Tanggal tepat pada waktu_efektif_akhir masih termasuk hari efektif');
  assert.equal(within.phase, 'within');

  const afterEndWithActivity = resolveEffectiveSemesterStatus(pengaturan, '2026-12-17', true);
  assert.equal(afterEndWithActivity.isOutsideEffectiveSemester, false, 'Kegiatan eksplisit harus meng-override kunci luar semester');

  const boundsNull = resolveEffectiveSemesterStatusFromBounds(null, null, '2026-12-17', false);
  assert.equal(boundsNull.isOutsideEffectiveSemester, false, 'Tanpa batas waktu efektif tidak boleh mengunci presensi');
  console.log('PASS 1: resolveEffectiveSemesterStatus batas semester & override kegiatan eksplisit');

  // 2. Dashboard Day Theme badge saat isOutsideEffectiveSemester + isLibur keduanya true
  const themeAfterEnd = resolveDashboardDayTheme({
    dayName: 'Kamis',
    hariSekolah: 6,
    isLibur: true,
    keteranganLibur: afterEnd.keterangan,
    isOutsideEffectiveSemester: true,
  });
  assert.equal(themeAfterEnd.category, 'liburan');
  assert.equal(themeAfterEnd.badgeLabel, 'Liburan Semester', 'Badge harus tetap Liburan Semester saat isLibur & isOutsideEffectiveSemester true');
  console.log('PASS 2: Dashboard Day Theme tetap menampilkan badge Liburan Semester');

  // 3. computePersonalAttendanceStatsSync tidak menghitung hari setelah waktu_efektif_akhir sebagai Alpa / totalWajib
  // Desember 2026: 1..15 (Selasa 1 Des s/d Selasa 15 Des) dengan 6 hari kerja -> Minggu: 6, 13 -> 13 hari kerja efektif
  // Hari 16 Des (Rabu) di luar semester -> TIDAK boleh dihitung Alpa saat todayWita = 2026-12-17
  const stats = computePersonalAttendanceStatsSync({
    selectedMonth: '2026-12',
    todayWita: '2026-12-17',
    hariSekolah: 6,
    kalenderRows: [],
    presensiRecords: [],
    waktuEfektifMulai: '2026-07-13',
    waktuEfektifAkhir: '2026-12-15',
  });
  assert.equal(stats.totalWajib, 13, 'totalWajib Desember 2026 harus berhenti di 15 Des (13 hari kerja, bukan 27)');
  assert.equal(stats.stats.alpa, 13, 'Tanggal 16 Des setelah akhir semester tidak boleh dihitung sebagai Alpa');

  // Jika 16 Des punya kegiatan eksplisit (Penyerahan Rapor), maka 16 Des dihitung sebagai hari wajib (14)
  const statsWithExplicit = computePersonalAttendanceStatsSync({
    selectedMonth: '2026-12',
    todayWita: '2026-12-17',
    hariSekolah: 6,
    kalenderRows: [{ tanggal: '2026-12-16', tipe: 'Kegiatan', keterangan: 'Penyerahan Rapor' }],
    presensiRecords: [],
    waktuEfektifMulai: '2026-07-13',
    waktuEfektifAkhir: '2026-12-15',
  });
  assert.equal(statsWithExplicit.totalWajib, 14, 'Hari Kegiatan eksplisit di luar waktu_efektif_akhir tetap dihitung wajib');
  console.log('PASS 3: personalAttendanceStats mengecualikan tanggal di luar waktu efektif semester');

  // 4. evaluateTeacherWarningsSync tidak memicu peringatan untuk hari setelah semester berakhir
  const warnSummary = evaluateTeacherWarningsSync(
    'guru-1',
    'Budi Santoso',
    false,
    'school-1',
    [
      { key: 'hari_sekolah', value: '6' },
      { key: 'waktu_efektif_mulai', value: '2026-07-13' },
      { key: 'waktu_efektif_akhir', value: '2026-11-30' },
    ],
    [],
    [],
    [],
    [],
    [],
    [],
    [],
    '2026-12'
  );
  assert.equal(warnSummary.hasWarning, false, 'Bulan setelah waktu_efektif_akhir tidak boleh menghasilkan peringatan kedisiplinan');
  assert.equal(warnSummary.stats?.presensi.required, 0, 'Hari wajib presensi harus 0 setelah semester berakhir');
  console.log('PASS 4: warningSystem tidak menghasilkan peringatan palsu setelah semester berakhir');

  // 5. Verifikasi struktural hulu-ke-hilir pada workflow, HomeViewTU, attendanceAlpa, AdminVerifView, AdminRekapView
  const workflowSrc = readSrc('src/lib/workflow.ts');
  assert.ok(workflowSrc.includes('resolveEffectiveSemesterStatus'), 'workflow.ts harus memakai resolveEffectiveSemesterStatus');
  assert.ok(workflowSrc.includes('if (state.isOutsideEffectiveSemester)'), 'workflow.ts harus mengunci isLibur saat isOutsideEffectiveSemester');

  const homeTuSrc = readSrc('src/components/HomeViewTU.tsx');
  assert.ok(homeTuSrc.includes('resolveEffectiveSemesterStatus'), 'HomeViewTU.tsx harus memakai resolveEffectiveSemesterStatus');

  const alpaSrc = readSrc('src/lib/attendanceAlpa.ts');
  assert.ok(alpaSrc.includes('resolveEffectiveSemesterStatus'), 'attendanceAlpa.ts harus melindungi guru dari auto-alpa di luar semester efektif');

  const verifSrc = readSrc('src/components/AdminVerifView.tsx');
  assert.ok(verifSrc.includes('resolveEffectiveSemesterStatusFromBounds'), 'AdminVerifView.tsx harus menandai hari di luar semester efektif sebagai libur');

  const rekapSrc = readSrc('src/components/AdminRekapView.tsx');
  assert.ok(rekapSrc.includes('extractEffectiveSemesterBounds'), 'AdminRekapView.tsx harus meneruskan batas waktu efektif semester');
  console.log('PASS 5: Verifikasi struktural hulu-ke-hilir lulus');

  console.log('ALL TESTS PASSED!');
}

runTests().catch((err) => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
