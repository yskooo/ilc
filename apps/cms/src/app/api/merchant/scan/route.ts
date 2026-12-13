import { withStorage } from '@/lib/db';
import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { requireMerchantOrAdmin } from '@/lib/auth';

async function handleGET(req: NextRequest) {
  const auth = requireMerchantOrAdmin(req);
  if (auth.errorResponse) return auth.errorResponse;

  const code = req.nextUrl.searchParams.get('code') || '';
  if (!code.trim()) {
    return NextResponse.json({ error: 'Membership QR code is required.' }, { status: 400 });
  }

  const result = db.lookupMemberByQrCode(code);
  if (!result) {
    return NextResponse.json({ error: 'No member pass found for this QR code.' }, { status: 404 });
  }

  return NextResponse.json({ success: true, member: result });
}

export const GET = withStorage(handleGET);
