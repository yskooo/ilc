// Tickets are Expo acceptance results, not delivery receipts.
export async function sendAnnouncements(tokens:string[], campaign:{id:string;title:string;message:string}, send:typeof fetch=fetch) {
  let accepted = 0;
  const expired = new Set<string>();
  for (let i=0; i<tokens.length; i+=100) {
    const batch = tokens.slice(i,i+100);
    try {
      const res = await send('https://exp.host/--/api/v2/push/send', {
        method:'POST', headers:{'Content-Type':'application/json'}, signal:AbortSignal.timeout(8000),
        body:JSON.stringify(batch.map(to=>({to, title:campaign.title, body:campaign.message,
          sound:'default', channelId:'announcements', data:{announcement:campaign.id}}))),
      });
      if (!res.ok) continue;
      const {data} = await res.json();
      batch.forEach((token,n)=>{
        if (data?.[n]?.status==='ok') accepted++;
        if (data?.[n]?.details?.error==='DeviceNotRegistered') expired.add(token);
      });
    } catch { /* Leave ambiguous requests unconfirmed to avoid duplicate alerts. */ }
    if (i+100<tokens.length) await new Promise(resolve=>setTimeout(resolve,200));
  }
  const summary = tokens.length ? 'Expo accepted '+accepted+' of '+tokens.length : 'No subscribed devices';
  return {expired, summary:'Inbox published · '+summary};
}
