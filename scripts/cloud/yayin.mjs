// Cloudflare yayını: site/ klasörünü kopyalar, giriş ayarını Cloudflare'deki yapı değişkenlerinden yazar.
// Depoya gerçek ayar girmez. Yalnızca herkese açık (publishable) anahtar kabul edilir.
import {cp,rm,writeFile} from 'node:fs/promises';
const cikti=process.argv[2]??'yayin';
const kurallar={
 NT_URL:[/^https:\/\/[a-z0-9]+\.supabase\.co$/,'https://….supabase.co biçiminde proje adresi olmalı'],
 NT_KEY:[/^sb_publishable_[A-Za-z0-9_-]+$/,'sb_publishable_ ile başlayan herkese açık anahtar olmalı; gizli anahtar girilmez'],
 NT_ALIAS:[/^[^\s@]+@[^\s@]+\.[^\s@]+$/,'yönetici giriş e-postası olmalı'],
};
// Deneme (önizleme) yayınlarına Cloudflare yapı değişkenlerini vermez. Üçü de yoksa giriş ayarı
// yayındaki siteden alınır; o dosya zaten herkese açıktır. Alınan değerler de aşağıdaki kurallardan geçer.
const KAYNAK=process.env.NT_KAYNAK??'https://tirrandevu.com/src/nt-public.js';
if(Object.keys(kurallar).every(ad=>!process.env[ad])){
 try{
   const yazi=await (await fetch(KAYNAK,{redirect:'error',signal:AbortSignal.timeout(15000)})).text();
   const ayar=JSON.parse(yazi.match(/=\s*(\{[^{}]*\})\s*;?\s*$/)[1]);
   process.env.NT_URL=ayar.url;process.env.NT_KEY=ayar.key;process.env.NT_ALIAS=ayar.alias;
   console.log('Yapı değişkenleri yok; giriş ayarı yayındaki siteden alındı.');
 }catch{console.error('Yapı değişkenleri yok ve yayındaki siteden giriş ayarı alınamadı.')}
}
const hatalar=Object.entries(kurallar).filter(([ad,[kural]])=>!kural.test(process.env[ad]??'')).map(([ad,[,aciklama]])=>`${ad}: ${process.env[ad]?'geçersiz':'eksik'} — ${aciklama}`);
if(hatalar.length){console.error('YAYIN DURDU. Cloudflare yapı değişkenlerini kontrol edin:\n'+hatalar.join('\n'));process.exit(1)}
await rm(cikti,{recursive:true,force:true});
await cp('site',cikti,{recursive:true});
await writeFile(cikti+'/src/nt-public.js','export const {url,key,alias}='+JSON.stringify({url:process.env.NT_URL,key:process.env.NT_KEY,alias:process.env.NT_ALIAS})+';\n');
console.log('YAYIN KLASÖRÜ HAZIR: '+cikti);
