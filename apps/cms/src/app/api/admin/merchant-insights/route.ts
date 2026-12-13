import { NextRequest, NextResponse } from 'next/server';
import { db, withStorage } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';

export const dynamic = 'force-dynamic';

async function handleGET(req: NextRequest) {
  const { errorResponse } = requireAdmin(req);
  if (errorResponse) return errorResponse;
  return NextResponse.json(db.getMerchantOverview(), { headers: { 'Cache-Control': 'private, no-store' } });
}

export const GET = withStorage(handleGET);
