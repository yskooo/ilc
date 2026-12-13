import { withStorage } from '@/lib/db';
import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getUserFromRequest, isStaffOrAdmin, requireAdmin } from '@/lib/auth';
import { extractYouTubeVideoId } from '@ilc/shared';

export const dynamic = 'force-dynamic';

const VALID_STATUSES = new Set(['draft', 'published', 'unpublished', 'archived']);

async function handleGET(_req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const user = getUserFromRequest(_req);
    const video = user && isStaffOrAdmin(user.role)
      ? db.getVideoById(params.id)
      : db.getVideos({ status: 'published', publicFeed: true }).find(v => v.id === params.id);
    if (!video) {
      return NextResponse.json({ error: 'Video not found' }, { status: 404 });
    }
    return NextResponse.json({ success: true, video });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Internal error' }, { status: 500 });
  }
}

async function handlePUT(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { errorResponse, user } = requireAdmin(req);
    if (errorResponse) return errorResponse;

    const raw = await req.json();
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      return NextResponse.json({ error: 'Invalid video update payload' }, { status: 400 });
    }

    const safeUpdates: Record<string, any> = {};
    if (typeof raw.title === 'string' && raw.title.trim()) safeUpdates.title = raw.title.trim();
    if (typeof raw.description === 'string' && raw.description.trim()) safeUpdates.description = raw.description.trim();
    if (typeof raw.media_path === 'string' && raw.media_path.trim()) safeUpdates.media_path = raw.media_path.trim();
    if (typeof raw.thumbnail_path === 'string' && raw.thumbnail_path.trim()) safeUpdates.thumbnail_path = raw.thumbnail_path.trim();
    if (raw.duration_seconds === null || typeof raw.duration_seconds === 'number') safeUpdates.duration_seconds = raw.duration_seconds;
    if (typeof raw.is_featured === 'boolean') safeUpdates.is_featured = raw.is_featured;
    if (Array.isArray(raw.categories)) safeUpdates.categories = raw.categories.map(String);
    if (Array.isArray(raw.tags)) safeUpdates.tags = raw.tags.map(String);
    if (raw.status !== undefined) {
      if (!VALID_STATUSES.has(raw.status)) {
        return NextResponse.json({ error: 'Invalid video status' }, { status: 400 });
      }
      safeUpdates.status = raw.status;
    }

    if (raw.youtube_url !== undefined) {
      if (raw.youtube_url === null || raw.youtube_url === '') {
        safeUpdates.youtube_url = null;
        safeUpdates.youtube_video_id = null;
      } else {
        const ytId = extractYouTubeVideoId(String(raw.youtube_url));
        if (!ytId) {
          return NextResponse.json({ error: 'Invalid YouTube URL or video ID' }, { status: 400 });
        }
        safeUpdates.youtube_url = String(raw.youtube_url).trim();
        safeUpdates.youtube_video_id = ytId;
        const previous = db.getVideoById(params.id);
        if (previous?.youtube_video_id !== ytId) {
          safeUpdates.media_path = 'https://www.youtube.com/watch?v=' + ytId;
          if (!safeUpdates.thumbnail_path) safeUpdates.thumbnail_path = 'https://i.ytimg.com/vi/' + ytId + '/hqdefault.jpg';
        }
      }
    } else if (raw.youtube_video_id !== undefined) {
      const ytId = extractYouTubeVideoId(String(raw.youtube_video_id || ''));
      safeUpdates.youtube_video_id = ytId;
    }

    if (raw.region_id !== undefined) safeUpdates.region_id = raw.region_id || null;
    if (raw.province_id !== undefined) safeUpdates.province_id = raw.province_id || null;
    if (raw.city_id !== undefined) safeUpdates.city_id = raw.city_id || null;

    if (raw.city_id) db.validateLocationChain(raw.region_id, raw.province_id, raw.city_id);
    const updated = db.updateVideo(params.id, safeUpdates, user!.id);
    return NextResponse.json({ success: true, video: updated });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to update video' }, { status: 500 });
  }
}

async function handleDELETE(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { errorResponse, user } = requireAdmin(req);
    if (errorResponse) return errorResponse;

    db.deleteVideo(params.id, user!.id);
    return NextResponse.json({ success: true, message: 'Video deleted successfully' });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to delete video' }, { status: 500 });
  }
}

export const GET = withStorage(handleGET);
export const PUT = withStorage(handlePUT);
export const DELETE = withStorage(handleDELETE);
