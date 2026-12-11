'use strict';
self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('push',event=>{
 let data={};try{data=event.data?.json()||{}}catch{}
 const test=data.tag==='push-test';
 event.waitUntil(self.registration.showNotification('Reconhece AI',{body:test?'Notificações ativadas.':'Você tem avisos acadêmicos. Abra o portal para consultar.',tag:test?'push-test':'academic-notice',data:{url:'/?page=notice'}}))
});
self.addEventListener('notificationclick',event=>{
 event.notification.close();
 event.waitUntil((async()=>{const url=new URL('/?page=notice',self.location.origin);const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true});for(const client of windows){if(new URL(client.url).origin===url.origin){await client.navigate(url.href);return client.focus()}}return self.clients.openWindow(url.href)})())
});
