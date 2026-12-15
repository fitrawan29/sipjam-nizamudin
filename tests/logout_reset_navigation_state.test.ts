import assert from 'assert';
import * as fs from 'fs';
import * as path from 'path';
import {
  clearNavigationQueryParams,
  clearAllClientSessionState,
} from '../src/lib/supabaseClient';

console.log('=== Verifikasi Reset Navigasi & Sesi Saat Logout / Ganti User ===');

// 1. Setup minimal browser mock for window, history, localStorage, sessionStorage
const localStore = new Map<string, string>();
const sessionStore = new Map<string, string>();
let currentHref = 'https://sipjam.example.com/?view=view-admin-rekap&tab=harian';
let replaceStateCalls: string[] = [];

const mockLocalStorage = {
  getItem: (k: string) => (localStore.has(k) ? localStore.get(k)! : null),
  setItem: (k: string, v: string) => { localStore.set(k, String(v)); },
  removeItem: (k: string) => { localStore.delete(k); },
  clear: () => { localStore.clear(); },
  key: (i: number) => Array.from(localStore.keys())[i] ?? null,
  get length() { return localStore.size; },
};

const mockSessionStorage = {
  getItem: (k: string) => (sessionStore.has(k) ? sessionStore.get(k)! : null),
  setItem: (k: string, v: string) => { sessionStore.set(k, String(v)); },
  removeItem: (k: string) => { sessionStore.delete(k); },
  clear: () => { sessionStore.clear(); },
  key: (i: number) => Array.from(sessionStore.keys())[i] ?? null,
  get length() { return sessionStore.size; },
};

const origWindow = (globalThis as any).window;
const origLocalStorage = (globalThis as any).localStorage;
const origSessionStorage = (globalThis as any).sessionStorage;

(globalThis as any).localStorage = mockLocalStorage;
(globalThis as any).sessionStorage = mockSessionStorage;
(globalThis as any).window = {
  location: {
    get href() { return currentHref; },
  },
  history: {
    replaceState: (_state: any, _title: string, url: string) => {
      replaceStateCalls.push(url);
      currentHref = new URL(url, 'https://sipjam.example.com').toString();
    },
  },
  localStorage: mockLocalStorage,
  sessionStorage: mockSessionStorage,
  dispatchEvent: () => true,
  addEventListener: () => {},
  removeEventListener: () => {},
};

try {
  // Test 1: clearNavigationQueryParams removes ?view & ?tab and preserves pathname + other params + hash
  currentHref = 'https://sipjam.example.com/?view=view-admin-rekap&tab=bulanan&utm=school#top';
  replaceStateCalls = [];
  clearNavigationQueryParams();
  assert.strictEqual(replaceStateCalls.length, 1, 'Harus memanggil history.replaceState tepat sekali');
  assert.strictEqual(replaceStateCalls[0], '/?utm=school#top', 'Harus menghapus view & tab tapi mempertahankan query lain dan hash');
  assert.strictEqual(currentHref, 'https://sipjam.example.com/?utm=school#top');
  console.log('  ✔ [T1] clearNavigationQueryParams menghapus view/tab tanpa reload & menjaga query lain');

  // Test 2: clearNavigationQueryParams is a no-op when no view/tab param exists
  replaceStateCalls = [];
  clearNavigationQueryParams();
  assert.strictEqual(replaceStateCalls.length, 0, 'Tidak boleh memanggil replaceState jika view/tab sudah tidak ada');
  console.log('  ✔ [T2] clearNavigationQueryParams menjadi no-op jika URL sudah bersih');

  // Test 3: clearAllClientSessionState clears session keys, kbm intent, URL nav params, AND preserves schoolDataCache
  currentHref = 'https://sipjam.example.com/?view=view-rekap&tab=guru';
  replaceStateCalls = [];
  localStore.set('sipjam_user', JSON.stringify({ id: 'u1', role: 'admin', sekolah_id: 's1' }));
  localStore.set('sipjam_active_target_school', JSON.stringify({ id: 's1', nama: 'SMA 1' }));
  localStore.set('sipjam_kbm_session_intent', JSON.stringify({ kelas: 'X-1' }));
  sessionStore.set('sipjam_sdc_v1_pengaturan:s1', JSON.stringify({ data: [], expiresAt: Date.now() + 60000 }));

  clearAllClientSessionState();

  assert.strictEqual(localStore.has('sipjam_user'), false, 'sipjam_user harus dihapus');
  assert.strictEqual(localStore.has('sipjam_active_target_school'), false, 'sipjam_active_target_school harus dihapus');
  assert.strictEqual(localStore.has('sipjam_kbm_session_intent'), false, 'sipjam_kbm_session_intent harus dihapus');
  assert.strictEqual(replaceStateCalls.length, 1, 'URL ?view=view-rekap&tab=guru harus dibersihkan saat logout');
  assert.strictEqual(replaceStateCalls[0], '/', 'URL setelah logout harus bersih ke /');
  assert.strictEqual(
    sessionStore.has('sipjam_sdc_v1_pengaturan:s1'),
    true,
    'Cache metadata sekolah (schoolDataCache) harus tetap dipertahankan demi efisiensi Supabase Free Tier'
  );
  console.log('  ✔ [T3] clearAllClientSessionState membersihkan sesi + URL + intent tanpa menghapus schoolDataCache');

  // Test 4: Static source verification on src/app/page.tsx
  const pageSrc = fs.readFileSync(path.join(process.cwd(), 'src/app/page.tsx'), 'utf-8');
  assert.ok(
    pageSrc.includes('clearNavigationQueryParams()') &&
      /const handleLoginSuccess[\s\S]*?clearNavigationQueryParams\(\)[\s\S]*?setUser\(userData\)/.test(pageSrc),
    'handleLoginSuccess di page.tsx harus memanggil clearNavigationQueryParams() sebelum setUser(userData)'
  );
  assert.ok(
    pageSrc.includes('<AppScreen key={user.id}'),
    'AppScreen di page.tsx harus memiliki key={user.id} agar pergantian user mereset seluruh state React'
  );
  assert.ok(
    /if \(prevUser && prevUser\.id !== parsed\.id\)\s*\{\s*clearNavigationQueryParams\(\);/.test(pageSrc),
    'Multi-tab storage sync harus mereset URL navigasi jika user berganti'
  );
  console.log('  ✔ [T4] page.tsx memverifikasi reset URL saat login/ganti user dan key={user.id} pada AppScreen');

  console.log('ALL PASSED (4/4)');
} finally {
  (globalThis as any).window = origWindow;
  (globalThis as any).localStorage = origLocalStorage;
  (globalThis as any).sessionStorage = origSessionStorage;
}
