import test from 'node:test';
import assert from 'node:assert/strict';
import {firmaDurum,sureUyari,uzat,firmaFormOku,SURELER,alanAdi,neZaman,hareketTopla,kullaniciDurum,firmaSuz,firmaDuzenOku,odemeFormOku,toplamlar,toplamYaz,paraYaz} from './platform.js';

const BUGUN='2026-12-29';
const form=o=>({get:k=>o[k]??null});
const gecerli={ad:' Çınar Lojistik ',kod:' CINAR ',paket:'standart',arac_siniri:'15',sure:'182',ad_soyad:'Deniz Çınar',kullanici_adi:'Deniz',sifre:'ornek-sifre-123'};

test('firma durumu: süre, bitiş günü, bitmiş, durdurulmuş, süresiz',()=>{
 assert.deepEqual(firmaDurum({durum:'deneme',deneme_bitis:'2027-01-28'},BUGUN),{acik:true,yazi:'30 GÜN KALDI · 28.01.2027',uyari:false});
 assert.deepEqual(firmaDurum({durum:'deneme',deneme_bitis:'2027-01-05'},BUGUN),{acik:true,yazi:'7 GÜN KALDI · 05.01.2027',uyari:true});
 assert.deepEqual(firmaDurum({durum:'deneme',deneme_bitis:BUGUN},BUGUN),{acik:true,yazi:'BUGÜN BİTİYOR · 29.12.2026',uyari:true});
 assert.deepEqual(firmaDurum({durum:'deneme',deneme_bitis:'2026-12-28'},BUGUN),{acik:false,yazi:'SÜRESİ BİTTİ · 28.12.2026',uyari:true});
 assert.deepEqual(firmaDurum({durum:'durduruldu',deneme_bitis:'2027-06-01'},BUGUN),{acik:false,yazi:'DURDURULDU',uyari:true});
 assert.deepEqual(firmaDurum({durum:'etkin',deneme_bitis:'2020-01-01'},BUGUN),{acik:true,yazi:'SÜRESİZ AÇIK',uyari:false});
});

test('program içi uyarı yalnızca son 7 günde çıkar',()=>{
 assert.equal(sureUyari({durum:'deneme',deneme_bitis:'2027-01-06'},BUGUN),'');
 assert.match(sureUyari({durum:'deneme',deneme_bitis:'2027-01-05'},BUGUN),/7 GÜN SONRA BİTİYOR/);
 assert.match(sureUyari({durum:'deneme',deneme_bitis:BUGUN},BUGUN),/BUGÜN BİTİYOR/);
 assert.equal(sureUyari({durum:'deneme',deneme_bitis:'2026-12-01'},BUGUN),'');
 assert.equal(sureUyari({durum:'etkin',deneme_bitis:BUGUN},BUGUN),'');
 assert.equal(sureUyari(null,BUGUN),'');
});

test('süre uzatma kalan sürenin üstüne eklenir; bitmişse bugünden başlar',()=>{
 assert.equal(uzat({durum:'deneme',deneme_bitis:'2027-01-10'},30,BUGUN),'2027-02-09');
 assert.equal(uzat({durum:'deneme',deneme_bitis:'2026-11-01'},30,BUGUN),'2027-01-28');
 assert.equal(uzat({durum:'durduruldu',deneme_bitis:'2027-06-01'},365,BUGUN),'2027-12-29');
 assert.equal(uzat({durum:'etkin',deneme_bitis:'2020-01-01'},182,BUGUN),'2027-06-29');
});

test('firma açma formu: geçerli kayıt düzeltilerek okunur',()=>{
 assert.deepEqual(firmaFormOku(form(gecerli)),{ad:'Çınar Lojistik',kod:'cinar',paket:'standart',arac_siniri:15,deneme_gun:182,ad_soyad:'Deniz Çınar',kullanici_adi:'deniz',sifre:'ornek-sifre-123'});
 assert.deepEqual(SURELER.map(s=>s[0]),[14,30,182,365]);
});

test('firma açma formu: eksik ya da hatalı alan açık bir uyarı verir',()=>{
 const hata=degisen=>firmaFormOku(form({...gecerli,...degisen})).hata;
 assert.match(hata({ad:' '}),/FİRMA ADINI/);
 assert.match(hata({kod:'çınar'}),/FİRMA KODU/);
 assert.match(hata({kod:'ab'}),/FİRMA KODU/);
 assert.match(hata({kod:'aras; drop'}),/FİRMA KODU/);
 assert.match(hata({paket:'bedava'}),/PAKETİ/);
 assert.match(hata({arac_siniri:'0'}),/ARAÇ SINIRINI/);
 assert.match(hata({arac_siniri:'1.5'}),/ARAÇ SINIRINI/);
 assert.match(hata({sure:'9999'}),/SÜREYİ/);
 assert.match(hata({ad_soyad:''}),/ADINI SOYADINI/);
 assert.match(hata({kullanici_adi:'a b'}),/KULLANICI ADI/);
 assert.match(hata({sifre:'kisa'}),/ŞİFRE/);
 assert.match(hata({sifre:'ş'.repeat(40)}),/ŞİFRE/);
});

