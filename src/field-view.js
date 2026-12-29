import {conversation} from './dispatch.js';
export function fieldViews({btn,esc,scene,art,heading,costs,proof}){
  function trip(s){
    const t=s.trips[0],order=s.order;
    const route=esc(t.origin)+' → '+esc(t.destination);
    const info=`<p>${esc(s.vehicle.plate)} · ${s.orders.reduce((sum,o)=>sum+o.weight,0).toLocaleString('tr-TR')} TON · ${s.orders.length} YÜK</p>`;
    const next=order?`<p>${esc(order.code)} · ${esc(order.origin)} → ${esc(order.destination)} · ${order.weight} TON</p>`:'';
    if(s.phase==='ready')return heading('SEFERİM',s)+scene('truck')+`
      <section class="glass"><h2>${route}</h2>${info}
      <p>${esc(t.date)} · ${esc(t.status)}</p>
      ${s.orders.map(o=>`<p>${esc(o.code)} · ${esc(o.origin)} → ${esc(o.destination)} · ${o.weight} TON</p>`).join('')}
      <p>BAŞLATINCA TÜM YÜKLER YÜKLENDİ SAYILIR.</p></section>
      ${btn('start','▶ &nbsp; SEFERİ BAŞLAT','gold')}`;
    if(s.phase==='road'||s.phase==='pause'){
      const paused=s.phase==='pause';
      return heading(paused?'MOLADA':'YOLDA',s)+scene('map',`<span>${esc(t.destination)}</span><span>ÖRNEK</span><span>${esc(t.origin)}</span>`)+`
      <section class="glass"><h2>${route}</h2>${info}
      ${paused?'<h2>MOLA · <time id="timer"></time></h2>':next}
      <p>HARİTA TEMSİLİ · GPS KAPALI</p></section>
      ${paused?btn('resume','▶ YOLA DEVAM ET','gold'):btn('pause','Ⅱ MOLA BAŞLAT','gold')+(order?btn('arrive','TESLİMAT NOKTASINA VARDIM →','link'):'<p>SEFERİ MERKEZDEN KAPATIN.</p>')}`;
    }
    if(s.phase==='arrival')return heading('TESLİMAT',s)+scene('dock')+`
      <section class="glass"><h2>${esc(order.destination)}</h2>${next}
      <p>KALAN YÜK · ${s.open.length}</p>
      ${btn('photo',art('doc')+(s.photo?'CMR EKLENDİ ✓':'CMR FOTOĞRAFI EKLE')+' ›','line')}
      ${btn('signature',art('seal')+(s.signature?'İMZA EKLENDİ ✓':'İMZA AL')+' ›','line')}</section>
      ${btn('finish','✓ TESLİMATI ONAYLA','gold')}${btn('back','← YOLA DÖN','link')}`;
    return heading('TESLİM EDİLDİ',s)+scene('dock')+`<section class="glass"><h2>${route}</h2>${info}
      ${btn('record:0','SEFER ÖZETİ VE EVRAKLAR','line')}<p>YENİ ATAMA BEKLENİYOR</p></section>`;
  }
  function chat(s){
    return heading('MESAJLAR',s)+`<section class="glass">
      <div class="thread" role="log">${conversation(s.trips[0],esc)}</div>
      <form id="chat"><label>MERKEZE MESAJ<input name="body" required maxlength="400" autocomplete="off"></label>
      <button class="gold">GÖNDER</button></form></section>`;
  }
  function record(s){
    return `<p>${esc(s.trips[0].origin)} → ${esc(s.trips[0].destination)} · ${s.breaks.length} MOLA</p>${costs(s)}
      ${s.orders.map(o=>`<h3>${esc(o.code)} · ${esc(o.destination)}</h3>${proof(o.proof?.photo)}${proof(o.proof?.signature)}`).join('')}
      <h3>MESAJLAR</h3>${conversation(s.trips[0],esc)}`;
  }
  return {trip,chat,record};
}
