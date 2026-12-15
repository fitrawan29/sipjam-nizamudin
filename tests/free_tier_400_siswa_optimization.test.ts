import assert from 'assert';
import fs from 'fs';
import path from 'path';
import {
  computePresensiSummaryFromRows,
  fetchPresensiSiswaRange,
  PRESENSI_SISWA_SELECT_COLS,
} from '../src/lib/qrSiswa';

async function runTests() {
  console.log('Running Free Tier 400-Student Optimization Tests...');

  // 1. computePresensiSummaryFromRows handles 400 students x 2 scans (datang + pulang = 800 rows)
  const rows800: Array<{ siswa_id: string; status: string }> = [];
  for (let i = 1; i <= 400; i++) {
    rows800.push({ siswa_id: `s-${i}`, status: 'datang' });
    rows800.push({ siswa_id: `s-${i}`, status: 'pulang' });
  }
  const summary = computePresensiSummaryFromRows(rows800);
  assert.strictEqual(summary.totalDatang, 400, 'Expected 400 datang');
  assert.strictEqual(summary.totalPulang, 400, 'Expected 400 pulang');
  assert.strictEqual(summary.totalUnik, 400, 'Expected 400 unique students');

  const emptySummary = computePresensiSummaryFromRows([]);
  assert.deepStrictEqual(emptySummary, { totalDatang: 0, totalPulang: 0, totalUnik: 0 });

  // 2. PRESENSI_SISWA_SELECT_COLS avoids select('*') and includes required fields
  assert.ok(!PRESENSI_SISWA_SELECT_COLS.includes('*'), 'Select columns must not use wildcard *');
  for (const col of ['id', 'siswa_id', 'nisn', 'nama_siswa', 'kelas', 'tanggal', 'status', 'jam', 'timestamp']) {
    assert.ok(PRESENSI_SISWA_SELECT_COLS.includes(col), `Missing column ${col} in PRESENSI_SISWA_SELECT_COLS`);
  }

  // 3. fetchPresensiSiswaRange paginates 3,300 semester rows across 4 pages without truncating at 1,000
  const syntheticSemesterRows = Array.from({ length: 3300 }, (_, idx) => ({
    tanggal: `2026-08-${String((idx % 28) + 1).padStart(2, '0')}`,
    siswa_id: `siswa-${(idx % 33) + 1}`,
    nisn: `00${idx}`,
    status: 'datang',
    kelas: 'X-1',
  }));
  let rangeCalls = 0;
  const mockSupabase = {
    from: () => {
      const chain: any = {
        select: () => chain,
        eq: () => chain,
        in: () => chain,
        gte: () => chain,
        lte: () => chain,
        order: () => chain,
        range: async (from: number, to: number) => {
          rangeCalls++;
          return { data: syntheticSemesterRows.slice(from, to + 1), error: null };
        },
      };
      return chain;
    },
  };
  const fetched = await fetchPresensiSiswaRange(mockSupabase, {
    sekolahId: 'sek-1',
    kelas: 'X-1',
    status: 'datang',
    startDate: '2026-07-01',
    endDate: '2026-12-31',
  });
  assert.strictEqual(fetched.length, 3300, 'Must fetch all 3,300 semester rows without 1,000-row truncation');
  assert.strictEqual(rangeCalls, 4, 'Expected 4 paginated requests for 3,300 rows at pageSize=1000');

  // 4. SQL migration drops all 5 strictly redundant indexes idempotently
  const migrationPath = path.resolve(
    process.cwd(),
    'supabase/migrations/20261215_free_tier_400_siswa_optimization.sql'
  );
  const migrationSql = fs.readFileSync(migrationPath, 'utf8');
  for (const idx of [
    'DROP INDEX IF EXISTS public.idx_presensi_siswa_sekolah_tanggal',
    'DROP INDEX IF EXISTS public.idx_absensi_siswa_hari',
    'DROP INDEX IF EXISTS public.idx_jurnal_sekolah_tanggal_asc',
    'DROP INDEX IF EXISTS public.idx_presensi_sekolah_timestamp_asc',
    'DROP INDEX IF EXISTS public.idx_nilai_siswa_sekolah',
  ]) {
    assert.ok(migrationSql.includes(idx), `Migration missing: ${idx}`);
  }

  // 5. PiketView, RekapSiswaView, RaporView, HomeViewAdmin, and auto-alpa route checks
  const piketSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/PiketView.tsx'), 'utf8');
  assert.ok(piketSrc.includes('computePresensiSummaryFromRows'), 'PiketView must use computePresensiSummaryFromRows');
  assert.ok(!piketSrc.includes('getTodayPresensiSummary('), 'PiketView must not run duplicate getTodayPresensiSummary query');
  assert.ok(piketSrc.includes("payload.eventType === 'INSERT'"), 'PiketView must apply incremental Realtime INSERT updates');

  const rekapSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/RekapSiswaView.tsx'), 'utf8');
  assert.ok(rekapSrc.includes('fetchPresensiSiswaRange('), 'RekapSiswaView must use paginated fetchPresensiSiswaRange');
  assert.ok(rekapSrc.includes('rec.kelas !== gerbangKelas'), 'RekapSiswaView Realtime must filter by active class');

  const raporSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/RaporView.tsx'), 'utf8');
  assert.ok(raporSrc.includes('fetchPresensiSiswaRange('), 'RaporView must use paginated fetchPresensiSiswaRange');

  const adminSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/HomeViewAdmin.tsx'), 'utf8');
  assert.ok(adminSrc.includes('document.hidden'), 'HomeViewAdmin scheduleRefresh must skip when tab is hidden');

  const cronSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/app/api/attendance/auto-alpa/route.ts'), 'utf8');
  assert.ok(cronSrc.includes("rpc('cleanup_stale_ephemeral_data')"), 'auto-alpa cron must invoke cleanup_stale_ephemeral_data');

  console.log('✅ All Free Tier 400-Student Optimization Tests PASSED!');
}

runTests().catch((err) => {
  console.error('❌ Test failed:', err);
  process.exit(1);
});
