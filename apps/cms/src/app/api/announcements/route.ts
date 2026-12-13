import { NextRequest, NextResponse } from 'next/server';
import { db, withStorage } from '@/lib/db';
import { requireMember } from '@/lib/auth';

export const dynamic = 'force-dynamic';
export const GET = withStorage(async () => {
  const items = db.getNotificationCampaigns()
    .filter(c=>c.status==='submitted' && (!c.target_audience || c.target_audience==='all') &&
      c.provider_message_id?.startsWith('Inbox published'))
    .sort((a,b)=>b.updated_at.localeCompare(a.updated_at))
    .slice(0,30).map(({id,title,message,updated_at})=>({id,title,message,updated_at}));
  return NextResponse.json({items});
});

export const POST = withStorage(async (req:NextRequest) => {
  const {user,errorResponse} = requireMember(req);
  if (errorResponse) return errorResponse;
  if (user?.role!=='member' || user.account_status!=='active') return NextResponse.json({error:'Active viewer required.'},{status:403});
  const {token,action} = await req.json();
  if (typeof token!=='string' || !/^Expo(nent)?PushToken\[[\w-]{10,160}\]$/.test(token) ||
      !['status','enable','disable'].includes(action)) {
    return NextResponse.json({error:'Invalid device preference.'},{status:400});
  }
  try {
    return NextResponse.json({enabled:db.pushPreference(user!.id,token,action)});
  } catch {
    return NextResponse.json({error:'Unable to save this device.'},{status:400});
  }
});
