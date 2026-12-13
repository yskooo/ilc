import { NextRequest, NextResponse } from 'next/server';
import { withStorage, db } from '@/lib/db';
import { getUserFromRequest } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export const PUT = withStorage(async (req: NextRequest) => {
  const merchant = getUserFromRequest(req);
  if (merchant?.role !== 'merchant') {
    return NextResponse.json({error:'Sign in as an approved merchant.'},{status:403});
  }
  const {logo} = await req.json().catch(()=>({}));
  if (logo !== null && (typeof logo !== 'string' || logo.length > 48000 ||
      !/^data:image\/jpeg;base64,\/9j\/[a-zA-Z0-9+/]+={0,2}$/.test(logo))) {
    return NextResponse.json({error:'Choose a smaller logo image.'},{status:400});
  }
  db.saveMerchantLogo(merchant.id,logo);
  return NextResponse.json({success:true,logo});
});
