import assert from 'assert';
import * as fs from 'fs';
import * as path from 'path';
import {
  fetchWithCache,
  invalidateSchoolDataCache,
  isOptionalEntityUnavailable,
  markOptionalEntityUnavailable,
} from '../src/lib/schoolDataCache';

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
  console.log('\n=== EGRESS & LOG INGESTION OPTIMIZATION VERIFICATION ===\n');

  // 1. In-flight deduplication & TTL cache in schoolDataCache
  invalidateSchoolDataCache('unit_test_');
  let fetchCount = 0;
  const fetcher = async () => {
    fetchCount++;
    await new Promise(r => setTimeout(r, 20));
    return { ok: true, count: fetchCount };
  };

  const [r1, r2, r3] = await Promise.all([
    fetchWithCache('unit_test_bundle', 60_000, fetcher),
    fetchWithCache('unit_test_bundle', 60_000, fetcher),
    fetchWithCache('unit_test_bundle', 60_000, fetcher),
  ]);
  check('1.1 fetchWithCache deduplicates concurrent in-flight requests to 1 call', fetchCount === 1 && r1.ok && r2.ok && r3.ok);

  const r4 = await fetchWithCache('unit_test_bundle', 60_000, fetcher);
  check('1.2 fetchWithCache serves subsequent call from TTL cache without network hit', fetchCount === 1 && r4.count === 1);

  invalidateSchoolDataCache('unit_test_');
  const r5 = await fetchWithCache('unit_test_bundle', 60_000, fetcher);
  check('1.3 invalidateSchoolDataCache clears matching keys cleanly', fetchCount === 2 && r5.count === 2);

  // 2. Sticky optional entity unavailable flag
  const optKey = `unit_test_opt_${Date.now()}`;
  check('2.1 Optional entity starts available', !isOptionalEntityUnavailable(optKey));
  markOptionalEntityUnavailable(optKey);
  check('2.2 markOptionalEntityUnavailable suppresses repeat 404/400 probing', isOptionalEntityUnavailable(optKey));

  // 3. Static checks across modified architecture files
  const nextConfig = fs.readFileSync(path.join(projectRoot, 'next.config.ts'), 'utf8');
  check('3.1 next.config.ts defines /sb/:path* same-origin rewrite', nextConfig.includes("source: '/sb/:path*'"));

  const supabaseClientSrc = fs.readFileSync(path.join(projectRoot, 'src/lib/supabaseClient.ts'), 'utf8');
  check('3.2 supabaseClient.ts includes rewriteToSameOriginProxy to eliminate OPTIONS preflights', supabaseClientSrc.includes('rewriteToSameOriginProxy'));

  const appScreenSrc = fs.readFileSync(path.join(projectRoot, 'src/components/AppScreen.tsx'), 'utf8');
  check('3.3 AppScreen.tsx guards SUBSCRIBED broadcast behind wasDisconnected reconnect', appScreenSrc.includes('wasDisconnected'));

  const homeGuruSrc = fs.readFileSync(path.join(projectRoot, 'src/components/HomeViewGuru.tsx'), 'utf8');
  check('3.4 HomeViewGuru.tsx filters realtime payloads by current teacher', homeGuruSrc.includes('isPayloadForCurrentTeacher'));

  const personalStatsSrc = fs.readFileSync(path.join(projectRoot, 'src/lib/personalAttendanceStats.ts'), 'utf8');
  check('3.5 personalAttendanceStats.ts no longer selects non-existent jadwal_piket.nama_guru', !personalStatsSrc.includes('daftar_guru, nama_guru, sekolah_id'));

  const attendanceAlpaSrc = fs.readFileSync(path.join(projectRoot, 'src/lib/attendanceAlpa.ts'), 'utf8');
  check('3.6 attendanceAlpa.ts no longer queries non-existent users.wajib_hadir_hanya_mengajar', !attendanceAlpaSrc.includes("select('id, nama, role, mata_pelajaran, wajib_hadir_hanya_mengajar')"));

  const pageSrc = fs.readFileSync(path.join(projectRoot, 'src/app/page.tsx'), 'utf8');
  check('3.7 page.tsx excludes avatar blob from routine session validation select', !pageSrc.includes('session_token, avatar, kota_kabupaten'));

  const sessionSyncSrc = fs.readFileSync(path.join(projectRoot, 'src/hooks/useSessionSync.ts'), 'utf8');
  check('3.8 useSessionSync.ts excludes avatar blob from routine session validation select', !sessionSyncSrc.includes('session_token, avatar, kota_kabupaten'));

  const rekapSiswaSrc = fs.readFileSync(path.join(projectRoot, 'src/components/RekapSiswaView.tsx'), 'utf8');
  check('3.9 RekapSiswaView.tsx scopes presensi_siswa realtime with sekolah_id filter', rekapSiswaSrc.includes("table: 'presensi_siswa', ...rtFilter"));

  const piketSrc = fs.readFileSync(path.join(projectRoot, 'src/components/PiketView.tsx'), 'utf8');
  check('3.10 PiketView.tsx skips 60s fallback polling when Realtime is SUBSCRIBED', piketSrc.includes('if (isRealtimeConnected) return;'));

  const infoSrc = fs.readFileSync(path.join(projectRoot, 'src/components/InformasiView.tsx'), 'utf8');
  check('3.11 InformasiView.tsx scopes announcements to sekolah_id and applies .limit()', infoSrc.includes(".eq('sekolah_id', user.sekolah_id)") && infoSrc.includes('.limit(50)'));

  const accountModalSrc = fs.readFileSync(path.join(projectRoot, 'src/components/AccountSettingsModal.tsx'), 'utf8');
  check('3.12 AccountSettingsModal.tsx compresses avatar uploads via compressImageToDataUrl', accountModalSrc.includes('compressImageToDataUrl'));
  check('3.13 AccountSettingsModal.tsx routes avatar uploads to Google Drive without base64 DB fallback', accountModalSrc.includes('uploadToDrive') && !accountModalSrc.includes('setSelectedAvatar(compressedUrl)'));

  const bkSrc = fs.readFileSync(path.join(projectRoot, 'src/components/BkJurnalView.tsx'), 'utf8');
  check('3.14 BkJurnalView.tsx does not store base64 fallback images into PostgreSQL', !bkSrc.includes('compressImageToDataUrl'));

  const rekapJurnalSrc = fs.readFileSync(path.join(projectRoot, 'src/components/RekapJurnalView.tsx'), 'utf8');
  check('3.15 RekapJurnalView.tsx does not store base64 fallback images into PostgreSQL', !rekapJurnalSrc.includes('compressImageToDataUrl'));

  const autoAlpaRouteSrc = fs.readFileSync(path.join(projectRoot, 'src/app/api/attendance/auto-alpa/route.ts'), 'utf8');
  check('3.16 auto-alpa route defaults daily cron to yesterday instead of full-month loop', autoAlpaRouteSrc.includes("dateParam || getWitaYesterdayStr()"));

  const sendRemindersSrc = fs.readFileSync(path.join(projectRoot, 'src/app/api/push/send-reminders/route.ts'), 'utf8');
  check('3.17 send-reminders route enforces active WITA window, cooldown, and zero select(*)', sendRemindersSrc.includes('isWithinActiveReminderWindow') && sendRemindersSrc.includes('REMINDER_DISPATCH_COOLDOWN_MS') && !sendRemindersSrc.includes(".select('*')"));

  const adminVerifSrc = fs.readFileSync(path.join(projectRoot, 'src/components/AdminVerifView.tsx'), 'utf8');
  check('3.18 AdminVerifView.tsx consolidates Realtime into 1 channel and avoids select(*)', adminVerifSrc.includes('verif-unified-') && !adminVerifSrc.includes(".select('*')"));

  const broadcastsSrc = fs.readFileSync(path.join(projectRoot, 'src/hooks/useBroadcasts.ts'), 'utf8');
  check('3.19 useBroadcasts.ts caches announcements with fetchWithCache and limits rows', broadcastsSrc.includes('fetchWithCache') && broadcastsSrc.includes('.limit(50)') && !broadcastsSrc.includes(".select('*')"));

  const workflowSrc = fs.readFileSync(path.join(projectRoot, 'src/lib/workflow.ts'), 'utf8');
  check('3.20 workflow.ts extends DAILY_STATE_CACHE_TTL_MS to 5 minutes', workflowSrc.includes('5 * 60 * 1000'));

  const migrationScriptExists = fs.existsSync(path.join(projectRoot, 'scripts/migrate-base64-to-gdrive.ts'));
  check('3.21 scripts/migrate-base64-to-gdrive.ts exists for per-database Google Drive migration', migrationScriptExists);

  const sqlMigrationExists = fs.existsSync(path.join(projectRoot, 'supabase/migrations/20261212_free_tier_1year_sustainability.sql'));
  check('3.22 20261212_free_tier_1year_sustainability.sql migration exists', sqlMigrationExists);

  console.log(`\nSummary: ${passed} passed, ${failed} failed\n`);
  if (failed > 0) process.exit(1);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
