import { publicKey, validateSubscription, webAlert } from '@/lib/webPush';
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
  return NextResponse.json({items,publicKey:publicKey()});
});

export const POST = withStorage(async (req:NextRequest) => {
  const {user,errorResponse} = requireMember(req);
  if (errorResponse) return errorResponse;
  if (user?.role!=='member' || user.account_status!=='active') return NextResponse.json({error:'Active viewer required.'},{status:403});
  const {token,action,subscription} = await req.json();
  if (subscription) {
    if (!validateSubscription(subscription) || !['enable','disable','status','test'].includes(action))
      return NextResponse.json({error:'Unsupported browser subscription.'},{status:400});
    const {endpoint,keys:{auth,p256dh}}=subscription;
    const key='web:'+JSON.stringify({endpoint,keys:{auth,p256dh},expirationTime:null});
    if(action==='test'){
      if(!db.pushPreference(user.id,key,'status')) return NextResponse.json({error:'Enable alerts first.'},{status:403});
      if(!db.allowPushTest(user.id)) return NextResponse.json({error:'Wait one minute before testing again.'},{status:429});
      const result=await webAlert(key,{id:'test',title:'Island Living Channel',message:'Your browser alerts are working.'});
      return NextResponse.json(result>=200 && result<300 ? {enabled:true} : {error:'Push service unavailable.'},
        {status:result>=200 && result<300 ? 200 : 502});
    }
    try { return NextResponse.json({enabled:db.pushPreference(user.id,key,action)}); }
    catch { return NextResponse.json({error:'Unable to save device.'},{status:400}); }
  }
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
