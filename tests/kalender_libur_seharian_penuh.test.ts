import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  isCalendarLiburTipe,
  isCalendarMasukTipe,
  isCalendarRowCoveringDate,
  isCalendarRowForSchool,
  normalizeCalendarDateStr,
  resolveCalendarDayStatus,
  UNIVERSAL_SCHOOL_ID,
} from '../src/lib/kalenderHoliday';
import {
  buildHolidaySet,
  computePersonalAttendanceStatsSync,
} from '../src/lib/personalAttendanceStats';
import { evaluateAndApplyAutoCheckout } from '../src/lib/attendanceAlpa';

const SCHOOL_A = '11111111-1111-1111-1111-111111111111';
const SCHOOL_B = '22222222-2222-2222-2222-222222222222';

function makeMockSupabaseForCheckout(calRows: any[]) {
  return {
    from(table: string) {
      let data: any[] = [];
      if (table === 'pengaturan') {
        data = [{ key: 'jam_pulang_akhir', value: '22:00', sekolah_id: SCHOOL_A }];
      } else if (table === 'kalender_pendidikan') {
        data = calRows;
      } else if (table === 'sistem_blok') {
        data = [];
      } else if (table === 'presensi_guru') {
        data = [
          {
            id: 'p1',
            nama_guru: 'Guru Uji',
            user_id: 'u1',
            timestamp: '2026-12-15T07:05:00+08:00',
            tipe_absen: 'Datang',
            jenis_presensi: 'Sekolah',
            status_verifikasi: 'Disetujui',
            sekolah_id: SCHOOL_A,
          },
        ];
      }

      const chain: any = {
        select: () => chain,
        eq: () => chain,
        or: () => chain,
        lte: () => chain,
        gte: () => chain,
        in: () => chain,
        neq: () => chain,
        maybeSingle: async () => ({ data: data[0] || null, error: null }),
        insert: async () => {
          throw new Error('Auto-checkout MUST NOT insert records on a calendar holiday!');
        },
        then: (resolve: any) => resolve({ data, error: null }),
      };
      return chain;
    },
  };
}

