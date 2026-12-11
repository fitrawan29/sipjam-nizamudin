import { NextRequest, NextResponse } from 'next/server';
import {
  evaluateAndApplyAutoAlpa,
  evaluateAndApplyAutoAlpaThroughYesterday,
  evaluateAndApplyAutoCheckout,
  getWitaYesterdayStr,
} from '@/lib/attendanceAlpa';

export async function GET(req: NextRequest) {
  try {
  const authHeader = req.headers.get('authorization');
  if (process.env.CRON_SECRET && authHeader !== 'Bearer ' + process.env.CRON_SECRET) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

    const { searchParams } = new URL(req.url);
    const dateParam = searchParams.get('date') || undefined;
    const monthParam = searchParams.get('month') || undefined;
    const sekolahParam = searchParams.get('sekolah_id') || undefined;
    const forceParam = searchParams.get('force') === 'true';
    const backfillParam = searchParams.get('backfill') === 'true';

    // Default daily cron evaluates only yesterday (1 day) instead of re-scanning the entire month
    const result = (monthParam || backfillParam)
      ? await evaluateAndApplyAutoAlpaThroughYesterday(sekolahParam, monthParam)
      : await evaluateAndApplyAutoAlpa(dateParam || getWitaYesterdayStr(), sekolahParam, { force: forceParam });

    const checkoutTargetDate = dateParam || getWitaYesterdayStr();
    let checkoutResult = null;
    try {
      checkoutResult = await evaluateAndApplyAutoCheckout(checkoutTargetDate, sekolahParam, { force: forceParam });
    } catch (checkoutErr) {
      console.warn('[API /api/attendance/auto-alpa] Auto-checkout evaluation warning:', checkoutErr);
    }

    return NextResponse.json({
      success: true,
      ...result,
      autoCheckout: checkoutResult
    });
  } catch (error: any) {
    console.error('[API /api/attendance/auto-alpa] GET error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Internal server error' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
  const authHeader = req.headers.get('authorization');
  if (process.env.CRON_SECRET && authHeader !== 'Bearer ' + process.env.CRON_SECRET) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

    const body = await req.json().catch(() => ({}));
    const { date, month, sekolah_id, force, backfill } = body;

    const result = (month || backfill)
      ? await evaluateAndApplyAutoAlpaThroughYesterday(sekolah_id, month)
      : await evaluateAndApplyAutoAlpa(date || getWitaYesterdayStr(), sekolah_id, { force: Boolean(force) });

    const checkoutTargetDate = date || getWitaYesterdayStr();
    let checkoutResult = null;
    try {
      checkoutResult = await evaluateAndApplyAutoCheckout(checkoutTargetDate, sekolah_id, { force: Boolean(force) });
    } catch (checkoutErr) {
      console.warn('[API /api/attendance/auto-alpa] Auto-checkout evaluation warning:', checkoutErr);
    }

    return NextResponse.json({
      success: true,
      ...result,
      autoCheckout: checkoutResult
    });
  } catch (error: any) {
    console.error('[API /api/attendance/auto-alpa] POST error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Internal server error' },
      { status: 500 }
    );
  }
}