test('izleme: bölüm adı, ne zaman, işlemleri toplama, kullanıcı durumu',()=>{
 assert.equal(alanAdi('ana/orders'),'SİPARİŞLER');assert.equal(alanAdi('mrn'),'T1 / T2 TAKİBİ');assert.equal(alanAdi('trial.plan'),'YÜKLEME PLANI');assert.equal(alanAdi('bilinmeyen'),'DİĞER');
 const S=Date.parse('2026-12-30T10:00:00Z'),once=dk=>new Date(S-dk*60000).toISOString();
 assert.equal(neZaman(null,S),'HİÇ');assert.equal(neZaman(once(1),S),'ŞİMDİ');assert.equal(neZaman(once(5),S),'5 DK ÖNCE');assert.equal(neZaman(once(180),S),'3 SAAT ÖNCE');assert.equal(neZaman(once(2*1440),S),'2 GÜN ÖNCE');
 const h=(k,alan,islem,dk)=>({kullanici_id:k,firma_id:'f',alan,islem,t:once(dk)});
 const t=hareketTopla([h('a','ana/orders','ekle',1),h('a','ana/orders','ekle',2),h('a','ana/orders','ekle',3),h('b','ana/orders','ekle',4),h('a','ana/orders','ekle',5),h('a','ana/orders','ekle',40)]);
 assert.deepEqual(t.map(x=>[x.kullanici_id,x.adet]),[['a',3],['b',1],['a',1],['a',1]],'yalnızca art arda ve 15 dakika içindekiler toplanır');
 assert.equal(kullaniciDurum({etkin:true,son_islem:once(3),son_giris:once(200)},S).yazi,'ŞU AN ÇALIŞIYOR');
 assert.equal(kullaniciDurum({etkin:true,son_islem:null,son_giris:once(200)},S).yazi,'BUGÜN GİRDİ');
 assert.equal(kullaniciDurum({etkin:true,son_islem:null,son_giris:null},S).yazi,'HİÇ GİRMEDİ');
 assert.equal(kullaniciDurum({etkin:true,son_islem:once(20*1440),son_giris:null},S).yazi,'20 GÜNDÜR YOK');
 assert.equal(kullaniciDurum({etkin:true,son_islem:once(3*1440),son_giris:null},S).yazi,'3 GÜN ÖNCE');
 assert.equal(kullaniciDurum({etkin:false,son_islem:once(1),son_giris:null},S).yazi,'KAPALI');
});

test('panel: firma süzme, firma düzenleme, ödeme formu ve toplamlar',()=>{
 const f=[{ad:'ARAS NAKLİYAT',kod:'aras',durum:'etkin',deneme_bitis:'2026-01-01'},{ad:'Batum Lojistik',kod:'batum',durum:'deneme',deneme_bitis:'2027-01-02'},{ad:'Eski',kod:'eski',durum:'durduruldu',deneme_bitis:'2027-01-02'}];
 assert.deepEqual(firmaSuz(f,'BATUM','hepsi',BUGUN).map(x=>x.kod),['batum']);
 assert.deepEqual(firmaSuz(f,'','acik',BUGUN).map(x=>x.kod),['aras','batum']);
 assert.deepEqual(firmaSuz(f,'','bitiyor',BUGUN).map(x=>x.kod),['batum']);
 assert.deepEqual(firmaSuz(f,'','kapali',BUGUN).map(x=>x.kod),['eski']);
 const d={ad:' Yeni Ad ',paket:'filo',arac_siniri:'80',durum:'deneme',deneme_bitis:'2027-03-01'};
 assert.deepEqual(firmaDuzenOku(form(d)),{ad:'Yeni Ad',paket:'filo',arac_siniri:80,durum:'deneme',deneme_bitis:'2027-03-01'});
 assert.match(firmaDuzenOku(form({...d,ad:' '})).hata,/FİRMA ADI/);
 assert.match(firmaDuzenOku(form({...d,arac_siniri:'0'})).hata,/ARAÇ SINIRI/);
 assert.match(firmaDuzenOku(form({...d,deneme_bitis:'yarın'})).hata,/BİTİŞ/);
 const o={tarih:BUGUN,tutar:'1500,50',para:'TRY',sure:'6ay',notu:' havale ',uzat:'1'};
 assert.deepEqual(odemeFormOku(form(o),BUGUN),{tarih:BUGUN,tutar:1500.5,para:'TRY',sure:'6ay',notu:'havale',uzat:true});
 assert.match(odemeFormOku(form({...o,tarih:'2026-12-30'}),BUGUN).hata,/İLERİ TARİH/);
 assert.match(odemeFormOku(form({...o,tutar:'0'}),BUGUN).hata,/TUTAR/);
 assert.match(odemeFormOku(form({...o,para:'GBP'}),BUGUN).hata,/PARA BİRİMİ/);
 assert.deepEqual(toplamlar([{para:'EUR',tutar:250},{para:'EUR',tutar:'50.5'},{para:'TRY',tutar:1000}]),{EUR:300.5,TRY:1000});
 assert.equal(toplamYaz({EUR:3250,TRY:1500.5}),'3.250 € + 1.500,50 ₺');assert.equal(toplamYaz({}),'—');assert.equal(paraYaz(50),'50 €');
});
