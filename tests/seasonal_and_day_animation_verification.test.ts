import * as fs from 'fs';
import * as path from 'path';
import {
  resolveLoginSeasonalTheme,
  resolveSkbDayInfo,
} from '../src/lib/loginSeasonalTheme';
import {
  resolveDashboardDayTheme,
} from '../src/lib/dashboardDayTheme';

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

function run() {
  console.log('\n=== SKB SEASONAL & DASHBOARD DAY ANIMATION VERIFICATION (0 SUPABASE FOOTPRINT) ===\n');

  // 1. SKB 3 Menteri 2025–2026 Libur Nasional & Cuti Bersama
  const idulFitri2026 = resolveSkbDayInfo('2026-03-21');
  check('1.1 SKB 2026 Idul Fitri terdeteksi sebagai hari puncak', idulFitri2026?.id === 'idul_fitri' && idulFitri2026?.isPeakDay === true);

  const cutiFitri2026 = resolveSkbDayInfo('2026-03-23');
  check('1.2 SKB 2026 Cuti Bersama Idul Fitri terdeteksi', cutiFitri2026?.id === 'idul_fitri' && cutiFitri2026?.isCutiBersama === true && cutiFitri2026?.isSkbOfficial === true);

  const cutiImlek2026 = resolveSkbDayInfo('2026-02-16');
  check('1.3 SKB 2026 Cuti Bersama Imlek terdeteksi', cutiImlek2026?.id === 'imlek' && cutiImlek2026?.isCutiBersama === true);

  const cutiNatal2026 = resolveSkbDayInfo('2026-12-24');
  check('1.4 SKB 2026 Cuti Bersama Natal terdeteksi', cutiNatal2026?.id === 'natal' && cutiNatal2026?.isCutiBersama === true);

  const natal2026 = resolveSkbDayInfo('2026-12-25');
  check('1.5 SKB 2026 Hari Raya Natal terdeteksi sebagai puncak resmi', natal2026?.id === 'natal' && natal2026?.isPeakDay === true && natal2026?.isSkbOfficial === true);

  const pramuka = resolveSkbDayInfo('2026-08-14');
  check('1.6 Hari Pramuka (14 Agt) terdeteksi', pramuka?.id === 'pendidikan_nasional' && pramuka?.badgeLabel.includes('Pramuka'));

  const santri = resolveSkbDayInfo('2026-10-22');
  check('1.7 Hari Santri Nasional (22 Okt) terdeteksi', santri?.id === 'pendidikan_nasional' && santri?.badgeLabel.includes('Santri'));

  const normalDay = resolveLoginSeasonalTheme('2026-04-08');
  check('1.8 Hari biasa di luar jendela SKB/musiman mengembalikan null', normalDay === null);

  // 2. Dashboard Day Theme: Cuti Bersama, Libur, Kegiatan Spesifik, Hari Kerja + Shift
  const cutiDash = resolveDashboardDayTheme({
    dayName: 'Senin',
    hariSekolah: 5,
    witaDateStr: '2026-03-23',
    timeStr: '08:00',
  });
  check('2.1 Dashboard otomatis mendeteksi Cuti Bersama SKB tanpa input manual DB', cutiDash.id === 'cuti_bersama' && cutiDash.seasonalTheme?.isCutiBersama === true);

  const ujianDash = resolveDashboardDayTheme({
    dayName: 'Selasa',
    activeKegiatanName: 'Penilaian Akhir Semester (PAS)',
    timeStr: '09:00',
  });
  check('2.2 Hari Kegiatan Ujian terdeteksi sebagai kegiatan_ujian', ujianDash.id === 'kegiatan_ujian');

  const rapatDash = resolveDashboardDayTheme({
    dayName: 'Rabu',
    activeKegiatanName: 'Rapat Kerja & IHT Kurikulum',
    timeStr: '10:00',
  });
  check('2.3 Hari Kegiatan Rapat/IHT terdeteksi sebagai kegiatan_rapat', rapatDash.id === 'kegiatan_rapat');

  const raporDash = resolveDashboardDayTheme({
    dayName: 'Jumat',
    kalenderKegiatan: { tipe: 'Kegiatan', keterangan: 'Pembagian Rapor Semester Ganjil' },
    timeStr: '08:30',
  });
  check('2.4 Hari Pembagian Rapor terdeteksi sebagai kegiatan_rapor', raporDash.id === 'kegiatan_rapor');

  const lombaDash = resolveDashboardDayTheme({
    dayName: 'Kamis',
    activeKegiatanName: 'Classmeeting & Lomba P5',
    timeStr: '09:30',
  });
  check('2.5 Hari Classmeeting/Lomba terdeteksi sebagai kegiatan_lomba', lombaDash.id === 'kegiatan_lomba');

  const seninPagi = resolveDashboardDayTheme({
    dayName: 'Senin',
    hariSekolah: 5,
    timeStr: '07:30',
    witaDateStr: '2026-08-17',
  });
  check('2.6 Hari Kerja pada tanggal SKB HUT RI membawa seasonalTheme kemerdekaan', seninPagi.id === 'kerja_senin' && seninPagi.shiftId === 'pagi' && seninPagi.seasonalTheme?.id === 'kemerdekaan');

  // 3. Static checks: Zero-Supabase-Footprint & Pause Control & Shift vs Day fix
  const zeroDbFiles = [
    'src/lib/loginSeasonalTheme.ts',
    'src/lib/dashboardDayTheme.ts',
    'src/components/DashboardDayAtmosphere.tsx',
    'src/components/GlobalSeasonalAtmosphere.tsx',
    'src/components/LoginSeasonalAtmosphere.tsx',
    'src/components/FestiveCanvasEngine.tsx',
    'src/components/PreLoginSplash.tsx',
    'src/components/VectorPeopleScene.tsx',
  ];
  for (const rel of zeroDbFiles) {
    const src = fs.readFileSync(path.join(projectRoot, rel), 'utf8');
    const hasSupabaseOrFetch = src.includes('supabaseClient') || src.includes("from('") || src.includes('fetch(');
    check(`3.x Zero-Supabase-Footprint: ${rel} bebas query/fetch`, !hasSupabaseOrFetch);
  }

  const globalAtmSrc = fs.readFileSync(path.join(projectRoot, 'src/components/GlobalSeasonalAtmosphere.tsx'), 'utf8');
  check('3.7 GlobalSeasonalAtmosphere menyuntikkan data-time-mood, data-festive-skin, ribbon, dan kontrol 3-mode', globalAtmSrc.includes('root.dataset.timeMood') && globalAtmSrc.includes('root.dataset.festiveSkin') && globalAtmSrc.includes('data-festive-ribbon') && globalAtmSrc.includes('sipjam_motion_mode'));

  const canvasSrc = fs.readFileSync(path.join(projectRoot, 'src/components/FestiveCanvasEngine.tsx'), 'utf8');
  check('3.8 FestiveCanvasEngine mendukung 4 preset waktu WITA & guard visibility/ujian/reduced-motion', canvasSrc.includes('workday_pagi') && canvasSrc.includes('workday_siang') && canvasSrc.includes('workday_sore') && canvasSrc.includes('workday_malam') && canvasSrc.includes('visibilitychange') && canvasSrc.includes('student-exam-container') && canvasSrc.includes('prefers-reduced-motion'));

  const dayAtmSrc = fs.readFileSync(path.join(projectRoot, 'src/components/DashboardDayAtmosphere.tsx'), 'utf8');
  check('3.9 DashboardDayAtmosphere hanya mengganti ke shift scene saat sore/pulang/malam & punya lapisan langit/bunting', dayAtmSrc.includes("theme.shiftId === 'sore' || theme.shiftId === 'pulang' || theme.shiftId === 'malam'") && dayAtmSrc.includes('day-sunbeam-sweep') && dayAtmSrc.includes('day-bunting-sway'));

  const cssSrc = fs.readFileSync(path.join(projectRoot, 'src/app/globals.css'), 'utf8');
  check('3.10 globals.css mendefinisikan skin data-time-mood, data-festive-skin, ribbon, menu & tombol', cssSrc.includes('html[data-time-mood="pagi"]') && cssSrc.includes('html[data-time-mood="malam"]') && cssSrc.includes('html[data-festive-skin="natal"]') && cssSrc.includes('.festive-top-ribbon') && cssSrc.includes('[data-festive-ribbon]') && cssSrc.includes('--festive-accent') && cssSrc.includes('--festive-btn-bg') && cssSrc.includes('[data-nav-item="sidebar"][data-nav-active="true"]'));

  const appScreenSrc = fs.readFileSync(path.join(projectRoot, 'src/components/AppScreen.tsx'), 'utf8');
  check('3.11 AppScreen.tsx menandai tombol sidebar, bottom nav, dan logo SIPJAM', appScreenSrc.includes('data-nav-item="sidebar"') && appScreenSrc.includes('data-nav-item="bottom"') && appScreenSrc.includes('data-nav-active') && appScreenSrc.includes('sipjam-brand-emblem') && appScreenSrc.includes('sipjam-brand-wordmark'));

  const loginSrc = fs.readFileSync(path.join(projectRoot, 'src/components/LoginScreen.tsx'), 'utf8');
  check('3.12 LoginScreen.tsx menerapkan sipjam-brand-emblem & sipjam-brand-wordmark', loginSrc.includes('sipjam-brand-emblem') && loginSrc.includes('sipjam-brand-wordmark'));

  const splashSrc = fs.readFileSync(path.join(projectRoot, 'src/components/PreLoginSplash.tsx'), 'utf8');
  check('3.13 PreLoginSplash.tsx adaptif SKB & waktu WITA dengan VectorPeopleScene', splashSrc.includes('resolveLoginSeasonalTheme') && splashSrc.includes('splash-logo-reveal') && splashSrc.includes('splash-ring-pulse') && splashSrc.includes('VectorPeopleScene'));

  const vectorSrc = fs.readFileSync(path.join(projectRoot, 'src/components/VectorPeopleScene.tsx'), 'utf8');
  const allVectorScenes = [
    'idul_fitri',
    'ramadan',
    'idul_adha',
    'tahun_baru_islam',
    'maulid_isra',
    'natal',
    'paskah',
    'nyepi',
    'waisak',
    'imlek',
    'kemerdekaan',
    'tahun_baru',
    'pendidikan_nasional',
    'nasional_lainnya',
    "timeMood === 'pagi'",
    "timeMood === 'siang'",
    "timeMood === 'sore'",
    "timeMood === 'malam'",
  ];
  check('3.14 VectorPeopleScene mencakup seluruh 14 perayaan SKB & 4 aktivitas waktu WITA', allVectorScenes.every((k) => vectorSrc.includes(k)));
  check('3.15 VectorPeopleScene terpasang di LoginScreen & DashboardDayAtmosphere', loginSrc.includes('VectorPeopleScene') && dayAtmSrc.includes('VectorPeopleScene'));

  console.log(`\nSummary: ${passed} passed, ${failed} failed\n`);
  if (failed > 0) process.exit(1);
}

run();
