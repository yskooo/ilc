import { withStorage } from '@/lib/db';
import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { requireAdministrator, hashPassword } from '@/lib/auth';
import { validateAuthInput } from '@ilc/shared';

export const dynamic = 'force-dynamic';

async function handleGET(req: NextRequest) {
  try {
    const { errorResponse } = requireAdministrator(req);
    if (errorResponse) return errorResponse;

    const users = db.getStaffUsers();
    return NextResponse.json({ success: true, users });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to fetch staff users' }, { status: 500 });
  }
}

async function handlePOST(req: NextRequest) {
  try {
    const { errorResponse, user } = requireAdministrator(req);
    if (errorResponse) return errorResponse;

    const body = await req.json();
    const validation = validateAuthInput({
      email: body.email,
      password: body.password,
      display_name: body.display_name,
    });
    if (!validation.valid) {
      return NextResponse.json({ error: 'Validation failed', details: validation.errors }, { status: 400 });
    }

    const role = body.role === 'admin' ? 'admin' : 'staff';
    const passwordHash = hashPassword(body.password);
    const created = db.createStaffUser(
      body.email,
      passwordHash,
      body.display_name || body.email.split('@')[0],
      role,
      user!.id
    );

    return NextResponse.json({ success: true, user: created }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to create staff user' }, { status: 400 });
  }
}

async function handlePUT(req: NextRequest) {
  try {
    const { errorResponse, user } = requireAdministrator(req);
    if (errorResponse) return errorResponse;

    const body = await req.json();
    if (!body.id) {
      return NextResponse.json({ error: 'User id is required' }, { status: 400 });
    }

    if (body.id === user!.id && body.account_status && body.account_status !== 'active') {
      return NextResponse.json({ error: 'Administrators cannot suspend their own account' }, { status: 400 });
    }

    const updates: Record<string, any> = {};
    if (body.role && ['staff', 'admin', 'super_admin', 'editor'].includes(body.role)) {
      updates.role = body.role;
    }
    if (body.account_status && ['active', 'suspended'].includes(body.account_status)) {
      updates.account_status = body.account_status;
    }

    const updated = db.updateStaffUser(body.id, updates, user!.id);
    return NextResponse.json({ success: true, user: updated });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to update staff user' }, { status: 400 });
  }
}

export const GET = withStorage(handleGET);
export const POST = withStorage(handlePOST);
export const PUT = withStorage(handlePUT);
