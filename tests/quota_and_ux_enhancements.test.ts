import assert from 'assert';
import * as fs from 'fs';
import * as path from 'path';
import {
  evaluateStudentEws,
  buildStudentEwsWhatsAppUrl,
  DEFAULT_STUDENT_EWS_THRESHOLDS,
} from '../src/lib/studentEws';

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
  console.log('\n=== QUOTA, ZERO-EGRESS FEATURES & UX ENHANCEMENTS VERIFICATION ===\n');

  // 1. Wave 1: Consolidated Realtime Hub & Persistent localStorage Master Cache
  const realtimeHubSrc = fs.readFileSync(path.join(projectRoot, 'src/lib/realtimeHub.ts'), 'utf8');
  check(
    '1.1 realtimeHub.ts consolidates pengaturan, data_guru, and pengumuman into single hub',
    realtimeHubSrc.includes("'pengaturan'") &&
      realtimeHubSrc.includes("'data_guru'") &&
      realtimeHubSrc.includes("'pengumuman'") &&
      realtimeHubSrc.includes("event: 'config_updated'")
  );
  check(
    '1.2 realtimeHub.ts implements visibility idle pause to reduce background Log Ingestion',
    realtimeHubSrc.includes('HIDDEN_PAUSE_MS') && realtimeHubSrc.includes('visibilitychange')
  );

  const appScreenSrc = fs.readFileSync(path.join(projectRoot, 'src/components/AppScreen.tsx'), 'utf8');
  check(
    '1.3 AppScreen.tsx no longer opens a separate school-config Realtime channel',
    !appScreenSrc.includes('school-config-${schoolId}') && appScreenSrc.includes('subscribeRealtimeStatus')
  );

  const broadcastsSrc = fs.readFileSync(path.join(projectRoot, 'src/hooks/useBroadcasts.ts'), 'utf8');
  check(
    '1.4 useBroadcasts.ts uses consolidated realtimeHub instead of a duplicate channel',
    broadcastsSrc.includes("subscribeRealtimeTable('pengumuman'") && !broadcastsSrc.includes('realtime-broadcasts-')
  );

  const cacheSrc = fs.readFileSync(path.join(projectRoot, 'src/lib/schoolDataCache.ts'), 'utf8');
  check(
    '1.5 schoolDataCache.ts supports persistLocal (localStorage) for slow-changing master data',
    cacheSrc.includes('persistLocal?: boolean') && cacheSrc.includes('TTL_LOCAL_MASTER')
  );

  const rpcMigrationPath = path.join(projectRoot, 'supabase/migrations/20261217_monthly_kpi_rpc.sql');
  const rpcSql = fs.existsSync(rpcMigrationPath) ? fs.readFileSync(rpcMigrationPath, 'utf8') : '';
  check(
    '1.6 Monthly KPI summary SQL RPC migration exists and defines get_school_monthly_kpi_summary',
    rpcSql.includes('get_school_monthly_kpi_summary')
  );

  // 2. Wave 2: Student EWS, Action Center, and Quick Command Palette (No offlineQueue per user feedback)
  check(
    '2.1 offlineQueue.ts is NOT created (honoring user feedback)',
    !fs.existsSync(path.join(projectRoot, 'src/lib/offlineQueue.ts'))
  );

  const sampleStudents = [
    { nama_siswa: 'Budi Santoso', nisn: '001', kelas: 'X-1', alpa: 3, terlambat: 1, bolos: 0, sakit: 1, izin: 0, no_hp_ortu: '08123456789' },
    { nama_siswa: 'Siti Aminah', nisn: '002', kelas: 'X-1', alpa: 0, terlambat: 4, bolos: 0, sakit: 0, izin: 1, no_hp_ortu: '628111222333' },
    { nama_siswa: 'Andi Normal', nisn: '003', kelas: 'X-1', alpa: 1, terlambat: 2, bolos: 0, sakit: 2, izin: 1 },
    { nama_siswa: 'Riko Bolos', nisn: '004', kelas: 'X-1', alpa: 1, terlambat: 0, bolos: 2, sakit: 0, izin: 0 },
  ];
  const ewsAlerts = evaluateStudentEws(sampleStudents, DEFAULT_STUDENT_EWS_THRESHOLDS);
  check(
    '2.2 evaluateStudentEws flags Alpa >= 3, Terlambat >= 4, and Bolos >= 2 while skipping normal students',
    ewsAlerts.length === 3 &&
      !ewsAlerts.some((a) => a.nama === 'Andi Normal') &&
      ewsAlerts.some((a) => a.nama === 'Budi Santoso' && a.severity === 'critical') &&
      ewsAlerts.some((a) => a.nama === 'Siti Aminah' && a.severity === 'warning') &&
      ewsAlerts.some((a) => a.nama === 'Riko Bolos' && a.severity === 'critical')
  );

  const waUrl = buildStudentEwsWhatsAppUrl(
    ewsAlerts.find((a) => a.nama === 'Budi Santoso')!,
    'Desember 2026',
    'SMA Nizamudin'
  );
  check(
    '2.3 buildStudentEwsWhatsAppUrl normalizes 08 -> 628 and encodes message',
    waUrl.startsWith('https://wa.me/628123456789?text=') && waUrl.includes('Budi%20Santoso')
  );

  const rekapSiswaSrc = fs.readFileSync(path.join(projectRoot, 'src/components/RekapSiswaView.tsx'), 'utf8');
  check(
    '2.4 RekapSiswaView.tsx integrates Early Warning System panel',
    rekapSiswaSrc.includes('evaluateStudentEws') && rekapSiswaSrc.includes('buildStudentEwsWhatsAppUrl')
  );

  const homeGuruSrc = fs.readFileSync(path.join(projectRoot, 'src/components/HomeViewGuru.tsx'), 'utf8');
  const homeAdminSrc = fs.readFileSync(path.join(projectRoot, 'src/components/HomeViewAdmin.tsx'), 'utf8');
  check(
    '2.5 HomeViewGuru and HomeViewAdmin include Action Center and ClaySkeleton',
    homeGuruSrc.includes('Perlu Tindakan Hari Ini') &&
      homeGuruSrc.includes('ClaySkeleton') &&
      homeAdminSrc.includes('Action Center Hari Ini') &&
      homeAdminSrc.includes('ClaySkeleton')
  );

  check(
    '2.6 AppScreen.tsx mounts QuickCommandPalette with Ctrl+K shortcut',
    appScreenSrc.includes('QuickCommandPalette') && appScreenSrc.includes("e.key.toLowerCase() === 'k'")
  );

  // 3. Wave 3: Lite Mode & UX Polish
  const themeCtxSrc = fs.readFileSync(path.join(projectRoot, 'src/context/ThemeContext.tsx'), 'utf8');
  const globalAtmoSrc = fs.readFileSync(path.join(projectRoot, 'src/components/GlobalSeasonalAtmosphere.tsx'), 'utf8');
  const dashAtmoSrc = fs.readFileSync(path.join(projectRoot, 'src/components/DashboardDayAtmosphere.tsx'), 'utf8');
  const accModalSrc = fs.readFileSync(path.join(projectRoot, 'src/components/AccountSettingsModal.tsx'), 'utf8');

  check(
    '3.1 ThemeContext exposes liteMode persisted to sipjam_lite_mode',
    themeCtxSrc.includes('sipjam_lite_mode') && themeCtxSrc.includes('setLiteMode')
  );
  check(
    '3.2 GlobalSeasonalAtmosphere and DashboardDayAtmosphere respect liteMode',
    globalAtmoSrc.includes('if (liteMode) return null;') && dashAtmoSrc.includes('if (liteMode) return null;')
  );
  check(
    '3.3 AccountSettingsModal exposes Mode Hemat Daya toggle and Sinkronkan Cache Lokal action',
    accModalSrc.includes('Mode Hemat Daya') && accModalSrc.includes('invalidateSchoolDataCache')
  );

  console.log(`\nSummary: ${passed} passed, ${failed} failed\n`);
  assert.strictEqual(failed, 0, `${failed} verification checks failed`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
