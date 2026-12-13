import { withStorage } from '@/lib/db';
import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { isAdministrator, requireMerchantOrAdmin } from '@/lib/auth';

async function handlePATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const auth = requireMerchantOrAdmin(req);
  if (auth.errorResponse) return auth.errorResponse;
  const user = auth.user!;

  try {
    const existing = db.getMerchantOffers(true).find((o) => o.id === params.id);
    if (!existing) {
      return NextResponse.json({ error: 'Merchant offer not found.' }, { status: 404 });
    }

    if (user.role === 'merchant' && existing.merchant_user_id !== user.id && !isAdministrator(user.role)) {
      return NextResponse.json({ error: 'Forbidden: You can only modify your own offers.' }, { status: 403 });
    }

    const body = await req.json();
    const updates: Record<string, any> = {};
    if (typeof body.is_active === 'boolean') updates.is_active = body.is_active;
    if (typeof body.title === 'string' && body.title.trim().length >= 3) updates.title = body.title.trim();
    if (typeof body.discount_label === 'string' && body.discount_label.trim()) {
      updates.discount_label = body.discount_label.trim();
    }
    if (typeof body.points_awarded === 'number' && body.points_awarded >= 0) {
      updates.points_awarded = Math.round(body.points_awarded);
    }

    const updated = db.updateMerchantOffer(params.id, updates, user.id);
    return NextResponse.json({ success: true, offer: updated });
  } catch (err) {
    console.error('PATCH /api/merchant/offers/[id] error:', err);
    return NextResponse.json({ error: 'Invalid request payload' }, { status: 400 });
  }
}

export const PATCH = withStorage(handlePATCH);
