import { withStorage } from '@/lib/db';
import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getUserFromRequest, requireAdmin, isStaffOrAdmin } from '@/lib/auth';
import { validateVideoInput, extractYouTubeVideoId } from '@ilc/shared';

export const dynamic = 'force-dynamic';

async function handleGET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const category = searchParams.get('category') || undefined;
    const search = searchParams.get('search') || undefined;
    const statusParam = searchParams.get('status') || undefined;
    const featuredParam = searchParams.get('featured');
    const regionId = searchParams.get('region_id') || undefined;
    const provinceId = searchParams.get('province_id') || undefined;
    const cityId = searchParams.get('city_id') || undefined;

    const currentUser = getUserFromRequest(req);
    const isStaff = currentUser && isStaffOrAdmin(currentUser.role);

    // If not staff/admin, restrict strictly to published videos
    let status: any = 'published';
    if (isStaff && statusParam) {
      status = statusParam;
    }

    const isFeatured = featuredParam !== null ? featuredParam === 'true' : undefined;

    const videos = db.getVideos({
      status,
      publicFeed: !isStaff,
      category,
      search,
      isFeatured,
      regionId,
      provinceId,
      cityId,
    });

    const categories = db.getCategories(!isStaff);

    return NextResponse.json({
      success: true,
      videos,
      categories,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to fetch videos' }, { status: 500 });
  }
}

async function handlePOST(req: NextRequest) {
  try {
    const { errorResponse, user } = requireAdmin(req);
    if (errorResponse) return errorResponse;

    const body = await req.json();
    const validation = validateVideoInput(body);

    if (!validation.valid) {
      return NextResponse.json({ error: 'Validation failed', details: validation.errors }, { status: 400 });
    }

    const ytId =
      extractYouTubeVideoId(body.youtube_video_id) ||
      extractYouTubeVideoId(body.youtube_url) ||
      extractYouTubeVideoId(body.media_path);

    if (body.region_id && body.province_id && body.city_id) {
      db.validateLocationChain(body.region_id, body.province_id, body.city_id);
    }

    const slug =
      body.slug ||
      body.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '') +
      '-' +
      Math.floor(Math.random() * 1000);

    const mediaPath =
      body.media_path ||
      (ytId ? `https://www.youtube.com/watch?v=${ytId}` : '');

    const thumbnailPath =
      body.thumbnail_path ||
      (ytId
        ? `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`
        : 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?q=80&w=1200&auto=format&fit=crop');

    const video = db.createVideo(
      {
        title: body.title.trim(),
        slug,
        description: body.description.trim(),
        media_path: mediaPath,
        thumbnail_path: thumbnailPath,
        youtube_url: body.youtube_url ? String(body.youtube_url).trim() : ytId ? `https://www.youtube.com/watch?v=${ytId}` : null,
        youtube_video_id: ytId || null,
        duration_seconds: body.duration_seconds || null,
        status: body.status || 'draft',
        is_featured: !!body.is_featured,
        published_at: null,
        created_by: user!.id,
        categories: Array.isArray(body.categories) && body.categories.length > 0 ? body.categories : ['Travel'],
        tags: Array.isArray(body.tags) ? body.tags : ['Negros Occidental', 'Philippines'],
        region_id: body.region_id || null,
        province_id: body.province_id || null,
        city_id: body.city_id || null,
      },
      user!.id
    );

    return NextResponse.json({ success: true, video }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to create video' }, { status: 500 });
  }
}

export const GET = withStorage(handleGET);
export const POST = withStorage(handlePOST);
