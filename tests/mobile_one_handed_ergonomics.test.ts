import assert from 'assert';
import fs from 'fs';
import path from 'path';

console.log('========================================================================');
console.log('📱 TEST SUITE: MOBILE ONE-HANDED ERGONOMICS & ANTI-SQUISH TYPOGRAPHY');
console.log('========================================================================\n');

const projectRoot = process.cwd();
const read = (relPath: string) => fs.readFileSync(path.join(projectRoot, relPath), 'utf8');

// 1. Global Mobile CSS & Print Isolation
const globalsCss = read('src/app/globals.css');
assert(globalsCss.includes('@media screen and (max-width: 767px)'), 'globals.css defines screen-only mobile anti-squish table media query');
assert(globalsCss.includes('.overflow-x-auto > table') && globalsCss.includes('white-space: nowrap;'), 'globals.css prevents table header vertical letter stacking');
assert(globalsCss.includes('@media screen and (max-width: 639px)') && globalsCss.includes('.mobile-sheet-panel'), 'globals.css defines mobile bottom-sheet animation & SweetAlert2 bottom-sheet rules');
assert(globalsCss.includes('@media print') && globalsCss.includes('box-shadow: none !important;'), 'globals.css preserves @media print rules intact');
console.log('  ✔ [PASS] Global mobile CSS rules & print isolation verified');

// 2. Shared Primitives 44px+ Mobile Tap Targets
const neuBtn = read('src/components/neu/NeuButton.tsx');
const clayBtn = read('src/components/ClayButton.tsx');
const neuTabs = read('src/components/neu/NeuTabs.tsx');
const clayTabs = read('src/components/ClayTabs.tsx');
assert(neuBtn.includes('min-h-[44px] sm:min-h-[36px]'), 'NeuButton size="sm" enforces 44px tap target on mobile');
assert(clayBtn.includes('min-h-[44px] sm:min-h-[36px]'), 'ClayButton size="sm" enforces 44px tap target on mobile');
assert(neuTabs.includes('min-h-[44px] sm:min-h-[38px]'), 'NeuTabs size="sm" enforces 44px tap target on mobile');
assert(clayTabs.includes('min-h-[44px] sm:min-h-[38px]'), 'ClayTabs size="sm" enforces 44px tap target on mobile');
console.log('  ✔ [PASS] Shared Neu/Clay button & tab primitives enforce 44px mobile tap targets');

// 3. One-Handed Shell, Bottom Sheet Drawer & De-Collided Overlays
const appScreen = read('src/components/AppScreen.tsx');
const neuSidebar = read('src/components/neu/NeuSidebar.tsx');
const aiAssistant = read('src/components/AIAssistant/AIAssistant.tsx');
const pwaPrompt = read('src/components/PWAInstallPrompt.tsx');
const updateToast = read('src/components/UpdateNotificationToast.tsx');
const reminderMgr = read('src/components/TeacherReminderManager.tsx');

assert(appScreen.includes('getMobileShortLabel') && appScreen.includes('mobile-sheet-panel'), 'AppScreen renders one-handed bottom sheet menu & clear mobile nav short labels');
assert(appScreen.includes('data-tour="hamburger-btn"') && appScreen.includes('<ClayCard variant="mint"') && appScreen.includes('<ClayButton variant="rose"'), 'AppScreen preserves required test contracts');
assert(neuSidebar.includes('rounded-t-3xl lg:rounded-none') && neuSidebar.includes('mobile-sheet-panel'), 'NeuSidebar adapts to mobile bottom sheet on <1024px');
assert(aiAssistant.includes('mobile-sheet-panel') && aiAssistant.includes('rounded-t-3xl'), 'AIAssistant opens as mobile bottom sheet');
assert(!pwaPrompt.includes('sm:bottom-6') && pwaPrompt.includes('lg:bottom-6'), 'PWAInstallPrompt no longer overlaps lg:hidden bottom nav on 640px-1023px');
assert(!updateToast.includes('sm:bottom-6') && updateToast.includes('lg:bottom-6'), 'UpdateNotificationToast no longer overlaps lg:hidden bottom nav on 640px-1023px');
assert(reminderMgr.includes('right-[4.5rem]') && reminderMgr.includes('min-h-[44px]'), 'TeacherReminderManager avoids colliding with AIAssistant FAB and uses 44px buttons');
console.log('  ✔ [PASS] One-handed AppShell, Bottom Sheet Drawer, and overlay de-collision verified');

// 4. Anti-Squish Tables & Hero Strips
const rekapJurnal = read('src/components/RekapJurnalView.tsx');
const rekapSiswa = read('src/components/RekapSiswaView.tsx');
const adminKelas = read('src/components/AdminKelasView.tsx');
const naikKelas = read('src/components/NaikKelasModal.tsx');
const raporKm = read('src/components/RaporKurikulumMerdeka.tsx');
const homeAdmin = read('src/components/HomeViewAdmin.tsx');
const homeGuru = read('src/components/HomeViewGuru.tsx');
const homeTu = read('src/components/HomeViewTU.tsx');

assert(rekapJurnal.includes('min-w-[820px] print:min-w-0') && rekapJurnal.includes('min-w-[68px] print:min-w-0'), 'RekapJurnalView tables protected against single-letter vertical wrapping');
assert(rekapSiswa.includes('min-w-[760px] print:min-w-0'), 'RekapSiswaView tables protected with min-w-[760px]');
assert(adminKelas.includes('min-w-[640px]'), 'AdminKelasView tables protected with min-w-[640px] & overflow-x-auto');
assert(naikKelas.includes('overflow-x-auto') && naikKelas.includes('min-w-[540px]'), 'NaikKelasModal cohort table protected with overflow-x-auto & min-w-[540px]');
assert(raporKm.includes('overflow-x-auto') && raporKm.includes('min-w-[540px] print:min-w-0'), 'RaporKurikulumMerdeka biodata table protected with overflow-x-auto while preserving print');
assert(homeAdmin.includes('grid-cols-2 sm:grid-cols-3') && homeGuru.includes('grid-cols-2 sm:grid-cols-3') && homeTu.includes('grid-cols-2 sm:grid-cols-3'), 'Dashboard hero strips use 2-col mobile grid to prevent date squishing');
console.log('  ✔ [PASS] Anti-squish tables & responsive hero strips verified');

// 5. Mobile Bottom-Sheet Modals Coverage
const modalFiles = [
  'src/components/AccountSettingsModal.tsx',
  'src/components/NaikKelasModal.tsx',
  'src/components/Tutorial/TutorialModal.tsx',
  'src/components/GradebookView.tsx',
  'src/components/DokumenView.tsx',
  'src/components/InformasiView.tsx',
  'src/components/KolaborasiOrtuView.tsx',
  'src/components/RaporView.tsx',
  'src/components/SistemBlokView.tsx',
  'src/components/RekapJurnalView.tsx',
  'src/components/UjianSiswaView.tsx',
];
for (const file of modalFiles) {
  const src = read(file);
  assert(src.includes('items-end sm:items-center') && src.includes('mobile-sheet-panel'), `${file} converts modals to mobile bottom sheets`);
}
console.log(`  ✔ [PASS] All ${modalFiles.length} modal-bearing components verified as mobile bottom sheets`);

console.log('\n========================================================================');
console.log('🎉 ALL MOBILE ONE-HANDED ERGONOMICS & ANTI-SQUISH CHECKS PASSED!');
console.log('========================================================================');
