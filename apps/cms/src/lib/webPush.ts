import { buildPushPayload, type PushSubscription } from '@block65/webcrypto-web-push';

const subject = 'https://ilc-app.expo.app';
export function publicKey() { return process.env.ILC_WEB_PUSH_PUBLIC || ''; }

// Only accept endpoints issued by supported browser push providers.
export function validateSubscription(s:PushSubscription) {
  try {
    const u=new URL(s.endpoint);
    return typeof s.endpoint==='string' && typeof s.keys?.auth==='string' && typeof s.keys?.p256dh==='string' &&
      u.protocol==='https:' && !u.port && !u.username && !u.password &&
      ['fcm.googleapis.com','updates.push.services.mozilla.com','web.push.apple.com','wns.windows.com'].includes(u.hostname) &&
      u.pathname.length>6 && s.endpoint.length<2048 &&
      /^[\w-]{87}$/.test(s.keys.p256dh) && /^[\w-]{22}$/.test(s.keys.auth);
  } catch { return false; }
}

export async function webAlert(token:string, campaign:{id:string;title:string;message:string}) {
  try {
    const subscription:PushSubscription = JSON.parse(token.slice(4));
    if (!validateSubscription(subscription)) return 400;
    const data=JSON.stringify({id:campaign.id,title:campaign.title.slice(0,90),message:campaign.message.slice(0,320)});
    const payload=await buildPushPayload({data,options:{ttl:900}},subscription,{
      subject,publicKey:publicKey(),privateKey:process.env.ILC_WEB_PUSH_PRIVATE || '',
    });
    const response=await fetch(subscription.endpoint,{...payload,redirect:'error',signal:AbortSignal.timeout(7000)});
    await response.body?.cancel();
    return response.status;
  } catch { return 503; }
}

export async function deliverAlerts(tokens:string[], campaign:{id:string;title:string;message:string}) {
  const web=tokens.filter(t=>t.startsWith('web:'));
  let accepted=0;
  const expired=new Set<string>();
  for(let i=0;i<web.length;i+=12){
    await Promise.all(web.slice(i,i+12).map(async token=>{
      const status=await webAlert(token,campaign);
      if(status>=200 && status<300) accepted++;
      if(status===404 || status===410) expired.add(token);
    }));
  }
  return {expired,accepted,count:web.length};
}
