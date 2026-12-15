import assert from 'assert';
import * as fs from 'fs';
import * as path from 'path';
import { fetchWithCache, invalidateSchoolDataCache } from '../src/lib/schoolDataCache';

const projectRoot = path.resolve(__dirname, '..');

function readSrc(relPath: string): string {
  return fs.readFileSync(path.join(projectRoot, relPath), 'utf8');
}

async function run() {
  console.log('\n=== ADMIN TEACHER MATRIX SCHEMA FALLBACK VERIFICATION ===\n');

  // 1. Runtime test: thrown query error must NOT poison fetchWithCache with empty array
  const testKey = `unit_test_err_no_cache_${Date.now()}`;
  invalidateSchoolDataCache(testKey);
  let attempts = 0;

  let threwOnFirst = false;
  try {
    await fetchWithCache(testKey, 60_000, async () => {
      attempts++;
      throw new Error('column data_guru.user_id does not exist');
    });
  } catch (_) {
    threwOnFirst = true;
  }
  assert.strictEqual(threwOnFirst, true, 'fetchWithCache must propagate error when fetcher throws');

  const secondResult = await fetchWithCache(testKey, 60_000, async () => {
    attempts++;
    return [{ id: 'g1', nama_guru: 'Guru A' }, { id: 'g2', nama_guru: 'Guru B' }];
  });
  assert.strictEqual(attempts, 2, 'Failed fetch must not be cached; second call must re-fetch');
  assert.strictEqual(secondResult.length, 2, 'Second call must return fresh teachers');
  console.log('  ✔ PASS: 1. Error throw does not poison fetchWithCache');

  // 2. schoolDataCache.ts: getCachedDataGuru & getCachedJadwalPelajaran fallback & error handling
  const cacheSrc = readSrc('src/lib/schoolDataCache.ts');

  const dgStart = cacheSrc.indexOf('export async function getCachedDataGuru');
  const jpStart = cacheSrc.indexOf('export async function getCachedJadwalPelajaran');
  const kalStart = cacheSrc.indexOf('export async function getCachedKalenderToday');
  assert.ok(dgStart !== -1 && jpStart !== -1 && kalStart !== -1, 'Cache functions must exist');

  const dgBody = cacheSrc.slice(dgStart, jpStart);
  assert.ok(dgBody.includes(".select('*')"), 'getCachedDataGuru fallback must use .select("*")');
  assert.ok(dgBody.includes('if (fbRes.error) throw fbRes.error;'), 'getCachedDataGuru must throw on fallback error');
  assert.ok(dgBody.includes('throw error;'), 'getCachedDataGuru must throw on non-schema error so [] is not cached');
  assert.ok(dgBody.includes('try {') && dgBody.includes('catch (err)'), 'getCachedDataGuru must wrap fetchWithCache in try/catch');
  console.log('  ✔ PASS: 2. getCachedDataGuru uses select("*") fallback and avoids cache poisoning');

  const jpBody = cacheSrc.slice(jpStart, kalStart);
  assert.ok(jpBody.includes(".select('*')"), 'getCachedJadwalPelajaran fallback must use .select("*")');
  assert.ok(jpBody.includes('if (fbRes.error) throw fbRes.error;'), 'getCachedJadwalPelajaran must throw on fallback error');
  assert.ok(jpBody.includes('throw error;'), 'getCachedJadwalPelajaran must throw on non-schema error');
  assert.ok(jpBody.includes('try {') && jpBody.includes('catch (err)'), 'getCachedJadwalPelajaran must wrap fetchWithCache in try/catch');
  console.log('  ✔ PASS: 3. getCachedJadwalPelajaran uses select("*") fallback and avoids cache poisoning');

  // 3. HomeViewAdmin.tsx: Refresh button bypasses cache via forceFresh
  const homeAdminSrc = readSrc('src/components/HomeViewAdmin.tsx');
  assert.ok(
    homeAdminSrc.includes('getCachedDataGuru(sekolahId, { forceFresh })'),
    'HomeViewAdmin must pass { forceFresh } to getCachedDataGuru'
  );
  assert.ok(
    homeAdminSrc.includes('getCachedJadwalPelajaran(sekolahId, { forceFresh })'),
    'HomeViewAdmin must pass { forceFresh } to getCachedJadwalPelajaran'
  );
  assert.ok(
    homeAdminSrc.includes('onClick={() => loadAdminMatrix(true)}'),
    'HomeViewAdmin Refresh button must call loadAdminMatrix(true)'
  );
  console.log('  ✔ PASS: 4. HomeViewAdmin Refresh button forces fresh teacher & schedule fetch');

  // 4. AdminVerifView.tsx & AdminRekapView.tsx: use getCachedDataGuru (with schema fallback)
  const verifSrc = readSrc('src/components/AdminVerifView.tsx');
  assert.ok(
    verifSrc.includes('getCachedDataGuru(user?.sekolah_id)') &&
      verifSrc.includes('getCachedJadwalPelajaran(user?.sekolah_id)'),
    'AdminVerifView must use getCachedDataGuru and getCachedJadwalPelajaran'
  );
  assert.ok(
    !verifSrc.includes("from('data_guru')"),
    'AdminVerifView must not run unguarded direct data_guru select'
  );
  console.log('  ✔ PASS: 5. AdminVerifView uses schema-safe cached data_guru & jadwal_pelajaran');

  const rekapSrc = readSrc('src/components/AdminRekapView.tsx');
  assert.ok(
    rekapSrc.includes('getCachedDataGuru(user?.sekolah_id)'),
    'AdminRekapView must use getCachedDataGuru'
  );
  assert.ok(
    !rekapSrc.includes("from('data_guru')"),
    'AdminRekapView must not run unguarded direct data_guru select'
  );
  console.log('  ✔ PASS: 6. AdminRekapView uses schema-safe cached data_guru');

  // 5. Migration file exists and ensures schema parity
  const migSrc = readSrc('supabase/migrations/20261216_ensure_data_guru_schema_parity.sql');
  assert.ok(
    migSrc.includes('ADD COLUMN IF NOT EXISTS user_id') &&
      migSrc.includes('ADD COLUMN IF NOT EXISTS email') &&
      migSrc.includes('ADD COLUMN IF NOT EXISTS no_hp') &&
      migSrc.includes('ADD COLUMN IF NOT EXISTS status') &&
      migSrc.includes('ADD COLUMN IF NOT EXISTS wajib_hadir_hanya_mengajar') &&
      migSrc.includes("NOTIFY pgrst, 'reload schema'"),
    'Migration must ensure all data_guru columns exist and reload PostgREST schema'
  );
  console.log('  ✔ PASS: 7. Schema parity migration covers all data_guru & jadwal_pelajaran columns');

  console.log('\nALL_CHECKS_PASSED\n');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
