// Yalnızca oturumu kapalı kullanıcıların giriş ekranında çağırın.
export function acilis(giris){
 if(matchMedia('(prefers-reduced-motion: reduce)').matches)return ()=>{};
 try{if(sessionStorage.getItem('truck-v8-seen'))return ()=>{}}catch{}
 const frame=document.createElement('iframe');
 frame.title='TRUCK OPERATION • AÇILIŞ';
 frame.style.cssText='position:fixed;inset:0;width:100%;height:100dvh;border:0;background:black;z-index:2147483647';
 const onceki=giris.inert;
 function kapat(){
  clearTimeout(limit);
  window.removeEventListener('message',mesaj);
  frame.remove();giris.inert=onceki;
  try{sessionStorage.setItem('truck-v8-seen','1')}catch{}
  if(!onceki)giris.querySelector('input')?.focus();
 }
 function mesaj(e){if(e.origin===location.origin&&e.source===frame.contentWindow&&e.data==='truck-v8-finished')kapat()}
 const limit=setTimeout(kapat,30000);
 window.addEventListener('message',mesaj);
 frame.onerror=kapat;
 frame.src=new URL('./intro.html',import.meta.url).href;
 giris.inert=true;
 document.body.append(frame);
 return kapat;
}