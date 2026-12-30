// Müşteri izleme sayfası: giriş istemez. Adresteki kodu sunucuya sorar, yalnızca gelen durumu gösterir.
import {url,key} from './nt-public.js';
import {izleKod,izleGorunum} from './bulut/izle.js';
const kutu=document.querySelector('#iz'),kod=izleKod(location.search);
async function yukle(){
 let bilgi=null;
 if(kod)try{
   const r=await fetch(url+'/rest/v1/rpc/izleme_bilgisi',{method:'POST',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(15000),headers:{apikey:key,'Content-Type':'application/json'},body:JSON.stringify({p_kod:kod})});
   if(!r.ok)throw Error();
   bilgi=await r.json();
 }catch{
   kutu.innerHTML='<section class="iz-yok"><h1>BİLGİ ALINAMADI</h1><p>İNTERNET BAĞLANTINIZI KONTROL EDİP SAYFAYI YENİLEYİN.</p></section>';
   return;
 }
 kutu.innerHTML=izleGorunum(bilgi);
}
yukle();
// Sayfa açık kaldıkça durum beş dakikada bir yenilenir.
if(kod)setInterval(()=>{if(!document.hidden)yukle()},300000);
