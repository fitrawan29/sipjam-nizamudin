import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export const revalidate = 300;

function isSafeImageUrl(url: string | null | undefined): url is string {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  return (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    (trimmed.startsWith('/') && !trimmed.startsWith('//'))
  );
}

/**
 * GET /api/login-branding
 * Read-only endpoint returning only the configured school login background URL (`login_bg_url`)
 * from `pengaturan` so the unauthenticated LoginScreen can display the admin-chosen school photo.
 */
export async function GET(req: NextRequest) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseKey) {
    return NextResponse.json(
      { bgUrl: null },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  }

  try {
    const serverClient = createClient(supabaseUrl, supabaseKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const sekolahId = req.nextUrl.searchParams.get('sekolah_id')?.trim();

    if (sekolahId && /^[0-9a-f-]{36}$/i.test(sekolahId)) {
      const { data: scoped } = await serverClient
        .from('pengaturan')
        .select('value')
        .eq('key', 'login_bg_url')
        .eq('sekolah_id', sekolahId)
        .neq('value', '')
        .limit(1);

      if (scoped && scoped[0]?.value && isSafeImageUrl(scoped[0].value)) {
        return NextResponse.json(
          { bgUrl: scoped[0].value.trim() },
          { headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600' } }
        );
      }
    }

    const { data } = await serverClient
      .from('pengaturan')
      .select('value')
      .eq('key', 'login_bg_url')
      .neq('value', '')
      .limit(1);

    const rawUrl = data && data[0]?.value ? data[0].value.trim() : null;
    const bgUrl = isSafeImageUrl(rawUrl) ? rawUrl : null;

    return NextResponse.json(
      { bgUrl },
      { headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600' } }
    );
  } catch (err) {
    console.warn('[API /api/login-branding] Fallback to default background:', err);
    return NextResponse.json(
      { bgUrl: null },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
