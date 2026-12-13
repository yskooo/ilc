import { api } from './api';

function supported() {
  return typeof window!=='undefined' && window.isSecureContext && 'serviceWorker' in navigator &&
    'PushManager' in window && 'Notification' in window;
}

export async function preference(action:'enable'|'disable'|'status'|'test', publicKey?:string) {
  if (!supported()) throw Error('Use Chrome on Android or open from the Home Screen on iPhone.');
  if (action==='enable' && await Notification.requestPermission()!=='granted')
    throw Error('Allow notifications in your site settings to enable alerts.');
  if (action==='status' && Notification.permission!=='granted') return false;
  await navigator.serviceWorker.register('/sw.js');
  const worker=await navigator.serviceWorker.ready;
  let subscription=await worker.pushManager.getSubscription();
  if (!subscription && action==='enable') {
    if(!publicKey) throw Error('Browser alerts are not configured yet.');
    subscription=await worker.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:publicKey});
  }
  if (!subscription) return false;
  const res=await api.fetch<{enabled:boolean}>('/announcements',{
    method:'POST',body:JSON.stringify({subscription:subscription.toJSON(),action}),
  });
  if (action==='disable') await subscription.unsubscribe();
  return res.enabled;
}

export function listenForAlerts(open:(id:string)=>void) {
  if(typeof window==='undefined') return ()=>{};
  if (supported()) void navigator.serviceWorker.register('/sw.js').catch(()=>{});
  const url=new URL(location.href);
  const id=url.searchParams.get('announcement');
  if(id) { open(id);url.searchParams.delete('announcement');history.replaceState(null,'',url); }
  const receive=(event:MessageEvent)=>{ if(typeof event.data?.announcement==='string') open(event.data.announcement); };
  navigator.serviceWorker?.addEventListener('message',receive);
  return ()=>navigator.serviceWorker?.removeEventListener('message',receive);
}
