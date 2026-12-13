import { withStorage } from '@/lib/db';
import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getUserFromRequest, requireAdmin } from '@/lib/auth';
import { AnalyticsDateRangePreset, AnalyticsAggregationInterval } from '@ilc/shared';

export const dynamic = 'force-dynamic';

const ALLOWED_EVENTS = new Set([
  'member_registered',
  'member_active',
  'app_opened',
  'video_viewed',
  'video_engagement',
  'video_completed',
  'promotion_viewed',
  'promotion_clicked',
  'voucher_issued',
  'voucher_redeemed',
  'booking_initiated',
  'feedback_submitted',
]);

async function handleGET(req: NextRequest) {
  try {
    // Only authorized administrators can access aggregate analytics
    const { errorResponse } = requireAdmin(req);
    if (errorResponse) return errorResponse;

    const { searchParams } = new URL(req.url);
    const presetParam = (searchParams.get('preset') || '30d') as AnalyticsDateRangePreset;
    const aggregationParam = (searchParams.get('aggregation') || 'daily') as AnalyticsAggregationInterval;
    const startDate = searchParams.get('startDate') || undefined;
    const endDate = searchParams.get('endDate') || undefined;
    const selectedMonth = searchParams.get('month') || undefined;

    const validPresets: AnalyticsDateRangePreset[] = ['7d', '30d', '90d', 'all', 'custom'];
    const validAggregations: AnalyticsAggregationInterval[] = ['daily', 'weekly', 'monthly'];

    const preset = validPresets.includes(presetParam) ? presetParam : '30d';
    const aggregation = validAggregations.includes(aggregationParam) ? aggregationParam : 'daily';

    const summary = db.getAnalyticsDashboardSummary({
      preset,
      aggregation,
      startDate,
      endDate,
      selectedMonth,
    });

    return NextResponse.json({
      success: true,
      summary,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || 'Failed to compute analytics summary' },
      { status: 500 }
    );
  }
}

async function handlePOST(req: NextRequest) {
  try {
    const user = getUserFromRequest(req);
    const body = await req.json();

    if (!body.event_name || typeof body.event_name !== 'string') {
      return NextResponse.json({ error: 'event_name is required' }, { status: 400 });
    }

    if (!ALLOWED_EVENTS.has(body.event_name)) {
      return NextResponse.json({ error: `Unsupported event_name: ${body.event_name}` }, { status: 400 });
    }

    // Do not count administrative page refreshes or admin console actions as audience activity
    if (user && ['admin', 'editor', 'super_admin'].includes(user.role)) {
      return NextResponse.json({
        success: true,
        ignored: true,
        reason: 'Admin sessions are excluded from audience activity metrics',
      });
    }

    // Strict allowlist for event properties (never store emails, passwords, or private PII)
    const safeProps: Record<string, any> = {};
    const allowedKeys = [
      'video_id',
      'video_title',
      'duration',
      'progress',
      'category',
      'screen',
      'action',
      'destination',
      'promotion_id',
      'promotion_title',
      'promotion_type',
      'gift_id',
      'gift_title',
      'member_gift_id',
      'redemption_code',
      'membership_code',
      'partner',
      'affiliate_id',
      'merchant_name',
      'rating',
      'session_id',
      'source',
    ];

    if (body.event_properties && typeof body.event_properties === 'object') {
      for (const key of allowedKeys) {
        if (body.event_properties[key] !== undefined) {
          safeProps[key] = body.event_properties[key];
        }
      }
    }

    const event = db.trackAnalytics(body.event_name, safeProps, user?.id || null);
    return NextResponse.json({ success: true, event });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Analytics ingestion error' }, { status: 500 });
  }
}

export const GET = withStorage(handleGET);
export const POST = withStorage(handlePOST);
