import test from 'node:test';
import assert from 'node:assert/strict';
import {GRUPLAR,menu,izinli} from '../src/menu.js';

const sayfalar=g=>g.flatMap(([,s])=>s);
test('menü beş başlıktır ve bütün ekranları bir kez içerir',()=>{
 assert.deepEqual(GRUPLAR.map(([ad])=>ad),['OPERASYON','TAKİP','FİLO','MÜŞTERİ VE PARA','YÖNETİM']);
 assert.deepEqual(sayfalar(GRUPLAR).toSorted(),['agenda','branches','carriers','customers','drivers','finance','fleet','loading','orders','overview','reports','settings','trips']);
});
test('yetki bilgisi yoksa ve yöneticide menünün tamamı görünür',()=>{
 assert.deepEqual(menu(undefined),GRUPLAR);
 assert.deepEqual(menu({rol:'yonetici',ekranlar:[]}),GRUPLAR);
});
test('personel yalnızca yetkili olduğu ekranları görür; boş başlık çıkmaz',()=>{
 const m=menu({rol:'personel',ekranlar:['siparisler','musteriler']});
 assert.deepEqual(m,[['OPERASYON',['overview','orders']],['TAKİP',['agenda']],['MÜŞTERİ VE PARA',['customers']]]);
 assert.deepEqual(menu({rol:'personel',ekranlar:['filo']}),[['OPERASYON',['overview']],['FİLO',['fleet']]]);
 assert.deepEqual(menu({rol:'personel',ekranlar:[]}),[['OPERASYON',['overview']]]);
});
test('iş takibi sipariş, sefer ya da finans yetkisiyle açılır',()=>{
 for(const e of ['siparisler','seferler','finans'])assert.equal(izinli('agenda',{rol:'personel',ekranlar:[e]}),true,e);
 assert.equal(izinli('agenda',{rol:'personel',ekranlar:['filo','raporlar']}),false);
});
test('ayarlar yalnızca yöneticiye açıktır; genel bakış herkese',()=>{
 assert.equal(izinli('settings',{rol:'personel',ekranlar:Object.keys({siparisler:1,finans:1})}),false);
 assert.equal(izinli('settings',{rol:'yonetici',ekranlar:[]}),true);
 assert.equal(izinli('overview',{rol:'personel',ekranlar:[]}),true);
 assert.equal(izinli('bilinmeyen',{rol:'yonetici',ekranlar:[]}),false);
 assert.equal(izinli('bilinmeyen',undefined),false);
});
