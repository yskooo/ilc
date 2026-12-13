import { withStorage } from '@/lib/db';
import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { requireAdministrator } from '@/lib/auth';

export const dynamic = 'force-dynamic';

const ALLOWED_SETTING_KEYS = new Set([
  'brand_name',
  'logo_url',
  'youtube_live_stream_id',
  'youtube_channel_url',
  'otamigo_booking_base_url',
  'otamigo_affiliate_id',
  'push_provider_enabled',
  'is_live',
  'live_broadcast_title',
  'live_host_lgu',
  'live_stream_video_id',
  'live_stream_url',
  'show_live_banner',
  'live_viewer_count',
  'next_festival_title',
  'next_festival_date',
  'next_festival_location',
]);

async function handleGET(_req: NextRequest) {
  try {
    const settings = db.getSettings();
    return NextResponse.json({ success: true, settings });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to fetch settings' }, { status: 500 });
  }
}

async function handlePUT(req: NextRequest) {
  try {
    const { errorResponse, user } = requireAdministrator(req);
    if (errorResponse) return errorResponse;

    const rawUpdates = await req.json();
    if (!rawUpdates || typeof rawUpdates !== 'object' || Array.isArray(rawUpdates)) {
      return NextResponse.json({ error: 'Invalid settings payload' }, { status: 400 });
    }

    const safeUpdates: Record<string, any> = {};
    for (const [k, v] of Object.entries(rawUpdates)) {
      if (ALLOWED_SETTING_KEYS.has(k)) {
        safeUpdates[k] = v;
      }
    }

    const updated = db.updateSettings(safeUpdates, user!.id);
    return NextResponse.json({ success: true, settings: updated });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to update settings' }, { status: 500 });
  }
}

export const GET = withStorage(handleGET);
export const PUT = withStorage(handlePUT);
