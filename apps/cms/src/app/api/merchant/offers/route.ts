import { withStorage } from '@/lib/db';
import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getUserFromRequest, isAdministrator, requireMerchantOrAdmin } from '@/lib/auth';
import { MerchantOfferType } from '@ilc/shared';

async function handleGET(req: NextRequest) {
  try {
    const user = getUserFromRequest(req);
    const includeAll = req.nextUrl.searchParams.get('include_inactive') === 'true';

    if (includeAll && user && (user.role === 'merchant' || isAdministrator(user.role) || user.role === 'staff')) {
      const merchantFilter = user.role === 'merchant' ? user.id : undefined;
      return NextResponse.json({
        success: true,
        offers: db.getMerchantOffers(true, merchantFilter),
      });
    }

    return NextResponse.json({
      success: true,
      offers: db.getMerchantOffers(false),
    });
  } catch (err) {
    console.error('GET /api/merchant/offers error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

async function handlePOST(req: NextRequest) {
  const auth = requireMerchantOrAdmin(req);
  if (auth.errorResponse) return auth.errorResponse;
  const user = auth.user!;

  try {
    const body = await req.json();
    const title = String(body.title || '').trim();
    const description = String(body.description || '').trim();
    const discountLabel = String(body.discount_label || '').trim();
    const offerType = (['discount', 'voucher', 'reward'].includes(body.offer_type)
      ? body.offer_type
      : 'discount') as MerchantOfferType;
    const pointsAwarded = Number(body.points_awarded ?? 10);
    const city = db.getLocationHierarchy().cities.find(c => c.name.toLowerCase() === String(body.city || 'Bacolod City').trim().toLowerCase())?.name;
    if (!city) return NextResponse.json({error: 'Choose a city currently available in the app.'}, {status:400});
    const merchantName =
      user.role === 'merchant'
        ? user.merchant_name || user.display_name
        : String(body.merchant_name || user.merchant_name || user.display_name).trim();

    if (!title || title.length < 3) {
      return NextResponse.json({ error: 'Offer title must be at least 3 characters.' }, { status: 400 });
    }
    if (!discountLabel) {
      return NextResponse.json({ error: 'Discount or reward label is required (e.g. 10% OFF).' }, { status: 400 });
    }
    if (!Number.isFinite(pointsAwarded) || pointsAwarded < 0 || pointsAwarded > 10000) {
      return NextResponse.json({ error: 'Points awarded must be between 0 and 10,000.' }, { status: 400 });
    }

    const photo = String(body.promotion_image_url || '').trim();
    if (photo) {
      try {
        const url = new URL(photo);
        if (url.protocol !== 'https:' || url.username || url.password || photo.length > 2048) throw new Error();
      } catch {
        return NextResponse.json({ error: 'Use an HTTPS image link for your promotion.' }, { status: 400 });
      }
    }
    const offer = db.createMerchantOffer({
      promotion_image_url: photo || undefined,
      merchant_user_id: user.id,
      merchant_name: merchantName,
      title,
      description: description || `${discountLabel} at ${merchantName} for ILC Obsidian Pass holders.`,
      discount_label: discountLabel,
      offer_type: offerType,
      points_awarded: pointsAwarded,
      city,
    });

    return NextResponse.json({ success: true, offer }, { status: 201 });
  } catch (err) {
    console.error('POST /api/merchant/offers error:', err);
    return NextResponse.json({ error: 'Invalid request payload' }, { status: 400 });
  }
}

export const GET = withStorage(handleGET);
export const POST = withStorage(handlePOST);
