import test from 'node:test';
import assert from 'node:assert/strict';
import { formOku, ozet, EKRANLAR } from './uyeler.js';

const form = (o) => { const d = new FormData(); for (const [k, v] of Object.entries(o)) for (const x of [].concat(v)) d.append(k, x); return d; };
const yeni = { kullanici_adi: ' ALİ_K ', ad_soyad: ' Ali Kaya ', sifre: 'ORNEK-SIFRE-123', rol: 'personel', ekranlar: ['siparisler', 'finans'], yazar: 'on' };

test('yeni personel formu düzeltilmiş ad ve seçilen yetkilerle okunur', () => {
  assert.deepEqual(formOku(form(yeni)), { kullanici_adi: 'ali_k', ad_soyad: 'Ali Kaya', sifre: 'ORNEK-SIFRE-123', rol: 'personel', ekranlar: ['siparisler', 'finans'], yazar: true, etkin: true });
});
test('yönetici seçilince ekran listesi boş, kayıt yetkisi açık gider', () => {
  const k = formOku(form({ ...yeni, rol: 'yonetici', yazar: [] }));
  assert.deepEqual([k.ekranlar, k.yazar], [[], true]);
});
test('eksik ve hatalı girişler açıklamalı reddedilir', () => {
  assert.match(formOku(form({ ...yeni, kullanici_adi: 'a b' })).hata, /KULLANICI ADI/);
  assert.match(formOku(form({ ...yeni, kullanici_adi: 'ab' })).hata, /KULLANICI ADI/);
  assert.match(formOku(form({ ...yeni, ad_soyad: ' ' })).hata, /AD SOYAD/);
  assert.match(formOku(form({ ...yeni, sifre: 'kisa' })).hata, /ŞİFRE/);
  assert.match(formOku(form({ ...yeni, ekranlar: [] })).hata, /EKRAN/);
  assert.match(formOku(form({ ...yeni, rol: 'surucu' })).hata, /GÖREV/);
});
test('düzenlemede şifre boş bırakılabilir, kullanıcı adı değişmez, hesap kapatılabilir', () => {
  const mevcut = { kullanici_adi: 'ali_k' };
  const k = formOku(form({ ...yeni, kullanici_adi: 'baska', sifre: '', ekranlar: [] }), mevcut);
  assert.deepEqual([k.kullanici_adi, k.sifre, k.etkin, k.hata], ['ali_k', '', false, undefined]);
  assert.match(formOku(form({ ...yeni, sifre: 'kisa', etkin: 'on' }), mevcut).hata, /ŞİFRE/);
});
test('özet satırı kimin neyi görebildiğini söyler', () => {
  assert.equal(ozet({ etkin: true, rol: 'yonetici', ekranlar: [] }), 'TÜM EKRANLAR · KAYIT GİRER');
  assert.equal(ozet({ etkin: true, rol: 'personel', ekranlar: ['siparisler', 'finans'], yazar: false }), 'SİPARİŞLER · FİNANS · YALNIZCA GÖRÜR');
  assert.equal(ozet({ etkin: false, rol: 'personel', ekranlar: [] }), 'HESAP KAPALI');
  assert.equal(Object.keys(EKRANLAR).length, 12);
});
