import { withStorage } from '@/lib/db';
import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { hashPassword, isAdministrator, requireAdmin } from '@/lib/auth';
import { PartnerApplicationStatus } from '@ilc/shared';

export const dynamic = 'force-dynamic';

const VALID_APP_STATUSES = new Set<PartnerApplicationStatus>([
  'Pending',
  'Under Review',
  'Additional Information Requested',
  'Approved',
  'Rejected',
]);

async function handleGET(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { errorResponse } = requireAdmin(req);
    if (errorResponse) return errorResponse;

    const record = db.getPartnerApplicationById(params.id);
    if (!record) {
      return NextResponse.json({ error: 'Partner application not found' }, { status: 404 });
    }

    const rooms = db.stays().rooms.filter(room=>room.hotel===params.id);
    return NextResponse.json({ success: true, ...record, rooms });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to fetch partner application' }, { status: 500 });
  }
}

async function handlePUT(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { errorResponse, user } = requireAdmin(req);
    if (errorResponse) return errorResponse;

    const body = await req.json();
    if (!body.status || !VALID_APP_STATUSES.has(body.status)) {
      return NextResponse.json({ error: 'Invalid application status' }, { status: 400 });
    }

    const current = db.getPartnerApplicationById(params.id);
    if (!current) {
      return NextResponse.json({ error: 'Partner application not found' }, { status: 404 });
    }

    let merchantAccount: ReturnType<typeof db.provisionMerchantUser> | undefined;
    if (body.status === 'Approved') {
      if (!isAdministrator(user!.role)) {
        return NextResponse.json(
          { error: 'Only an Administrator can approve an application and provision a merchant portal account.' },
          { status: 403 }
        );
      }

      if (!current.application.merchant_user_id) {
        const temporaryPassword = String(body.merchant_password || '');
        if (temporaryPassword.length < 8) {
          return NextResponse.json(
            { error: 'A temporary merchant portal password of at least 8 characters is required for first approval.' },
            { status: 400 }
          );
        }
        merchantAccount = db.provisionMerchantUser(params.id, hashPassword(temporaryPassword), user!.id);
      }
    }

    const internalNotes =
      body.internal_notes !== undefined
        ? body.internal_notes === null
          ? null
          : String(body.internal_notes).trim().slice(0, 2000)
        : undefined;

    const updated = db.updatePartnerApplicationStatus(params.id, body.status, internalNotes, user!.id);
    const detail = db.getPartnerApplicationById(params.id);

    return NextResponse.json({
      success: true,
      application: updated,
      history: detail?.history || [],
      merchant_account: merchantAccount,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to update partner application' }, { status: 400 });
  }
}

export const GET = withStorage(handleGET);
export const PUT = withStorage(handlePUT);
