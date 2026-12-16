import assert from 'assert';
import * as fs from 'fs';
import * as path from 'path';
import {
  resolveDashboardDayTheme,
  resolveDashboardShift,
  DashboardShiftId,
} from '../src/lib/dashboardDayTheme';
import { resolveAutoThemeByWitaHour } from '../src/context/ThemeContext';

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
  console.log('\n=== SHIFT VECTOR ANIMATIONS & AUTO DARK MODE (ZERO-DB) VERIFICATION ===\n');

  // 1. Shift time resolution (Pagi, Siang, Sore, Pulang, Malam)
  check('1.1 07:15 WITA resolves to pagi', resolveDashboardShift({ timeStr: '07:15' }) === 'pagi');
  check('1.2 12:30 WITA resolves to siang', resolveDashboardShift({ timeStr: '12:30' }) === 'siang');
  check('1.3 15:45 WITA (not pulang window) resolves to sore', resolveDashboardShift({ timeStr: '15:45' }) === 'sore');
  check(
    '1.4 15:45 WITA with isPulangWindow=true resolves to pulang',
    resolveDashboardShift({ timeStr: '15:45', isPulangWindow: true }) === 'pulang'
  );
  check(
    '1.5 hasCheckedOut=true during work hours overrides to pulang',
    resolveDashboardShift({ timeStr: '13:10', hasCheckedOut: true }) === 'pulang'
  );
  check('1.6 19:30 WITA resolves to malam', resolveDashboardShift({ timeStr: '19:30' }) === 'malam');
  check('1.7 02:15 WITA resolves to malam', resolveDashboardShift({ timeStr: '02:15' }) === 'malam');

  const workWithShift = resolveDashboardDayTheme({
    dayName: 'Rabu',
    hariSekolah: 5,
    timeStr: '15:30',
    hasCheckedOut: true,
  });
  check(
    '1.8 resolveDashboardDayTheme attaches shiftId=pulang & shiftLabel on work day',
    workWithShift.category === 'kerja' &&
      workWithShift.shiftId === 'pulang' &&
      workWithShift.shiftLabel === 'Absen Pulang'
  );

  // 2. Auto Dark Mode by WITA Hour (04:00-17:59 Light, 18:00-03:59 Dark)
  const lightHours = [4, 6, 7, 10, 11, 13, 15, 17];
  const darkHours = [18, 19, 21, 23, 0, 1, 3];
  check(
    '2.1 Hours 04:00-17:59 WITA (Pagi, Siang, Sore) resolve to light mode',
    lightHours.every((h) => resolveAutoThemeByWitaHour(h) === 'light')
  );
  check(
    '2.2 Hours 18:00-03:59 WITA (Malam) resolve to dark mode',
    darkHours.every((h) => resolveAutoThemeByWitaHour(h) === 'dark')
  );

  // 3. All 5 shift character scenes & reduced-motion guard
  const compSrc = fs.readFileSync(path.join(projectRoot, 'src/components/DashboardDayAtmosphere.tsx'), 'utf8');
  const cssSrc = fs.readFileSync(path.join(projectRoot, 'src/app/globals.css'), 'utf8');
  const allShifts: DashboardShiftId[] = ['pagi', 'siang', 'sore', 'pulang', 'malam'];
  const missingShiftScenes = allShifts.filter((s) => !compSrc.includes(`activeShift === '${s}'`));
  check(
    '3.1 DashboardDayCharacterScene covers all 5 shift vector scenes (pagi, siang, sore, pulang, malam)',
    missingShiftScenes.length === 0,
    `Missing: ${missingShiftScenes.join(', ')}`
  );
  check(
    '3.2 globals.css protects new shift animations (.day-char-pack, .day-anim-moon) under prefers-reduced-motion',
    cssSrc.includes('.day-char-pack') &&
      cssSrc.includes('.day-anim-moon') &&
      cssSrc.includes('@media (prefers-reduced-motion: reduce)')
  );

  // 4. Anti-FOUC & 3-mode toggle integration
  const layoutSrc = fs.readFileSync(path.join(projectRoot, 'src/app/layout.tsx'), 'utf8');
  const appScreenSrc = fs.readFileSync(path.join(projectRoot, 'src/components/AppScreen.tsx'), 'utf8');
  check(
    '4.1 layout.tsx inline anti-FOUC script supports Asia/Makassar auto dark mode',
    layoutSrc.includes('Asia/Makassar') && layoutSrc.includes('h>=18||h<4')
  );
  check(
    '4.2 AppScreen.tsx header button supports auto/light/dark cycle with Auto indicator',
    appScreenSrc.includes('themePreference') && appScreenSrc.includes('Tema Otomatis')
  );

  // 5. Free-Tier Zero-DB-Load Static Audit
  const themeCtxSrc = fs.readFileSync(path.join(projectRoot, 'src/context/ThemeContext.tsx'), 'utf8');
  const dayThemeSrc = fs.readFileSync(path.join(projectRoot, 'src/lib/dashboardDayTheme.ts'), 'utf8');
  check(
    '5.1 ThemeContext.tsx has ZERO Supabase / fetch / network calls',
    !themeCtxSrc.includes('supabase') && !themeCtxSrc.includes('fetch(') && !themeCtxSrc.includes('.from(')
  );
  check(
    '5.2 dashboardDayTheme.ts & DashboardDayAtmosphere.tsx remain 100% Free-Tier Zero-DB',
    !dayThemeSrc.includes('supabase') &&
      !dayThemeSrc.includes('fetch(') &&
      !compSrc.includes('supabase') &&
      !compSrc.includes('fetch(')
  );

  // 6. All 3 HomeViews pass timeStr & hasCheckedOut to resolveDashboardDayTheme
  for (const viewFile of [
    'src/components/HomeViewGuru.tsx',
    'src/components/HomeViewTU.tsx',
    'src/components/HomeViewAdmin.tsx',
  ]) {
    const src = fs.readFileSync(path.join(projectRoot, viewFile), 'utf8');
    check(
      `6.x ${path.basename(viewFile)} passes timeStr & hasCheckedOut to resolveDashboardDayTheme`,
      src.includes('timeStr,') && src.includes('hasCheckedOut:')
    );
  }

  console.log(`\nResult: ${passed} passed, ${failed} failed\n`);
  assert.strictEqual(failed, 0, `${failed} verification check(s) failed`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
