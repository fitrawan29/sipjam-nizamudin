import assert from 'assert';
import {
  shouldInvalidateSessionOn401,
  dynamicTenantFetch,
} from '../src/lib/supabaseClient';

async function run() {
  console.log('\n=== MENU 401 (42501) SPONTANEOUS LOGOUT PREVENTION TEST ===\n');

  // 1. Unit checks for shouldInvalidateSessionOn401
  const permDeniedRes = new Response(
    JSON.stringify({
      code: '42501',
      details: null,
      hint: 'Grant the required privileges to the current role with: GRANT SELECT ON public.jurnal_bk TO anon;',
      message: 'permission denied for table jurnal_bk',
    }),
    { status: 401, headers: { 'Content-Type': 'application/json' } }
  );
  assert.strictEqual(
    await shouldInvalidateSessionOn401(permDeniedRes, 'GET'),
    false,
    '401 with PostgreSQL 42501 permission denied must NOT invalidate session'
  );
  // Ensure original response body was NOT consumed
  const bodyAfterCheck = await permDeniedRes.json();
  assert.strictEqual(bodyAfterCheck.code, '42501', 'Original response body must remain readable after clone check');

  const rlsViolationRes = new Response(
    JSON.stringify({
      code: '42501',
      message: 'new row violates row-level security policy for table "jurnal_bk"',
    }),
    { status: 401, headers: { 'Content-Type': 'application/json' } }
  );
  assert.strictEqual(
    await shouldInvalidateSessionOn401(rlsViolationRes, 'POST'),
    false,
    '401 with RLS policy violation (42501) must NOT invalidate session'
  );

  const head401Res = new Response('', { status: 401 });
  assert.strictEqual(
    await shouldInvalidateSessionOn401(head401Res, 'HEAD'),
    false,
    'HEAD 401 with empty body must NOT invalidate session'
  );

  const realJwt401Res = new Response(
    JSON.stringify({ code: 'PGRST301', message: 'JWT expired' }),
    { status: 401, headers: { 'Content-Type': 'application/json' } }
  );
  assert.strictEqual(
    await shouldInvalidateSessionOn401(realJwt401Res, 'GET'),
    true,
    'Genuine JWT/auth 401 (PGRST301) MUST still invalidate session'
  );

  const okRes = new Response('[]', { status: 200 });
  assert.strictEqual(
    await shouldInvalidateSessionOn401(okRes, 'GET'),
    false,
    '200 OK must return false'
  );
  console.log('  ✔ PASS: shouldInvalidateSessionOn401 classifies 42501/HEAD vs genuine auth 401 accurately');

  // 2. Behavioral test of dynamicTenantFetch in simulated browser environment
  const store = new Map<string, string>();
  const dispatchedEvents: string[] = [];

  const mockWindow: any = {
    location: { origin: 'https://sipjam.example.com', protocol: 'https:' },
    localStorage: {
      getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
      setItem: (k: string, v: string) => store.set(k, v),
      removeItem: (k: string) => store.delete(k),
    },
    dispatchEvent: (ev: Event) => {
      dispatchedEvents.push(ev.type);
      return true;
    },
  };

  const origWindow = (globalThis as any).window;
  const origLocalStorage = (globalThis as any).localStorage;
  const origFetch = globalThis.fetch;

  try {
    (globalThis as any).window = mockWindow;
    (globalThis as any).localStorage = mockWindow.localStorage;

    const validSession = JSON.stringify({
      id: 'user-1',
      role: 'Admin',
      sekolah_id: 'sch-1',
      session_token: 'valid-token-xyz',
    });

    // Scenario A: Menu query hits 401 with 42501 permission denied -> session MUST be preserved
    store.set('sipjam_user', validSession);
    dispatchedEvents.length = 0;

    globalThis.fetch = (async () =>
      new Response(
        JSON.stringify({
          code: '42501',
          message: 'permission denied for table jurnal_bk',
        }),
        { status: 401, headers: { 'Content-Type': 'application/json' } }
      )) as any;

    const resA = await dynamicTenantFetch('https://placeholder.supabase.co/rest/v1/jurnal_bk?select=*');
    assert.strictEqual(resA.status, 401);
    assert.strictEqual(store.get('sipjam_user'), validSession, 'sipjam_user must remain intact on 42501');
    assert.strictEqual(
      dispatchedEvents.includes('sipjam_unauthorized'),
      false,
      'sipjam_unauthorized must NOT be dispatched on 42501'
    );
    const parsedA = await resA.json();
    assert.strictEqual(parsedA.code, '42501', 'Caller must still be able to read JSON error body');
    console.log('  ✔ PASS: dynamicTenantFetch preserves session on table/RLS 401 (42501)');

    // Scenario B: Genuine auth 401 (PGRST301) -> session MUST be cleared & sipjam_unauthorized dispatched
    store.set('sipjam_user', validSession);
    dispatchedEvents.length = 0;

    globalThis.fetch = (async () =>
      new Response(
        JSON.stringify({
          code: 'PGRST301',
          message: 'Invalid API key',
        }),
        { status: 401, headers: { 'Content-Type': 'application/json' } }
      )) as any;

    const resB = await dynamicTenantFetch('https://placeholder.supabase.co/rest/v1/presensi_guru?select=*');
    assert.strictEqual(resB.status, 401);
    assert.strictEqual(store.has('sipjam_user'), false, 'sipjam_user must be cleared on genuine auth 401');
    assert.strictEqual(
      dispatchedEvents.includes('sipjam_unauthorized'),
      true,
      'sipjam_unauthorized must be dispatched on genuine auth 401'
    );
    console.log('  ✔ PASS: dynamicTenantFetch still invalidates session on genuine auth 401');
  } finally {
    (globalThis as any).window = origWindow;
    (globalThis as any).localStorage = origLocalStorage;
    globalThis.fetch = origFetch;
  }

  console.log('\nALL MENU 401 SPONTANEOUS LOGOUT PREVENTION CHECKS PASSED!\n');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
