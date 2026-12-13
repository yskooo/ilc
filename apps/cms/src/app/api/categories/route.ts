import { withStorage } from '@/lib/db';
import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getUserFromRequest, requireAdmin, isStaffOrAdmin } from '@/lib/auth';
import { validateCategoryInput } from '@ilc/shared';

export const dynamic = 'force-dynamic';

async function handleGET(req: NextRequest) {
  try {
    const user = getUserFromRequest(req);
    const isStaff = user && isStaffOrAdmin(user.role);
    const { searchParams } = new URL(req.url);
    const includeHidden = isStaff && searchParams.get('all') === 'true';

    const categories = db.getCategories(!includeHidden);
    return NextResponse.json({ success: true, categories });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to fetch categories' }, { status: 500 });
  }
}

async function handlePOST(req: NextRequest) {
  try {
    const { errorResponse, user } = requireAdmin(req);
    if (errorResponse) return errorResponse;

    const body = await req.json();
    const validation = validateCategoryInput(body);
    if (!validation.valid) {
      return NextResponse.json({ error: 'Validation failed', details: validation.errors }, { status: 400 });
    }

    const category = db.createCategory(
      {
        name: body.name.trim(),
        app_label: typeof body.app_label === 'string' ? body.app_label.trim().slice(0,24) : undefined,
        description: body.description,
        is_visible: body.is_visible,
        sort_order: body.sort_order,
      },
      user!.id
    );

    return NextResponse.json({ success: true, category }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to create category' }, { status: 400 });
  }
}

async function handlePUT(req: NextRequest) {
  try {
    const { errorResponse, user } = requireAdmin(req);
    if (errorResponse) return errorResponse;

    const body = await req.json();
    if (!body.id) {
      return NextResponse.json({ error: 'Category id is required' }, { status: 400 });
    }

    const updates: Record<string, any> = {};
    if (body.name !== undefined && (typeof body.name !== 'string' || !body.name.trim())) {
      return NextResponse.json({error:'Enter a category name.'},{status:400});
    }
    if (typeof body.app_label === 'string') updates.app_label = body.app_label.trim().slice(0,24);
    if (typeof body.name === 'string' && body.name.trim()) updates.name = body.name.trim();
    if (typeof body.description === 'string') updates.description = body.description.trim();
    if (typeof body.is_visible === 'boolean') updates.is_visible = body.is_visible;
    if (typeof body.sort_order === 'number' && Number.isInteger(body.sort_order) && body.sort_order >= 0) {
      updates.sort_order = body.sort_order;
    }

    const category = db.updateCategory(body.id, updates, user!.id);
    return NextResponse.json({ success: true, category });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to update category' }, { status: 400 });
  }
}

export const GET = withStorage(handleGET);
export const POST = withStorage(handlePOST);
export const PUT = withStorage(handlePUT);
