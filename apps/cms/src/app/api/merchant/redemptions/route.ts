import { withStorage } from '@/lib/db';
import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { isStaffOrAdmin, requireMerchantOrAdmin } from '@/lib/auth';

async function handleGET(req: NextRequest) {
  const auth = requireMerchantOrAdmin(req);
  if (auth.errorResponse) return auth.errorResponse;
  const user = auth.user!;

  const merchantFilter = isStaffOrAdmin(user.role) ? undefined : user.id;
  const data = db.getMerchantRedemptions(merchantFilter);
  return NextResponse.json({ success: true, ...data });
}

async function handlePOST(req: NextRequest) {
  const auth = requireMerchantOrAdmin(req);
  if (auth.errorResponse) return auth.errorResponse;
  const user = auth.user!;

  try {
    const body = await req.json();
    const code = String(body.public_membership_code || '').trim();
    const offerId = String(body.offer_id || '').trim();
    const receiptAmount =
      body.receipt_amount !== undefined && body.receipt_amount !== null && body.receipt_amount !== ''
        ? Number(body.receipt_amount)
        : null;
    const notes = body.notes ? String(body.notes).trim() : null;

    if (!code) {
      return NextResponse.json({ error: 'Customer QR membership code is required.' }, { status: 400 });
    }
    if (!offerId) {
      return NextResponse.json({ error: 'Please select a discount, voucher, or reward offer.' }, { status: 400 });
    }

    // A merchant may record redemptions only for their own published offers.
    // ILC staff retain monitoring and support access across all partners.
    const offer = db.getMerchantOffers(true).find((item) => item.id === offerId);
    if (!offer) {
      return NextResponse.json({ error: 'Selected merchant offer not found.' }, { status: 404 });
    }
    if (!isStaffOrAdmin(user.role) && offer.merchant_user_id !== user.id) {
      return NextResponse.json({ error: 'Forbidden: You can only redeem your own offers.' }, { status: 403 });
    }

    const result = db.recordMerchantRedemption({
      public_membership_code: code,
      offer_id: offerId,
      redeemed_by_user_id: user.id,
      receipt_amount: receiptAmount !== null && Number.isFinite(receiptAmount) ? receiptAmount : null,
      notes,
    });

    if (result.error) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json(
      {
        success: true,
        redemption: result.redemption,
        member_points_balance: result.points_balance,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error('POST /api/merchant/redemptions error:', err);
    return NextResponse.json({ error: 'Invalid request payload' }, { status: 400 });
  }
}

export const GET = withStorage(handleGET);
export const POST = withStorage(handlePOST);
