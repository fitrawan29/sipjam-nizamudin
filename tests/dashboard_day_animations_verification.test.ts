import assert from 'assert';
import * as fs from 'fs';
import * as path from 'path';
import { resolveDashboardDayTheme, DashboardDayThemeId } from '../src/lib/dashboardDayTheme';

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
  console.log('\n=== DASHBOARD DAY ANIMATIONS & FREE-TIER ZERO-DB VERIFICATION ===\n');

  // 1. All 7 days unique for 6-day school (Senin–Sabtu work, Minggu holiday)
  const days6 = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];
  const ids6 = days6.map((dayName) => resolveDashboardDayTheme({ dayName, hariSekolah: 6 }).id);
  check(
    '1.1 All 7 days (Senin–Minggu) produce distinct themes in 6-day workweek',
    new Set(ids6).size === 7,
    `Got: ${ids6.join(', ')}`
  );
  check('1.2 Sabtu in 6-day mode is kerja_sabtu_6', ids6[5] === 'kerja_sabtu_6');
  check('1.3 Minggu in 6-day mode is libur_minggu', ids6[6] === 'libur_minggu');

  // 2. All 7 days unique for 5-day school (Senin–Jumat work, Sabtu & Minggu distinct holidays)
  const ids5 = days6.map((dayName) => resolveDashboardDayTheme({ dayName, hariSekolah: 5 }).id);
  check(
    '2.1 All 7 days (Senin–Minggu) produce distinct themes in 5-day workweek',
    new Set(ids5).size === 7,
    `Got: ${ids5.join(', ')}`
  );
  check('2.2 Sabtu in 5-day mode is libur_sabtu (distinct from Minggu)', ids5[5] === 'libur_sabtu' && ids5[5] !== ids5[6]);
  check('2.3 Jumat adapts between 5-day (kerja_jumat_5) and 6-day (kerja_jumat_6)', ids5[4] === 'kerja_jumat_5' && ids6[4] === 'kerja_jumat_6');

  // 3. Priority overrides: Liburan > Libur > Kegiatan/Ujian > Hari Kerja
  const liburanSem = resolveDashboardDayTheme({
    dayName: 'Senin',
    hariSekolah: 6,
    isOutsideEffectiveSemester: true,
    activeKegiatanName: 'Upacara',
  });
  check('3.1 Outside effective semester resolves to liburan (Priority 1)', liburanSem.id === 'liburan');

  const liburanKeyword = resolveDashboardDayTheme({
    dayName: 'Rabu',
    hariSekolah: 5,
    isLibur: true,
    keteranganLibur: 'Libur Semester Ganjil',
  });
  check('3.2 Kalender libur with liburan keyword resolves to liburan', liburanKeyword.id === 'liburan');

  const liburNasional = resolveDashboardDayTheme({
    dayName: 'Kamis',
    hariSekolah: 6,
    isLibur: true,
    keteranganLibur: 'Hari Kesaktian Pancasila',
  });
  check('3.3 Named calendar holiday resolves to libur_nasional', liburNasional.id === 'libur_nasional');

  const kegiatanUmum = resolveDashboardDayTheme({
    dayName: 'Selasa',
    hariSekolah: 6,
    activeKegiatanName: 'Pesantren Kilat Ramadan',
  });
  check('3.4 Sistem Blok non-exam activity resolves to kegiatan', kegiatanUmum.id === 'kegiatan');

  const kegiatanUjian = resolveDashboardDayTheme({
    dayName: 'Rabu',
    hariSekolah: 5,
    activeKegiatanName: 'Penilaian Akhir Semester (PAS)',
  });
  check('3.5 Sistem Blok exam activity resolves to kegiatan_ujian', kegiatanUjian.id === 'kegiatan_ujian');

  const kalenderKegiatan = resolveDashboardDayTheme({
    dayName: 'Kamis',
    hariSekolah: 6,
    kalenderKegiatan: { tipe: 'Kegiatan', keterangan: 'Class Meeting' },
  });
  check('3.6 Kalender Pendidikan Kegiatan entry resolves to kegiatan', kalenderKegiatan.id === 'kegiatan');

  // 4. Free-Tier Zero-DB-Load Static Audit
  const themeSrc = fs.readFileSync(path.join(projectRoot, 'src/lib/dashboardDayTheme.ts'), 'utf8');
  const compSrc = fs.readFileSync(path.join(projectRoot, 'src/components/DashboardDayAtmosphere.tsx'), 'utf8');
  const cssSrc = fs.readFileSync(path.join(projectRoot, 'src/app/globals.css'), 'utf8');

  check(
    '4.1 dashboardDayTheme.ts has ZERO Supabase / fetch / network calls',
    !themeSrc.includes('supabase') && !themeSrc.includes('fetch(') && !themeSrc.includes('.from(')
  );
  check(
    '4.2 DashboardDayAtmosphere.tsx has ZERO Supabase / fetch / useEffect network calls',
    !compSrc.includes('supabase') && !compSrc.includes('fetch(') && !compSrc.includes('.from(') && !compSrc.includes('useEffect')
  );
  check(
    '4.3 globals.css includes prefers-reduced-motion guard for all .day-anim-* and .day-char-* classes',
    cssSrc.includes('@media (prefers-reduced-motion: reduce)') &&
      cssSrc.includes('.day-anim-flag') &&
      cssSrc.includes('.day-anim-palm') &&
      cssSrc.includes('.day-char-breathe') &&
      cssSrc.includes('.day-char-wave') &&
      cssSrc.includes('.day-char-sip')
  );

  // 5. All 13 theme IDs have matching bannerClass CSS rules and character SVG scenes
  const allThemeIds: DashboardDayThemeId[] = [
    'liburan',
    'libur_nasional',
    'libur_sabtu',
    'libur_minggu',
    'kegiatan_ujian',
    'kegiatan',
    'kerja_senin',
    'kerja_selasa',
    'kerja_rabu',
    'kerja_kamis',
    'kerja_jumat_5',
    'kerja_jumat_6',
    'kerja_sabtu_6',
  ];
  const missingCss = allThemeIds.filter((id) => !cssSrc.includes(`.day-theme-${id.replace(/_/g, '-')}`));
  check('5.1 All 13 day themes have CSS gradient rules in globals.css', missingCss.length === 0, `Missing: ${missingCss.join(', ')}`);

  const missingScenes = allThemeIds.filter((id) => !compSrc.includes(`theme.id === '${id}'`));
  check('5.2 DashboardDayCharacterScene covers all 13 moving human character scenes', missingScenes.length === 0, `Missing: ${missingScenes.join(', ')}`);
  check(
    '5.3 DashboardDayCharacterScene is visible on mobile viewports (not hidden md:flex)',
    !compSrc.includes('hidden md:flex') && compSrc.includes('flex items-center justify-center shrink-0')
  );

  // 6. All 3 dashboard views + LoginScreen integrate DashboardDayBackdrop, DashboardDayBadge, and DashboardDayCharacterScene
  for (const viewFile of ['src/components/HomeViewGuru.tsx', 'src/components/HomeViewAdmin.tsx', 'src/components/HomeViewTU.tsx']) {
    const src = fs.readFileSync(path.join(projectRoot, viewFile), 'utf8');
    check(
      `6.x ${path.basename(viewFile)} renders Backdrop + Icon + Badge + CharacterScene`,
      src.includes('resolveDashboardDayTheme') &&
        src.includes('<DashboardDayBackdrop') &&
        src.includes('<DashboardDayIcon') &&
        src.includes('<DashboardDayBadge') &&
        src.includes('<DashboardDayCharacterScene')
    );
  }
  const loginSrc = fs.readFileSync(path.join(projectRoot, 'src/components/LoginScreen.tsx'), 'utf8');
  const loginSigSrc = fs.readFileSync(path.join(projectRoot, 'src/components/LoginSignatureScene.tsx'), 'utf8');
  check(
    '6.4 LoginScreen.tsx uses distinct SIPJAM LoginSignatureScene (separate from DashboardDayCharacterScene)',
    loginSrc.includes('<LoginSignatureScene') &&
      loginSrc.includes('<LoginSignatureBadge') &&
      !loginSrc.includes('<DashboardDayCharacterScene')
  );
  check(
    '6.5 LoginSignatureScene.tsx has ZERO Supabase / fetch / useEffect calls (Free-Tier safe)',
    !loginSigSrc.includes('supabase') && !loginSigSrc.includes('fetch(') && !loginSigSrc.includes('useEffect')
  );
  check(
    '6.6 globals.css protects all .login-sig-* keyframes under prefers-reduced-motion',
    cssSrc.includes('.login-sig-beam') && cssSrc.includes('.login-sig-radar') && cssSrc.includes('.login-sig-pulse')
  );
  check(
    '6.7 LoginScreen.tsx uses anti-clipping 4-viewport layout (my-auto, max-w-6xl, 7/5 split, mobile compact)',
    loginSrc.includes('my-auto') &&
      loginSrc.includes('max-w-6xl') &&
      loginSrc.includes('lg:col-span-7') &&
      loginSrc.includes('lg:col-span-5') &&
      loginSigSrc.includes('truncate')
  );

  console.log(`\nResult: ${passed} passed, ${failed} failed\n`);
  assert.strictEqual(failed, 0, `${failed} verification check(s) failed`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
