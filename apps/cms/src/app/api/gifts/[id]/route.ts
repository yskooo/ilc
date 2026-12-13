import { withStorage } from '@/lib/db';
import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { validateWelcomeGiftInput, WelcomeGift } from '@ilc/shared';
import { requireAdmin } from '@/lib/auth';

export const dynamic = 'force-dynamic';

async function handlePUT(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { errorResponse, user } = requireAdmin(req);
    if (errorResponse) return errorResponse;

    const current = db.getWelcomeGifts().find(g => g.id === params.id);
    if (!current) return NextResponse.json({error:'Gift not found.'},{status:404});
    const body = await req.json();
    const updates: Partial<WelcomeGift> = {};
    for (const field of ['title','description','redemption_instructions'] as const) {
      if (typeof body[field] === 'string') updates[field] = body[field].trim();
    }
    for (const field of ['new_member_only','is_active'] as const) {
      if (typeof body[field] === 'boolean') updates[field] = body[field];
    }
    if (body.validity_days !== undefined) updates.validity_days = body.validity_days;
    const validation = validateWelcomeGiftInput({...current,...updates});
    if (!validation.valid) return NextResponse.json({error:Object.values(validation.errors)[0]},{status:400});
    const updated = db.updateWelcomeGift(params.id, updates, user!.id);

    return NextResponse.json({ success: true, gift: updated });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to update gift' }, { status: 500 });
  }
}

export const PUT = withStorage(handlePUT);
