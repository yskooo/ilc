self.addEventListener('push', event=>{
  const data=event.data?.json() || {};
  event.waitUntil(self.registration.showNotification(data.title || 'Island Living Channel',{
    body:data.message,icon:'/island.jpg',tag:data.id,data:{id:data.id},
  }));
});
self.addEventListener('notificationclick', event=>{
  event.notification.close();
  const id=String(event.notification.data?.id || 'inbox');
  event.waitUntil((async()=>{
    const tabs=await self.clients.matchAll({type:'window',includeUncontrolled:true});
    for(const tab of tabs) {
      if (new URL(tab.url).origin!==self.location.origin) continue;
      tab.postMessage({announcement:id});
      return tab.focus();
    }
    return self.clients.openWindow('/?announcement='+encodeURIComponent(id));
  })());
});
