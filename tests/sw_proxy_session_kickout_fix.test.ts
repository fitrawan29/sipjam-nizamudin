import assert from 'assert';
import * as fs from 'fs';
import * as path from 'path';
import * as vm from 'vm';

async function run() {
  console.log('\n=== SW /sb/* PROXY BYPASS & SESSION KICK-OUT REGRESSION TEST ===\n');

  const root = process.cwd();
  const swSource = fs.readFileSync(path.join(root, 'public/sw.js'), 'utf8');

  // 1. Execute public/sw.js in a sandboxed VM and capture event listeners
  const listeners: Record<string, (event: any) => void> = {};
  const deletedCaches: string[] = [];
  const openedCaches = new Map<string, Map<string, any>>();

  const mockCaches = {
    keys: async () => ['sipjam-cache-v2', 'sipjam-cache-v3', 'sipjam-cache-v4'],
    delete: async (name: string) => {
      deletedCaches.push(name);
      return true;
    },
    open: async (name: string) => {
      if (!openedCaches.has(name)) openedCaches.set(name, new Map());
      const store = openedCaches.get(name)!;
      return {
        addAll: async () => {},
        put: async (req: any, res: any) => store.set(typeof req === 'string' ? req : req.url, res),
      };
    },
    match: async () => undefined,
  };

  const sandbox: any = {
    self: {
      location: { origin: 'https://sipjam.example.com' },
      skipWaiting: () => {},
      clients: { claim: () => Promise.resolve() },
      addEventListener: (type: string, cb: (e: any) => void) => {
        listeners[type] = cb;
      },
    },
    caches: mockCaches,
    URL,
    Response,
    fetch: async () => new Response(JSON.stringify({ ok: true }), { status: 200 }),
    console,
  };

  vm.runInNewContext(swSource, sandbox);

  assert(typeof listeners.fetch === 'function', 'sw.js must register a fetch listener');
  assert(typeof listeners.activate === 'function', 'sw.js must register an activate listener');

  // 2. Verify activate deletes legacy sipjam-cache-v3 (which poisoned /sb/* responses)
  const waitPromises: Promise<any>[] = [];
  listeners.activate({
    waitUntil: (p: Promise<any>) => waitPromises.push(p),
  });
  await Promise.all(waitPromises);
  assert(deletedCaches.includes('sipjam-cache-v3'), 'activate must delete legacy sipjam-cache-v3');
  assert(!deletedCaches.includes('sipjam-cache-v4'), 'activate must keep active sipjam-cache-v4');
  console.log('  ✔ PASS: SW activate purges legacy sipjam-cache-v3 while keeping sipjam-cache-v4');

  // 3. Verify fetch handler NEVER intercepts /sb/*, /sb, /api/*, or cross-origin requests
  const bypassedUrls = [
    'https://sipjam.example.com/sb/rest/v1/users?select=id,session_token&id=eq.123',
    'https://sipjam.example.com/sb/rest/v1/presensi_guru?select=*',
    'https://sipjam.example.com/sb/storage/v1/object/public/avatar.png',
    'https://sipjam.example.com/sb',
    'https://sipjam.example.com/api/login-branding',
    'https://xyz.supabase.co/rest/v1/users?select=id,session_token',
  ];

  for (const url of bypassedUrls) {
    let intercepted = false;
    listeners.fetch({
      request: { method: 'GET', url, mode: 'cors' },
      respondWith: () => {
        intercepted = true;
      },
    });
    assert.strictEqual(intercepted, false, `SW must NOT intercept ${url}`);
  }
  console.log('  ✔ PASS: SW fetch listener completely bypasses /sb/*, /api/*, and cross-origin URLs');

  // 4. Verify static chunks still use SW caching
  let staticIntercepted = false;
  listeners.fetch({
    request: { method: 'GET', url: 'https://sipjam.example.com/_next/static/chunks/app.js', mode: 'no-cors' },
    respondWith: (p: Promise<any>) => {
      staticIntercepted = true;
      p.catch(() => {});
    },
  });
  assert.strictEqual(staticIntercepted, true, 'SW should still handle /_next/static/ assets');
  console.log('  ✔ PASS: SW still handles immutable /_next/static/ assets');

  // 5. Verify client entrypoints purge legacy sipjam-cache-v3 before validating session against DB
  const pageSrc = fs.readFileSync(path.join(root, 'src/app/page.tsx'), 'utf8');
  const superadminSrc = fs.readFileSync(path.join(root, 'src/app/superadmin/page.tsx'), 'utf8');
  const sessionSyncSrc = fs.readFileSync(path.join(root, 'src/hooks/useSessionSync.ts'), 'utf8');
  const toastSrc = fs.readFileSync(path.join(root, 'src/components/UpdateNotificationToast.tsx'), 'utf8');

  assert(
    pageSrc.includes("caches.delete('sipjam-cache-v3')"),
    'src/app/page.tsx must purge legacy sipjam-cache-v3 before session validation'
  );
  assert(
    superadminSrc.includes("caches.delete('sipjam-cache-v3')"),
    'src/app/superadmin/page.tsx must purge legacy sipjam-cache-v3 before session validation'
  );
  assert(
    sessionSyncSrc.includes("caches.delete('sipjam-cache-v3')"),
    'src/hooks/useSessionSync.ts must purge legacy sipjam-cache-v3 before session validation'
  );
  assert(
    sessionSyncSrc.includes('latestStoredToken') &&
      sessionSyncSrc.includes('dbUser.session_token !== activeUser.session_token && dbUser.session_token !== latestStoredToken'),
    'src/hooks/useSessionSync.ts must guard against stale closure token mismatch'
  );
  assert(
    toastSrc.includes('reg.update().catch(() => {});'),
    'UpdateNotificationToast.tsx must proactively trigger reg.update() on mount'
  );
  console.log('  ✔ PASS: Client entrypoints purge legacy v3 cache, guard stale closure tokens, and trigger SW update on mount');

  console.log('\nALL SW /sb/* SESSION KICK-OUT REGRESSION CHECKS PASSED!\n');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
