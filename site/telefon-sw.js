self.addEventListener('push',event=>{
 event.waitUntil(self.registration.showNotification('NAKLİYE',{
   body:'GÜMRÜK DURUMU DEĞİŞTİ. AYRINTILAR İÇİN DOKUNUN.',
   tag:'nakliye-gumruk',renotify:true
 }));
});
self.addEventListener('notificationclick',event=>{
 event.notification.close();
 const target=new URL('./telefon.html',self.registration.scope).href;
 event.waitUntil((async()=>{
   const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true});
   const page=windows.find(w=>w.url===target);
   if(!page)return self.clients.openWindow(target);
   page.postMessage('refresh');
   return page.focus();
 })());
});