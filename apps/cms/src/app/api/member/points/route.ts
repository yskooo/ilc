import { withStorage } from '@/lib/db';
import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { requireMember } from '@/lib/auth';

async function handleGET(req: NextRequest) {
  const auth = requireMember(req);
  if (auth.errorResponse) return auth.errorResponse;

  const data = db.getMemberPoints(auth.user!.id);
  return NextResponse.json({ success: true, ...data });
}

export const GET = withStorage(handleGET);
