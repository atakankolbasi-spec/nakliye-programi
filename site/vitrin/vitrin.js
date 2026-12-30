// Tanıtım sitesi: giriş yapmamış ziyaretçiye ana adreste gösterilir. Giriş paneli sitenin içinden açılır.
import {icerik} from './icerik.js';
export function vitrin(kutu,girisAc){
 const yuva=document.createElement('div');
 yuva.id='ntSite';
 const kok=yuva.attachShadow({mode:'open'});
 const stil=document.createElement('link');
 stil.rel='stylesheet';stil.href=new URL('./vitrin.css',import.meta.url).href;
 const d=document.createElement('div');
 d.className='govde js';
 d.innerHTML=icerik(new URL('./',import.meta.url).href);
 kok.append(stil,d);
 kutu.prepend(yuva);
 const az=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const tum=s=>[...d.querySelectorAll(s)],bul=s=>d.querySelector(s);
 d.addEventListener('click',e=>{
   const giris=e.target.closest('[data-giris]'),bag=e.target.closest('a[href^="#"]');
   if(giris){e.preventDefault();girisAc(giris)}
   else if(bag){e.preventDefault();const ad=bag.getAttribute('href').slice(1),hedef=ad&&d.querySelector('#'+CSS.escape(ad));if(hedef)hedef.scrollIntoView({behavior:az?'auto':'smooth'});else d.scrollTo({top:0})}
 });
 const bicim=n=>n.toLocaleString('tr-TR');
 const say=el=>{
   const hedef=+el.dataset.say;
   if(az){el.textContent=bicim(hedef);return}
   const t0=performance.now();
   const adim=t=>{const k=Math.min(1,(t-t0)/1400);el.textContent=bicim(Math.round(hedef*(1-Math.pow(1-k,3))));if(k<1)requestAnimationFrame(adim)};
   requestAnimationFrame(adim);
 };
 // Kaydırınca belirme ve fiyatların sayması
 const g=new IntersectionObserver(kayitlar=>kayitlar.forEach(k=>{
   if(!k.isIntersecting)return;
   k.target.classList.add('gor');g.unobserve(k.target);
   k.target.querySelectorAll('[data-say]').forEach(say);
   if(k.target.id==='harita')rota();
 }),{root:d,threshold:.18});
 tum('.rv').forEach(el=>g.observe(el));
 // Üstteki ilerleme çizgisi ve ekran görüntülerinin sırayla değişmesi
 const cizgi=bul('#ilerleme'),vit=bul('.vitrin'),sek=tum('.sek'),ek=tum('.cerceve img');
 const kaydir=()=>{
   const toplam=d.scrollHeight-d.clientHeight;
   cizgi.style.width=(toplam>0?d.scrollTop/toplam*100:0)+'%';
   const r=vit.getBoundingClientRect(),p=Math.max(0,Math.min(.9999,-r.top/(r.height-innerHeight))),i=Math.floor(p*4);
   sek.forEach((el,n)=>{el.classList.toggle('on',n===i);el.firstElementChild.style.height=n===i?(p*4-i)*100+'%':n<i?'100%':'0'});
   ek.forEach((el,n)=>el.classList.toggle('on',n===i));
   if(az)return;
   tum('[data-p]').forEach(el=>{const b=el.parentElement.getBoundingClientRect();el.style.transform=`translateY(${(b.top+b.height/2-innerHeight/2)/innerHeight*-90}px)`});
   tum('[data-kay]').forEach(el=>{const b=el.parentElement.getBoundingClientRect();el.style.transform=`translateX(${-200-(innerHeight-b.top)*.55}px)`});
 };
 d.addEventListener('scroll',kaydir,{passive:true});kaydir();
 // Başlık altındaki dönen yazı
 const kelimeler=['sipariş ve sefer','3B yükleme planı','CMR ve gümrük takibi','filo ve sürücüler','tahsilat ve kârlılık'],yazi=bul('#yazi');
 if(!az){
   let i=0,n=kelimeler[0].length,sil=true;
   const yaz=()=>{
     if(!yuva.isConnected)return;
     const k=kelimeler[i];
     if(sil){n--;if(n===0){sil=false;i=(i+1)%kelimeler.length}}else{n++;if(n===kelimeler[i].length)sil=true}
     yazi.textContent=kelimeler[i].slice(0,n);
     setTimeout(yaz,sil&&n===k.length-1?60:!sil?70:n===kelimeler[i].length?1600:35);
   };
   setTimeout(yaz,2200);
 }
 // Kartlarda fareyi izleyen ışık
 tum('.card').forEach(c=>c.addEventListener('pointermove',e=>{const r=c.getBoundingClientRect();c.style.setProperty('--x',e.clientX-r.left+'px');c.style.setProperty('--y',e.clientY-r.top+'px')}));
 // Güzergâh: nokta yolu izler, duraklar sırayla yanar
 let basladi=false;
 function rota(){
   if(basladi)return;basladi=true;
   const yol=bul('#rota'),tir=bul('#tir'),uz=yol.getTotalLength(),esik=[0,.36,.68,1];
   const yak=k=>tum('#harita [data-d]').forEach(el=>el.classList.toggle('yan',k>=esik[+el.dataset.d]-.001));
   if(az){yak(1);return}
   tir.setAttribute('opacity',1);
   const tur=()=>{
     const t0=performance.now();
     const adim=t=>{
       if(!yuva.isConnected)return;
       const k=Math.min(1,(t-t0)/4500),e=k<.5?2*k*k:1-Math.pow(-2*k+2,2)/2,p=yol.getPointAtLength(uz*e);
       tir.setAttribute('transform',`translate(${p.x},${p.y})`);yak(e);
       if(k<1)requestAnimationFrame(adim);else setTimeout(()=>{yol.style.animation='none';void yol.getBoundingClientRect();yol.style.animation='';tur()},2600);
     };
     requestAnimationFrame(adim);
   };
   tur();
 }
 return yuva;
}
