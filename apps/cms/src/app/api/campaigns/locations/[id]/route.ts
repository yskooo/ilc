import { withStorage } from '@/lib/db';
import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';

export const dynamic = 'force-dynamic';

async function handlePUT(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { errorResponse, user } = requireAdmin(req);
    if (errorResponse) return errorResponse;

    const body=await req.json();
    const current=db.getCampaignLocations().find(l=>l.id===params.id);
    if(!current)return NextResponse.json({error:'Zone not found.'},{status:404});
    const updates=Object.fromEntries(Object.entries(body).filter(([key])=>[
      'name','description','latitude','longitude','radius_meters','is_active','associated_campaign_id',
      'welcome_title','welcome_message','welcome_offer_id','welcome_enabled'
    ].includes(key)));
    const z={...current,...updates};
    const validText=(v:unknown,max:number)=>typeof v==='string' && v.trim() && v.length<=max;
    if(!validText(z.name,120)||!Number.isFinite(z.latitude)||Math.abs(z.latitude)>90||
       !Number.isFinite(z.longitude)||Math.abs(z.longitude)>180||!Number.isInteger(z.radius_meters)||
       z.radius_meters<50||z.radius_meters>50000||typeof z.is_active!=='boolean'||
       (z.welcome_enabled!==undefined && typeof z.welcome_enabled!=='boolean')||
       (z.welcome_enabled && (!validText(z.welcome_title,80)||!validText(z.welcome_message,240)))||
       (z.welcome_offer_id && z.welcome_enabled && !db.getMerchantOffers().some(o=>o.id===z.welcome_offer_id)))
      return NextResponse.json({error:'Check the zone, message and active reward.'},{status:400});
    const updated = db.updateCampaignLocation(params.id, updates, user!.id);

    return NextResponse.json({ success: true, location: updated });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to update location' }, { status: 500 });
  }
}

export const PUT = withStorage(handlePUT);