async function runTests() {
  console.log('=== TEST: Alokasi Waktu Hari Libur Kalender Akademik (Seharian Penuh 00:00-23:59 WITA) ===');

  // 1. Date normalization (including UTC/WITA timestamps)
  assert.equal(normalizeCalendarDateStr('2026-12-15'), '2026-12-15');
  assert.equal(normalizeCalendarDateStr('2026-12-15T00:00:00+08:00'), '2026-12-15');
  assert.equal(normalizeCalendarDateStr('2026-12-15T23:59:59+08:00'), '2026-12-15');
  assert.equal(normalizeCalendarDateStr('2026-12-15T15:59:59Z'), '2026-12-15'); // 23:59:59 WITA
  console.log('PASS 1: Normalisasi tanggal WITA (00:00 s/d 23:59 WITA)');

  // 2. Single-day & multi-day range coverage
  const rangeRow = {
    id: 'cal-1',
    sekolah_id: SCHOOL_A,
    tanggal: '2026-12-20',
    tanggal_mulai: '2026-12-20',
    tanggal_selesai: '2026-12-25',
    tipe: 'Libur Semester',
    keterangan: 'Libur Semester Ganjil',
  };
  assert.equal(isCalendarRowCoveringDate(rangeRow, '2026-12-19'), false);
  assert.equal(isCalendarRowCoveringDate(rangeRow, '2026-12-20'), true);
  assert.equal(isCalendarRowCoveringDate(rangeRow, '2026-12-22'), true);
  assert.equal(isCalendarRowCoveringDate(rangeRow, '2026-12-25'), true);
  assert.equal(isCalendarRowCoveringDate(rangeRow, '2026-12-26'), false);
  console.log('PASS 2: Cakupan libur rentang multi-hari (hari ke-1, tengah, akhir)');

  // 3. Holiday type variants & Masuk/Efektif override
  assert.equal(isCalendarLiburTipe('Libur'), true);
  assert.equal(isCalendarLiburTipe('Libur Nasional'), true);
  assert.equal(isCalendarLiburTipe('libur semester'), true);
  assert.equal(isCalendarLiburTipe('Cuti Bersama'), true);
  assert.equal(isCalendarLiburTipe('Kegiatan'), false);
  assert.equal(isCalendarMasukTipe('Masuk'), true);
  assert.equal(isCalendarMasukTipe('Efektif'), true);

  const calRows = [
    rangeRow,
    {
      id: 'cal-2',
      sekolah_id: UNIVERSAL_SCHOOL_ID,
      tanggal: '2026-12-15',
      tipe: 'Libur Nasional',
      keterangan: 'Hari Libur Nasional Uji',
    },
    {
      id: 'cal-3',
      sekolah_id: SCHOOL_B,
      tanggal: '2026-12-15',
      tipe: 'Masuk',
      keterangan: 'Masuk Khusus Sekolah B',
    },
  ];

  // School A sees universal holiday for full day
  const statusA = resolveCalendarDayStatus(calRows, '2026-12-15', SCHOOL_A);
  assert.equal(statusA.isHoliday, true);
  assert.equal(statusA.keterangan, 'Hari Libur Nasional Uji');
  assert.equal(statusA.kegiatan, null);

  // School B has explicit Masuk override
  const statusB = resolveCalendarDayStatus(calRows, '2026-12-15', SCHOOL_B);
  assert.equal(statusB.isHoliday, false);
  assert.equal(statusB.isExplicitMasuk, true);

  // School A on day 3 of multi-day range
  const statusMid = resolveCalendarDayStatus(calRows, '2026-12-22', SCHOOL_A);
  assert.equal(statusMid.isHoliday, true);
  assert.equal(statusMid.keterangan, 'Libur Semester Ganjil');

  // School B does not inherit School A's private holiday
  assert.equal(isCalendarRowForSchool(rangeRow, SCHOOL_B), false);
  const statusBMid = resolveCalendarDayStatus(calRows, '2026-12-22', SCHOOL_B);
  assert.equal(statusBMid.isHoliday, false);
  console.log('PASS 3: Variasi tipe libur, isolasi sekolah, dan override Masuk/Efektif');

  // 4. buildHolidaySet & PersonalAttendanceStats exclude full multi-day & variant holidays
  const holidaySet = buildHolidaySet([
    rangeRow,
    { tanggal: '2026-12-15', tipe: 'Libur Nasional', keterangan: 'Libur Uji' },
    { tanggal_mulai: '2026-12-16', tipe: 'Cuti Bersama', keterangan: 'Cuti Uji' },
  ]);
  assert.equal(holidaySet.has('2026-12-15'), true);
  assert.equal(holidaySet.has('2026-12-16'), true);
  assert.equal(holidaySet.has('2026-12-22'), true);
  assert.equal(holidaySet.has('2026-12-25'), true);

  const statsRes = computePersonalAttendanceStatsSync({
    selectedMonth: '2026-12',
    startDateStr: '2026-12-21',
    endDateStr: '2026-12-23',
    todayWita: '2026-12-26',
    hariSekolah: 5,
    kalenderRows: [rangeRow],
    presensiRecords: [],
  });
  assert.equal(statsRes.totalWajib, 0, 'Hari libur rentang kalender akademik harus 0 hari wajib');
  assert.equal(statsRes.stats.alpa, 0, 'Hari libur rentang kalender akademik tidak boleh memicu Alpa');
  console.log('PASS 4: buildHolidaySet & statistik kehadiran membebaskan hari libur penuh');

  // 5. Auto-checkout skips full-day calendar holiday (both single-day and multi-day range)
  const mockClientSingle = makeMockSupabaseForCheckout([
    { id: 'c1', sekolah_id: SCHOOL_A, tanggal: '2026-12-15', tipe: 'Libur Nasional', keterangan: 'Libur Uji' },
  ]);
  const checkoutRes1 = await evaluateAndApplyAutoCheckout('2026-12-15', SCHOOL_A, { force: true }, mockClientSingle);
  assert.equal(checkoutRes1.affectedCount, 0);
  assert.ok((checkoutRes1.reason || '').toLowerCase().includes('libur'));

  const mockClientRange = makeMockSupabaseForCheckout([
    {
      id: 'c2',
      sekolah_id: SCHOOL_A,
      tanggal: '2026-12-14',
      tanggal_mulai: '2026-12-14',
      tanggal_selesai: '2026-12-16',
      tipe: 'Libur',
      keterangan: 'Libur Rentang Uji',
    },
  ]);
  const checkoutRes2 = await evaluateAndApplyAutoCheckout('2026-12-15', SCHOOL_A, { force: true }, mockClientRange);
  assert.equal(checkoutRes2.affectedCount, 0);
  assert.ok((checkoutRes2.reason || '').toLowerCase().includes('libur'));
  console.log('PASS 5: evaluateAndApplyAutoCheckout membebaskan hari libur kalender akademik (tunggal & rentang)');

  // 6. Source integrity checks across cache, workflow, presensi, and admin CRUD
  const readSrc = (rel: string) => fs.readFileSync(path.resolve(process.cwd(), rel), 'utf-8');

  const cacheSrc = readSrc('src/lib/schoolDataCache.ts');
  assert.ok(cacheSrc.includes('tanggal_mulai, tanggal_selesai'), 'schoolDataCache harus select tanggal_mulai & tanggal_selesai');
  assert.ok(cacheSrc.includes('isCalendarRowCoveringDate'), 'schoolDataCache harus memakai isCalendarRowCoveringDate');
  assert.ok(cacheSrc.includes("sipjam:kalender_updated"), 'schoolDataCache harus mendengar event sipjam:kalender_updated');

  const workflowSrc = readSrc('src/lib/workflow.ts');
  assert.ok(workflowSrc.includes('resolveCalendarDayStatus'), 'workflow.ts harus memakai resolveCalendarDayStatus');
  assert.ok(workflowSrc.includes('00:00–23:59 WITA'), 'workflow.ts harus menegaskan libur berlaku seharian penuh 00:00–23:59 WITA');
  assert.ok(workflowSrc.includes('state.isBlok = false;'), 'workflow.ts harus membersihkan state.isBlok saat hari libur');

  const presensiSrc = readSrc('src/components/GuruPresensi.tsx');
  assert.ok(presensiSrc.includes('if (dailyState?.isLibur)'), 'GuruPresensi.tsx harus memblokir submit saat dailyState.isLibur');
  assert.ok(presensiSrc.includes('!dailyState?.isLibur && dailyState?.jamOverrideInfo'), 'GuruPresensi.tsx tidak boleh menampilkan jamOverrideInfo saat libur');

  const adminDataSrc = readSrc('src/components/AdminDataView.tsx');
  assert.ok(adminDataSrc.includes("invalidateSchoolDataCache('kalender')"), 'AdminDataView.tsx harus menginvalidasi cache kalender saat mutasi');
  assert.ok(adminDataSrc.includes("sipjam:kalender_updated"), 'AdminDataView.tsx harus mengirim event sipjam:kalender_updated');

  console.log('PASS 6: Integritas source-level di cache, workflow, presensi, dan AdminDataView');
  console.log('ALL TESTS PASSED!');
}

runTests().catch((err) => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
