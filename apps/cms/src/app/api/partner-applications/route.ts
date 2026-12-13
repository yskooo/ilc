import { withStorage } from '@/lib/db';
import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { checkRateLimit } from '@/lib/rateLimit';
import { validatePartnerApplicationInput } from '@ilc/shared';

export const dynamic = 'force-dynamic';

function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  const sanitized = /^[=+\-@]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(sanitized)) {
    return `"${sanitized.replace(/"/g, '""')}"`;
  }
  return sanitized;
}

async function handleGET(req: NextRequest) {
  try {
    const { errorResponse } = requireAdmin(req);
    if (errorResponse) return errorResponse;

    const { searchParams } = new URL(req.url);
    const status = searchParams.get('status') || undefined;
    const search = searchParams.get('search') || undefined;
    const regionId = searchParams.get('region_id') || undefined;
    const provinceId = searchParams.get('province_id') || undefined;
    const cityId = searchParams.get('city_id') || undefined;
    const format = searchParams.get('format') || 'json';

    const applications = db.getPartnerApplications({
      status,
      search,
      regionId,
      provinceId,
      cityId,
    });

    if (format === 'csv') {
      const headers = [
        'Application ID',
        'Business Name',
        'Business Category',
        'Owner / Representative',
        'Email',
        'Contact Number',
        'Business Address',
        'Region',
        'Province',
        'City',
        'Business Description',
        'Facebook / Instagram',
        'Website',
        'Status',
        'Submitted At',
      ];

      const rows = applications.map((a) =>
        [
          a.id,
          a.business_name,
          a.business_category,
          a.owner_representative,
          a.email,
          a.contact_number,
          a.business_address,
          a.region_name || a.region_id,
          a.province_name || a.province_id,
          a.city_name || a.city_id,
          a.business_description,
          a.social_url || '',
          a.website_url || '',
          a.status,
          a.created_at,
        ]
          .map(escapeCsvCell)
          .join(',')
      );

      const csv = [headers.join(','), ...rows].join('\r\n');
      return new NextResponse(csv, {
        status: 200,
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="ilc-partner-applications-${new Date().toISOString().slice(0, 10)}.csv"`,
        },
      });
    }

    return NextResponse.json({ success: true, applications });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to fetch partner applications' }, { status: 500 });
  }
}

async function handlePOST(req: NextRequest) {
  try {
    const rate = checkRateLimit(req, 'partner_application_submit', 8, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: `Too many requests. Please wait ${rate.retryAfterSeconds} seconds before trying again.` },
        { status: 429 }
      );
    }

    const body = await req.json();
    const validation = validatePartnerApplicationInput(body);
    if (!validation.valid) {
      return NextResponse.json(
        { error: 'Please check the highlighted application fields.', details: validation.errors },
        { status: 400 }
      );
    }

    const created = db.submitPartnerApplication({
      business_name: body.business_name,
      business_category: body.business_category,
      owner_representative: body.owner_representative,
      email: body.email,
      contact_number: body.contact_number,
      business_address: body.business_address,
      region_id: body.region_id,
      province_id: body.province_id,
      city_id: body.city_id,
      region_name: body.region_name,
      province_name: body.province_name,
      city_name: body.city_name,
      business_description: body.business_description,
      social_url: body.social_url || null,
      website_url: body.website_url || null,
    });

    // Return sanitized confirmation without internal review fields
    return NextResponse.json(
      {
        success: true,
        application: {
          id: created.id,
          business_name: created.business_name,
          status: created.status,
          created_at: created.created_at,
        },
      },
      { status: 201 }
    );
  } catch (err: any) {
    const msg = err.message || 'Failed to submit partner application';
    const isDuplicate = msg.toLowerCase().includes('already been submitted');
    return NextResponse.json({ error: msg }, { status: isDuplicate ? 409 : 400 });
  }
}

export const GET = withStorage(handleGET);
export const POST = withStorage(handlePOST);
