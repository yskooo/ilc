import { deliverAlerts } from '@/lib/webPush';
import { sendAnnouncements } from '@/lib/push';
import { withStorage } from '@/lib/db';
import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';

export const dynamic = 'force-dynamic';

async function handleGET(req: NextRequest) {
  try {
    const { errorResponse } = requireAdmin(req);
    if (errorResponse) return errorResponse;

    const campaigns = db.getNotificationCampaigns();
    return NextResponse.json({ success: true, campaigns });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to fetch campaigns' }, { status: 500 });
  }
}

async function handlePOST(req: NextRequest, queue:(tokens:string[],campaign:{id:string;title:string;message:string})=>void) {
  try {
    const { errorResponse, user } = requireAdmin(req);
    if (errorResponse) return errorResponse;

    const body = await req.json();

    if (body.action==='unpublish') {
      return NextResponse.json({success:true,campaign:db.unpublishAnnouncement(body.campaign_id,user!.id)});
    }
    if (body.action === 'broadcast' || body.action === 'publish') {
      if (!body.campaign_id) {
        return NextResponse.json({ error: 'campaign_id is required for broadcast' }, { status: 400 });
      }
      const broadcasted = db.submitNotificationBroadcast(body.campaign_id, user!.id);
      if (body.action==='broadcast') queue(db.announcementTokens(),broadcasted);
      return NextResponse.json({ success: true, campaign: broadcasted });
    }

    if (!body.title || !body.message) {
      return NextResponse.json({ error: 'Title and message are required' }, { status: 400 });
    }

    const campaign = db.createNotificationCampaign(
      {
        title: body.title.trim(),
        message: body.message.trim(),
        deep_link: body.deep_link || null,
        status: 'draft',
        scheduled_at: body.scheduled_at || null,
        target_audience: body.target_audience || 'all',
        created_by: user!.id,
      },
      user!.id
    );

    return NextResponse.json({ success: true, campaign }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to process notification campaign' }, { status: 500 });
  }
}

export const GET = withStorage(handleGET);
// Persist the transition out of draft before contacting Expo. A conflicting
// concurrent request returns 409 without sending a second broadcast.
export async function POST(req:NextRequest) {
  let send:undefined | (()=>Promise<Response>);
  const result = await withStorage(handlePOST)(req,(tokens,campaign)=>{
    send = async () => {
      const [native,web] = await Promise.all([
        sendAnnouncements(tokens.filter(t=>!t.startsWith('web:')),campaign),deliverAlerts(tokens,campaign),
      ]);
      const expired = new Set(Array.from(native.expired).concat(Array.from(web.expired)));
      const summary = web.count ? 'Inbox published · Web accepted '+web.accepted+' of '+web.count+
        (tokens.length>web.count ? ' · '+native.summary.split(' · ')[1] : '') : native.summary;
      const saved = await withStorage(async ()=>{
        db.recordTickets(campaign.id,summary,expired);
        return NextResponse.json({success:true,summary});
      })();
      return saved.ok ? saved : NextResponse.json({success:true,summary:summary+' · Result not saved'});
    };
  });
  return result.ok && send ? send() : result;
}
