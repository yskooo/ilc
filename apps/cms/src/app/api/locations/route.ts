import { withStorage } from '@/lib/db';
import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getUserFromRequest, requireAdministrator, isStaffOrAdmin } from '@/lib/auth';

export const dynamic = 'force-dynamic';

async function handleGET(req: NextRequest) {
  try {
    const user = getUserFromRequest(req);
    const isStaff = user && isStaffOrAdmin(user.role);
    const { searchParams } = new URL(req.url);
    const includeInactive = isStaff && searchParams.get('all') === 'true';

    const hierarchy = db.getLocationHierarchy(!includeInactive);
    return NextResponse.json({ success: true, ...hierarchy });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to fetch locations' }, { status: 500 });
  }
}

async function handlePOST(req: NextRequest) {
  try {
    const { errorResponse, user } = requireAdministrator(req);
    if (errorResponse) return errorResponse;

    const body = await req.json();
    const { type, name, region_id, province_id } = body || {};

    if (!name || typeof name !== 'string' || name.trim().length < 2) {
      return NextResponse.json({ error: 'Location name is required (at least 2 characters)' }, { status: 400 });
    }

    if (type === 'region') {
      const region = db.createRegion(name, user!.id);
      return NextResponse.json({ success: true, region }, { status: 201 });
    }

    if (type === 'province') {
      if (!region_id) {
        return NextResponse.json({ error: 'region_id is required when creating a province' }, { status: 400 });
      }
      const province = db.createProvince(name, region_id, user!.id);
      return NextResponse.json({ success: true, province }, { status: 201 });
    }

    if (type === 'city') {
      if (!province_id) {
        return NextResponse.json({ error: 'province_id is required when creating a city' }, { status: 400 });
      }
      const city = db.createCity(name, province_id, user!.id);
      return NextResponse.json({ success: true, city }, { status: 201 });
    }

    return NextResponse.json({ error: 'type must be region, province, or city' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to create location' }, { status: 400 });
  }
}

async function handlePUT(req: NextRequest) {
  try {
    const { errorResponse, user } = requireAdministrator(req);
    if (errorResponse) return errorResponse;

    const body = await req.json();
    const { type, id, is_active } = body || {};

    if (['region','province','city'].includes(type) && id && typeof body.name === 'string') {
      const location = db.renameLocation(type, id, body.name, user!.id);
      return NextResponse.json({ success: true, location });
    }
    if (!['region', 'province', 'city'].includes(type) || !id || typeof is_active !== 'boolean') {
      return NextResponse.json({ error: 'type, id, and boolean is_active are required' }, { status: 400 });
    }

    const updated = db.toggleLocationActive(type, id, is_active, user!.id);
    return NextResponse.json({ success: true, location: updated });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to update location' }, { status: 400 });
  }
}

export const GET = withStorage(handleGET);
export const POST = withStorage(handlePOST);
export const PUT = withStorage(handlePUT);
