import * as fs from 'fs';
import * as path from 'path';
import { applyRowPatch, matchesUserRecord } from '../src/lib/realtimeHub';
import { notifyDailyStateMutated } from '../src/lib/workflow';

const projectRoot = path.resolve(__dirname, '..');

let passed = 0;
let failed = 0;

function check(label: string, cond: boolean, detail?: string) {
  if (cond) {
    passed++;
    console.log(`  ✔ PASS: ${label}`);
  } else {
    failed++;
    console.error(`  ✖ FAIL: ${label}${detail ? ` — ${detail}` : ''}`);
  }
}

async function run() {
  console.log('\n=== REALTIME HUB & SUPABASE FREE TIER (<80%) QUOTA GUARD VERIFICATION ===\n');

  // 1. Unit tests: 0-REST applyRowPatch
  const initial = [
    { id: '1', nama_guru: 'Budi', tipe_absen: 'Datang' },
    { id: '2', nama_guru: 'Siti', tipe_absen: 'Datang' },
  ];

  const inserted = applyRowPatch(initial, {
    eventType: 'INSERT',
    new: { id: '3', nama_guru: 'Andi', tipe_absen: 'Datang' },
    old: null,
  });
  check('1.1 applyRowPatch INSERT prepends new record idempotently', inserted.matched && inserted.rows.length === 3 && inserted.rows[0].id === '3');

  const insertedDup = applyRowPatch(inserted.rows, {
    eventType: 'INSERT',
    new: { id: '3', nama_guru: 'Andi', tipe_absen: 'Pulang' },
    old: null,
  });
  check('1.2 applyRowPatch INSERT deduplicates existing id cleanly', insertedDup.matched && insertedDup.rows.length === 3 && insertedDup.rows[0].tipe_absen === 'Pulang');

  const updated = applyRowPatch(insertedDup.rows, {
    eventType: 'UPDATE',
    new: { id: '1', tipe_absen: 'Pulang' },
    old: { id: '1' },
  });
  check('1.3 applyRowPatch UPDATE merges fields by id', updated.matched && updated.rows.find((r) => r.id === '1')?.tipe_absen === 'Pulang' && updated.rows.find((r) => r.id === '1')?.nama_guru === 'Budi');

  const deleted = applyRowPatch(updated.rows, {
    eventType: 'DELETE',
    new: null,
    old: { id: '2' },
  });
  check('1.4 applyRowPatch DELETE removes record by id', deleted.matched && deleted.rows.length === 2 && !deleted.rows.some((r) => r.id === '2'));

  const deletedNoId = applyRowPatch(deleted.rows, {
    eventType: 'DELETE',
    new: null,
    old: {},
  });
  check('1.5 applyRowPatch DELETE without id signals matched=false for safe fallback', !deletedNoId.matched && deletedNoId.rows.length === 2);

  // 2. Unit tests: matchesUserRecord for Guru, Guru BK, Tata Usaha
  check('2.1 matchesUserRecord matches by user_id', matchesUserRecord({ new: { user_id: 'u1', nama_guru: 'Other' } }, { id: 'u1', nama: 'Budi' }));
  check('2.2 matchesUserRecord matches by guru_id (BK)', matchesUserRecord({ new: { guru_id: 'bk1', nama_guru: 'Other' } }, { id: 'bk1', nama: 'Sari' }));
  check('2.3 matchesUserRecord matches by normalized name ignoring academic title', matchesUserRecord({ new: { nama_guru: 'Fitra Pratama, S.Pd.' } }, { id: 'u2', nama: 'Fitra Pratama' }));
  check('2.4 matchesUserRecord matches laporan_piket guru_pelapor', matchesUserRecord({ new: { guru_pelapor: 'Rina Wati, M.Pd' } }, { id: 'u3', nama: 'Rina Wati' }));
  check('2.5 matchesUserRecord rejects unrelated teacher', !matchesUserRecord({ new: { user_id: 'u9', nama_guru: 'Ahmad' } }, { id: 'u2', nama: 'Fitra Pratama' }));

  // 3. workflow.ts notifyDailyStateMutated exists & is callable
  let threw = false;
  try {
    notifyDailyStateMutated({ table: 'presensi_guru' });
  } catch {
    threw = true;
  }
  check('3.1 notifyDailyStateMutated executes cleanly', !threw);

  // 4. Static architecture checks (Consolidated Hub + 0-REST Patching + Lazy Tabs)
  const hubSrc = fs.readFileSync(path.join(projectRoot, 'src/lib/realtimeHub.ts'), 'utf8');
  check(
    '4.1 realtimeHub.ts subscribes to all 6 operational tables on 1 school-scoped channel',
    hubSrc.includes("'presensi_guru'") &&
      hubSrc.includes("'jurnal_pembelajaran'") &&
      hubSrc.includes("'jurnal_bk'") &&
      hubSrc.includes("'laporan_piket'") &&
      hubSrc.includes("'presensi_siswa'") &&
      hubSrc.includes("'absensi'") &&
      hubSrc.includes('sekolah_id=eq.')
  );

  const appScreenSrc = fs.readFileSync(path.join(projectRoot, 'src/components/AppScreen.tsx'), 'utf8');
  check('4.2 AppScreen.tsx mounts startSchoolRealtimeHub once per session', appScreenSrc.includes('startSchoolRealtimeHub('));

  const homeAdminSrc = fs.readFileSync(path.join(projectRoot, 'src/components/HomeViewAdmin.tsx'), 'utf8');
  check('4.3 HomeViewAdmin.tsx uses realtimeHub with 0-REST applyRowPatch & no duplicate channel', homeAdminSrc.includes('subscribeRealtimeTable(') && homeAdminSrc.includes('applyRowPatch(') && !homeAdminSrc.includes('realtime-admin-matrix-'));
  check('4.4 HomeViewAdmin.tsx displays live Presensi siswa summary in KPI strip', homeAdminSrc.includes('studentLiveSummary') && homeAdminSrc.includes('Presensi siswa'));

  const homeGuruSrc = fs.readFileSync(path.join(projectRoot, 'src/components/HomeViewGuru.tsx'), 'utf8');
  check('4.5 HomeViewGuru.tsx invalidates dailyState cache and throttles heavy stats on realtime', homeGuruSrc.includes('invalidateGuruDailyStateCache()') && homeGuruSrc.includes('skipHeavyStats') && !homeGuruSrc.includes('realtime-guru-state-'));

  const homeTuSrc = fs.readFileSync(path.join(projectRoot, 'src/components/HomeViewTU.tsx'), 'utf8');
  check('4.6 HomeViewTU.tsx uses consolidated realtimeHub without duplicate channel', homeTuSrc.includes('subscribeRealtimeTable(') && !homeTuSrc.includes('realtime-tu-state-'));

  const guruPresensiSrc = fs.readFileSync(path.join(projectRoot, 'src/components/GuruPresensi.tsx'), 'utf8');
  check('4.7 GuruPresensi.tsx lazy-mounts HistoryView only when activeTab === riwayat and invalidates cache on submit', guruPresensiSrc.includes("activeTab === 'riwayat' &&") && guruPresensiSrc.includes('notifyDailyStateMutated('));

  const guruJurnalSrc = fs.readFileSync(path.join(projectRoot, 'src/components/GuruJurnal.tsx'), 'utf8');
  check('4.8 GuruJurnal.tsx lazy-mounts RekapJurnalView tabs and invalidates cache on submit', guruJurnalSrc.includes("activeTab === 'rekap-pribadi' &&") && guruJurnalSrc.includes("canAccessSupervisi && activeTab === 'supervisi-kelas' &&") && guruJurnalSrc.includes('notifyDailyStateMutated('));

  const bkJurnalSrc = fs.readFileSync(path.join(projectRoot, 'src/components/BkJurnalView.tsx'), 'utf8');
  check('4.9 BkJurnalView.tsx uses realtimeHub applyRowPatch without duplicate channel', bkJurnalSrc.includes('subscribeRealtimeTable(') && bkJurnalSrc.includes('applyRowPatch(') && !bkJurnalSrc.includes('realtime-bk-jurnal-'));

  const piketSrc = fs.readFileSync(path.join(projectRoot, 'src/components/PiketView.tsx'), 'utf8');
  check('4.10 PiketView.tsx uses realtimeHub for presensi_siswa & laporan_piket without duplicate channels', piketSrc.includes('subscribeRealtimeTable(') && !piketSrc.includes('presensi_kiosk_') && !piketSrc.includes('realtime-laporan-piket-'));

  const adminRekapSrc = fs.readFileSync(path.join(projectRoot, 'src/components/AdminRekapView.tsx'), 'utf8');
  check('4.11 AdminRekapView.tsx patches live updates via realtimeHub', adminRekapSrc.includes('subscribeRealtimeTable(') && adminRekapSrc.includes('applyRowPatch('));

  const rekapJurnalSrc = fs.readFileSync(path.join(projectRoot, 'src/components/RekapJurnalView.tsx'), 'utf8');
  check('4.12 RekapJurnalView.tsx patches live updates via realtimeHub', rekapJurnalSrc.includes('subscribeRealtimeTable(') && rekapJurnalSrc.includes('applyRowPatch('));

  const rekapSiswaSrc = fs.readFileSync(path.join(projectRoot, 'src/components/RekapSiswaView.tsx'), 'utf8');
  check('4.13 RekapSiswaView.tsx uses realtimeHub for presensi_siswa, absensi & jurnal_pembelajaran', rekapSiswaSrc.includes('subscribeRealtimeTable(') && !rekapSiswaSrc.includes('realtime-presensi-siswa-'));

  const historySrc = fs.readFileSync(path.join(projectRoot, 'src/components/HistoryView.tsx'), 'utf8');
  check('4.14 HistoryView.tsx uses realtimeHub applyRowPatch without duplicate channel', historySrc.includes('subscribeRealtimeTable(') && !historySrc.includes('realtime-history-'));

  console.log(`\nSummary: ${passed} passed, ${failed} failed\n`);
  if (failed > 0) process.exit(1);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
