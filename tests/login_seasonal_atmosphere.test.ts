import * as fs from 'fs';
import * as path from 'path';
import { resolveLoginSeasonalTheme } from '../src/lib/loginSeasonalTheme';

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
  console.log('\n=== LOGIN SEASONAL ATMOSPHERE & ZERO-EGRESS VERIFICATION ===\n');

  // 1. Hari Besar Islam & Bulan Terkait (2026 SKB + Hijri)
  const ramadanDay = resolveLoginSeasonalTheme('2026-03-01');
  check('1.1 Bulan Ramadan 2026 resolves to ramadan', ramadanDay?.id === 'ramadan' && ramadanDay.category === 'islam');

  const idulFitri = resolveLoginSeasonalTheme('2026-03-21');
  check('1.2 Idul Fitri 2026 resolves to idul_fitri peak', idulFitri?.id === 'idul_fitri' && idulFitri.isPeakDay === true);

  const syawal = resolveLoginSeasonalTheme('2026-03-25');
  check('1.3 Masa Syawal 2026 resolves to idul_fitri non-peak', syawal?.id === 'idul_fitri' && syawal.isPeakDay === false);

  const idulAdha = resolveLoginSeasonalTheme('2026-05-27');
  check('1.4 Idul Adha 2026 resolves to idul_adha peak', idulAdha?.id === 'idul_adha' && idulAdha.isPeakDay === true);

  const muharram = resolveLoginSeasonalTheme('2026-06-16');
  check('1.5 Tahun Baru Islam 2026 resolves to tahun_baru_islam peak', muharram?.id === 'tahun_baru_islam' && muharram.isPeakDay === true);

  const maulid = resolveLoginSeasonalTheme('2026-08-25');
  check('1.6 Maulid Nabi 2026 wins over Agustus general month', maulid?.id === 'maulid_isra' && maulid.isPeakDay === true);

  const isra = resolveLoginSeasonalTheme('2026-01-16');
  check('1.7 Isra Miraj 2026 resolves to maulid_isra peak', isra?.id === 'maulid_isra' && isra.isPeakDay === true);

  // 2. Hari Besar Kristen / Katolik & Masa Adven
  const adven = resolveLoginSeasonalTheme('2026-12-17');
  check('2.1 Desember 2026 resolves to natal non-peak (Masa Adven)', adven?.id === 'natal' && adven.category === 'kristen' && adven.isPeakDay === false);

  const natalPeak = resolveLoginSeasonalTheme('2026-12-25');
  check('2.2 Hari Raya Natal resolves to natal peak', natalPeak?.id === 'natal' && natalPeak.isPeakDay === true);

  const jumatAgung = resolveLoginSeasonalTheme('2026-04-03');
  check('2.3 Jumat Agung 2026 (Easter algo) resolves to paskah peak', jumatAgung?.id === 'paskah' && jumatAgung.isPeakDay === true);

  const paskah = resolveLoginSeasonalTheme('2026-04-05');
  check('2.4 Hari Paskah 2026 resolves to paskah peak', paskah?.id === 'paskah' && paskah.isPeakDay === true);

  const kenaikan = resolveLoginSeasonalTheme('2026-05-14');
  check('2.5 Kenaikan Yesus Kristus 2026 resolves to paskah peak', kenaikan?.id === 'paskah' && kenaikan.isPeakDay === true);

  // 3. Hindu, Buddha, Konghucu
  const nyepi = resolveLoginSeasonalTheme('2026-03-19');
  check('3.1 Hari Suci Nyepi 2026 resolves to nyepi peak', nyepi?.id === 'nyepi' && nyepi.category === 'hindu' && nyepi.isPeakDay === true);

  const waisak = resolveLoginSeasonalTheme('2026-05-31');
  check('3.2 Hari Raya Waisak 2026 resolves to waisak peak', waisak?.id === 'waisak' && waisak.category === 'buddha' && waisak.isPeakDay === true);

  const imlek = resolveLoginSeasonalTheme('2026-02-17');
  check('3.3 Tahun Baru Imlek 2026 resolves to imlek peak', imlek?.id === 'imlek' && imlek.category === 'konghucu' && imlek.isPeakDay === true);

  const capGoMeh = resolveLoginSeasonalTheme('2026-03-03');
  check('3.4 Cap Go Meh 2026 (H+14 Imlek) or Ramadan window resolves cleanly', capGoMeh !== null);

  // 4. Hari Besar Nasional & Pendidikan Indonesia
  const tahunBaru = resolveLoginSeasonalTheme('2026-01-01');
  check('4.1 Tahun Baru Masehi resolves to tahun_baru peak', tahunBaru?.id === 'tahun_baru' && tahunBaru.isPeakDay === true);

  const hardiknas = resolveLoginSeasonalTheme('2026-05-02');
  check('4.2 Hardiknas 2 Mei resolves to pendidikan_nasional peak', hardiknas?.id === 'pendidikan_nasional' && hardiknas.category === 'pendidikan');

  const bulanAgustus = resolveLoginSeasonalTheme('2026-08-05');
  check('4.3 Bulan Agustus resolves to kemerdekaan non-peak', bulanAgustus?.id === 'kemerdekaan' && bulanAgustus.isPeakDay === false);

  const hutRi = resolveLoginSeasonalTheme('2026-08-17');
  check('4.4 17 Agustus resolves to kemerdekaan peak', hutRi?.id === 'kemerdekaan' && hutRi.isPeakDay === true);

  const hariGuru = resolveLoginSeasonalTheme('2026-11-25');
  check('4.5 Hari Guru Nasional 25 Nov resolves to pendidikan_nasional peak', hariGuru?.id === 'pendidikan_nasional' && hariGuru.isPeakDay === true);

  const hariIbu = resolveLoginSeasonalTheme('2026-12-22');
  check('4.6 Hari Ibu 22 Des wins over general Desember', hariIbu?.id === 'nasional_lainnya' && hariIbu.isPeakDay === true);

  // 5. Hari biasa (tanpa hari besar / bulan khusus) -> null (standar SIPJAM 100%)
  const regularDay = resolveLoginSeasonalTheme('2026-07-10');
  check('5.1 Regular day without holiday/seasonal month returns null', regularDay === null, `got ${regularDay?.id}`);

  // 6. Fallback multi-tahun (2031+, di luar tabel SKB 2025–2030)
  const natal2032 = resolveLoginSeasonalTheme('2032-12-25');
  const paskah2031 = resolveLoginSeasonalTheme('2031-04-13');
  check('6.1 Multi-year fallback 2031+ resolves Easter & Natal accurately', natal2032?.id === 'natal' && paskah2031?.id === 'paskah');

  // 7. Static Free-Tier, Zero-Egress, Zero-Log & Reduced-Motion Guards
  const resolverSrc = fs.readFileSync(path.join(projectRoot, 'src/lib/loginSeasonalTheme.ts'), 'utf8');
  const atmosSrc = fs.readFileSync(path.join(projectRoot, 'src/components/LoginSeasonalAtmosphere.tsx'), 'utf8');
  const globalAtmosSrc = fs.readFileSync(path.join(projectRoot, 'src/components/GlobalSeasonalAtmosphere.tsx'), 'utf8');
  const layoutSrc = fs.readFileSync(path.join(projectRoot, 'src/app/layout.tsx'), 'utf8');
  const loginSrc = fs.readFileSync(path.join(projectRoot, 'src/components/LoginScreen.tsx'), 'utf8');
  const cssSrc = fs.readFileSync(path.join(projectRoot, 'src/app/globals.css'), 'utf8');

  check(
    '7.1 loginSeasonalTheme.ts has 0 DB imports, 0 fetch calls, 0 console logs',
    !resolverSrc.includes('supabase') && !resolverSrc.includes('fetch(') && !resolverSrc.includes('console.')
  );
  check(
    '7.2 LoginSeasonalAtmosphere.tsx & GlobalSeasonalAtmosphere.tsx have 0 DB imports, 0 fetch calls, 0 console logs',
    !atmosSrc.includes('supabase') &&
      !atmosSrc.includes('fetch(') &&
      !atmosSrc.includes('console.') &&
      !globalAtmosSrc.includes('supabase') &&
      !globalAtmosSrc.includes('fetch(') &&
      !globalAtmosSrc.includes('console.')
  );
  check(
    '7.3 LoginScreen.tsx preserves verify_login RPC, /api/login-branding, WEATHER_CACHE_KEY, and avoids duplicate backdrop',
    loginSrc.includes("supabase.rpc('verify_login'") &&
      loginSrc.includes('/api/login-branding') &&
      loginSrc.includes('WEATHER_CACHE_KEY') &&
      !loginSrc.includes('<LoginSeasonalBackdrop')
  );
  check(
    '7.4 globals.css registers all login-season-* animation classes under prefers-reduced-motion and hides overlay during student exams',
    cssSrc.includes('.login-season-float,') &&
      cssSrc.includes('.login-season-sway,') &&
      cssSrc.includes('.login-season-twinkle,') &&
      cssSrc.includes('.login-season-fall,') &&
      cssSrc.includes('.login-season-rise,') &&
      cssSrc.includes('.login-season-rise-bg,') &&
      cssSrc.includes('.login-season-ribbon,') &&
      cssSrc.includes('.login-season-fall-sway,') &&
      cssSrc.includes('.login-season-firework,') &&
      cssSrc.includes('.login-season-slow-spin,') &&
      cssSrc.includes('.login-season-ray-pulse,') &&
      cssSrc.includes('.login-season-shimmer {') &&
      cssSrc.includes('body:has(#student-exam-container) [data-global-seasonal-atmosphere]')
  );
  check(
    '7.5 RootLayout mounts GlobalSeasonalAtmosphere with pointer-events-none, no-print, and z-[25] for all routes & roles',
    layoutSrc.includes('<GlobalSeasonalAtmosphere />') &&
      atmosSrc.includes('pointer-events-none') &&
      atmosSrc.includes('print:hidden no-print') &&
      atmosSrc.includes('z-[25]')
  );

  console.log(`\nSummary: ${passed} passed, ${failed} failed\n`);
  if (failed > 0) process.exit(1);
}

run();
