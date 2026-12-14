import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { isMatchingWaliGuru, enrichUserWithGuruRecord } from '../src/lib/presensiIntervensi';

let passed = 0;
function test(name: string, fn: () => void) {
  try {
    fn();
    console.log(`  [PASS] ${name}`);
    passed++;
  } catch (err: any) {
    console.error(`  [FAIL] ${name}: ${err?.message || err}`);
    process.exitCode = 1;
  }
}

console.log('=== Wali Kelas Identity Detection Regression Suite ===');

// 1. Bridge users.id -> data_guru.user_id -> data_guru.id === wali_kelas.guru_id
test('WK-01: Bridges user.id to wali_kelas.guru_id via data_guru.user_id even when name & username differ', () => {
  const user = {
    id: 'user-uuid-101',
    username: 'bu.rahma',
    nama: 'Rahmawati',
    role: 'guru',
    sekolah_id: 'sch-1',
  };
  const guruRows = [
    { id: 'guru-uuid-999', user_id: 'user-uuid-101', nip: '19870512 201101 2 004', nama_guru: 'Hj. Siti Rahmawati, S.Pd.I' },
  ];
  const waliRow = {
    id: 'wk-1',
    kelas: 'VIII-A',
    guru_id: 'guru-uuid-999',
    nama_guru: 'Hj. Siti Rahmawati, S.Pd.I',
    nip: '19870512 201101 2 004',
  };

  const enriched = enrichUserWithGuruRecord(user, guruRows);
  assert.equal((enriched as any)?.data_guru_id, 'guru-uuid-999');
  assert.equal(isMatchingWaliGuru(enriched, waliRow), true);
});

// 2. NIP with spaces vs compact username
test('WK-02: Matches NIP with spaces against compact username NIP', () => {
  const user = { id: 'u-2', username: '198501012010011001', nama: 'Guru B' };
  const waliRow = { kelas: 'VII-B', guru_id: 'g-other', nama_guru: 'Budi Santoso, S.Pd', nip: '19850101 201001 1 001' };
  assert.equal(isMatchingWaliGuru(user, waliRow), true);
});

// 3. Placeholder NIP "-" must NOT produce false positive
test('WK-03: Placeholder NIP "-" does not false-match unrelated teachers', () => {
  const user = { id: 'u-3', username: 'guru.baru', nip: '-', nama: 'Andi Wijaya' };
  const waliRow = { kelas: 'IX-C', guru_id: 'g-444', nama_guru: 'Budi Santoso, S.Pd', nip: '-' };
  assert.equal(isMatchingWaliGuru(user, waliRow), false);
});

// 4. Front honorific without space after dot (Hj.Siti) + Indonesian trailing degrees without comma
test('WK-04: Matches honorific without space after dot and varied Indonesian trailing degrees without comma', () => {
  assert.equal(
    isMatchingWaliGuru(
      { id: 'u-4', username: 'siti', nama: 'Hj.Siti Aminah' },
      { kelas: 'X-A', nama_guru: 'Siti Aminah, S.Pd.I' }
    ),
    true
  );
  assert.equal(
    isMatchingWaliGuru(
      { id: 'u-5', username: 'fauzi', nama: 'Ahmad Fauzi S.Pd.I' },
      { kelas: 'X-B', nama_guru: 'Ahmad Fauzi S.Pd.Gr' }
    ),
    true
  );
  assert.equal(
    isMatchingWaliGuru(
      { id: 'u-6', username: 'budi', nama: 'Drs. H. Budi Santoso S.Pd M.Pd' },
      { kelas: 'XI-A', nama_guru: 'Budi  Santoso, S.Pd.' }
    ),
    true
  );
  assert.equal(
    isMatchingWaliGuru(
      { id: 'u-7', username: 'mfauzi', nama: 'M. Fauzi, S.Sos' },
      { kelas: 'XI-B', nama_guru: 'M Fauzi S.Sos.' }
    ),
    true
  );
});

// 5. Non-matching teacher still returns false (no false positives)
test('WK-05: Unrelated teacher is strictly rejected', () => {
  const user = { id: 'u-8', username: '199001012019031002', nama: 'Rina Kartika, S.Pd' };
  const guruRows = [
    { id: 'guru-8', user_id: 'u-8', nip: '199001012019031002', nama_guru: 'Rina Kartika, S.Pd' },
  ];
  const waliRow = { kelas: 'XII-A', guru_id: 'guru-99', nama_guru: 'Rini Kusuma, S.Pd', nip: '198801012015032001' };
  const enriched = enrichUserWithGuruRecord(user, guruRows);
  assert.equal(isMatchingWaliGuru(enriched, waliRow), false);
});

// 6. Static guards on schoolDataCache.ts, useWaliKelas.ts, RekapJurnalView.tsx, AdminDataView.tsx
test('WK-06: schoolDataCache.getCachedWaliKelas selects valid columns including nip and omits nonexistent user_id', () => {
  const cacheSrc = fs.readFileSync(path.join(process.cwd(), 'src/lib/schoolDataCache.ts'), 'utf8');
  const idx = cacheSrc.indexOf('export async function getCachedWaliKelas');
  assert.ok(idx !== -1, 'getCachedWaliKelas not found');
  const body = cacheSrc.slice(idx);
  assert.ok(!body.includes('user_id'), 'getCachedWaliKelas must not select nonexistent user_id column');
  assert.ok(body.includes('nip'), 'getCachedWaliKelas must select nip column');
  assert.ok(body.includes('throw error'), 'getCachedWaliKelas must throw on query error so empty array is not cached');
});

test('WK-07: useWaliKelas & RekapJurnalView use enrichUserWithGuruRecord + isMatchingWaliGuru', () => {
  const hookSrc = fs.readFileSync(path.join(process.cwd(), 'src/hooks/useWaliKelas.ts'), 'utf8');
  assert.ok(hookSrc.includes('enrichUserWithGuruRecord'), 'useWaliKelas must bridge data_guru via enrichUserWithGuruRecord');
  assert.ok(hookSrc.includes('isMatchingWaliGuru(enrichedUser, w)'), 'useWaliKelas must pass enrichedUser to isMatchingWaliGuru');

  const rekapSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/RekapJurnalView.tsx'), 'utf8');
  assert.ok(rekapSrc.includes('isMatchingWaliGuru(enrichedUser, w)'), 'RekapJurnalView must use isMatchingWaliGuru');

  const adminSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/AdminDataView.tsx'), 'utf8');
  assert.ok(adminSrc.includes("invalidateSchoolDataCache('wali_kelas')"), 'AdminDataView must invalidate wali_kelas cache on save');
});

console.log(`=== Completed: ${passed} passed ===`);
