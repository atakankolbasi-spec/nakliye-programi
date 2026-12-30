// Müşteri izleme sayfasının kuralları: adres, mesaj ve görünüm. Giriş gerektirmez; yalnızca sunucunun verdiğini gösterir.
const ADIMLAR=['PLANLANDI','YÜKLENİYOR','YOLDA','TESLİM EDİLDİ'];
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const buyuk=s=>String(s??'').toLocaleUpperCase('tr-TR');
const gun=t=>/^\d{4}-\d{2}-\d{2}/.test(t??'')?t.slice(0,10).split('-').reverse().join('.'):'';
export const izleKod=arama=>{const k=new URLSearchParams(arama).get('k');return /^[a-z0-9]{64}$/.test(k??'')?k:null};
export const izleAdres=(sayfa,kod)=>new URL('./izle.html?k='+kod,sayfa).href;
export const izleMesaj=(no,cikis,varis,adres)=>`${no} · ${cikis} → ${varis} SEFERİNİZİN DURUMUNU BURADAN İZLEYEBİLİRSİNİZ: ${adres}`;
export function izleGorunum(b){
 const adim=ADIMLAR.indexOf(b?.durum);
 if(!b||typeof b!=='object'||adim<0)return '<section class="iz-yok"><h1>BAĞLANTI GEÇERSİZ YA DA SÜRESİ DOLMUŞ</h1><p>YENİ BİR İZLEME BAĞLANTISI İÇİN NAKLİYE FİRMANIZA BAŞVURUN.</p></section>';
 const yukDurum=y=>adim===3?'TESLİM EDİLDİ':y.teslim==='TESLİM EDİLDİ'?'TESLİM EDİLDİ':b.durum;
 return `<header><small>${esc(buyuk(b.firma))}</small><h1>${esc(b.sefer_no)}</h1></header>
<p class="iz-yol"><span>${esc(buyuk(b.cikis))}</span> → <span>${esc(buyuk(b.varis))}</span></p>
<ol class="iz-adim" aria-label="SEFER DURUMU">${ADIMLAR.map((x,i)=>`<li class="${i<adim?'done':i===adim?'now':''}"${i===adim?' aria-current="step"':''}>${x}</li>`).join('')}</ol>
<p class="iz-durum">${b.durum}</p>
<dl><div><dt>PLAKA</dt><dd>${esc(buyuk(b.plaka))||'—'}</dd></div><div><dt>SEFER TARİHİ</dt><dd>${gun(b.tarih)||'—'}</dd></div><div><dt>SON GÜNCELLEME</dt><dd>${gun(b.guncellendi)||'—'}</dd></div></dl>
<h2>YÜKLER</h2><ul class="iz-yuk">${(Array.isArray(b.yukler)?b.yukler:[]).map(y=>`<li><b>${esc(y.no)}</b><span>${esc(buyuk(y.cikis))} → ${esc(buyuk(y.varis))}</span><i>${esc(yukDurum(y))}</i></li>`).join('')}</ul>
<footer>BU SAYFA YALNIZCA SEFERİN DURUMUNU GÖSTERİR${gun(b.gecerlilik)?' · BAĞLANTI '+gun(b.gecerlilik)+' TARİHİNE KADAR GEÇERLİ':''}</footer>`;
}
