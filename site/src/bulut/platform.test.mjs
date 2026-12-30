import test from 'node:test';
import assert from 'node:assert/strict';
import {firmaDurum,sureUyari,uzat,firmaFormOku,SURELER} from './platform.js';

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
