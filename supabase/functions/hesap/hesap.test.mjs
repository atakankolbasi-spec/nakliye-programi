import test from 'node:test';
import assert from 'node:assert/strict';
import { handle } from './hesap-api.mjs';

const SIFRE = 'ORNEK-SIFRE-123';
// Supabase'in küçük taklidi. Oturum 'Bearer <kim>' biçiminde; sunucu anahtarı 'gizli'.
function ortam(t) {
  const kisiler = {
    ayse: { durum: { firma: { kod: 'aras' }, uye: { rol: 'yonetici' } }, gorur: { ali: 'id-ali' } },
    ali: { durum: { firma: { kod: 'aras' }, uye: { rol: 'personel' } }, gorur: { ali: 'id-ali' } },
    baran: { durum: { firma: { kod: 'batum' }, uye: { rol: 'yonetici' } }, gorur: {} },
    sahip: { platform: true, durum: null, gorur: {} },
    gezgin: { durum: null, gorur: {} },
  };
  const olay = [], hesaplar = new Set(['aras.ali@example.com']);
  let rpcHata = false;
  t.mock.method(globalThis, 'fetch', async (u, o) => {
    const yol = u.replace('https://ornek.test', ''), kim = o.headers.Authorization.replace('Bearer ', ''), govde = o.body ? JSON.parse(o.body) : undefined;
    const sunucu = kim === 'gizli', k = kisiler[kim];
    if (!sunucu && !k) return new Response('{}', { status: 401 });
    if (yol === '/rest/v1/rpc/platformdayim') return Response.json(Boolean(k.platform));
    if (yol === '/rest/v1/rpc/depo_durum') return Response.json(k.durum);
    if (yol.startsWith('/rest/v1/uyeler?')) { const ad = yol.split('kullanici_adi=eq.')[1]; return Response.json(k.gorur[ad] ? [{ kullanici_id: k.gorur[ad] }] : []); }
    if (yol === '/auth/v1/admin/users' && o.method === 'POST') {
      if (!sunucu) return new Response('{}', { status: 403 });
      if (hesaplar.has(govde.email)) return new Response('{}', { status: 422 });
      hesaplar.add(govde.email); olay.push(['hesap', govde.email]); return Response.json({ id: 'id-' + govde.email });
    }
    if (yol.startsWith('/auth/v1/admin/users/')) {
      if (!sunucu) return new Response('{}', { status: 403 });
      const id = yol.split('/').at(-1);
      if (o.method === 'DELETE') { hesaplar.delete(id.replace('id-', '')); olay.push(['sil', id]); return new Response(null, { status: 204 }); }
      olay.push(['sifre', id]); return Response.json({});
    }
    if (yol === '/rest/v1/rpc/uye_ekle' || yol === '/rest/v1/rpc/platform_firma_ac') {
      if (sunucu) throw Error('bağlama sunucu anahtarıyla yapılmamalı');
      if (rpcHata) return new Response('{}', { status: 400 });
      olay.push([yol.split('/').at(-1), kim, govde]); return yol.endsWith('uye_ekle') ? new Response(null, { status: 204 }) : Response.json('firma-id');
    }
    throw Error('beklenmeyen çağrı ' + yol);
  });
  const cagir = (kim, govde, method = 'POST') => handle(new Request('https://ornek.test/f', { method, headers: kim ? { Authorization: 'Bearer ' + kim } : {}, body: method === 'POST' ? JSON.stringify(govde) : undefined }), 'https://ornek.test', 'gizli', 'https://site.test');
  return { cagir, olay, hesaplar, rpcBoz: () => { rpcHata = true; } };
}
const yeni = { islem: 'uye_ekle', kullanici_adi: 'zeynep', ad_soyad: 'Zeynep Kaya', sifre: SIFRE, rol: 'personel', ekranlar: ['siparisler'], yazar: true };

test('girişsiz ve yanlış yöntemle çağrı reddedilir', async (t) => {
  const o = ortam(t);
  assert.equal((await o.cagir(null, yeni)).status, 401);
  assert.equal((await o.cagir('ayse', null, 'GET')).status, 401);
  assert.equal((await o.cagir('kimse', yeni)).status, 400);
  assert.deepEqual(o.olay, []);
});

test('yönetici personel hesabı açar: adres firma koduyla kurulur, bağlama yöneticinin oturumuyla yapılır', async (t) => {
  const o = ortam(t), r = await o.cagir('ayse', yeni);
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('access-control-allow-origin'), 'https://site.test');
  assert.deepEqual(o.olay[0], ['hesap', 'aras.zeynep@example.com']);
  assert.deepEqual(o.olay[1], ['uye_ekle', 'ayse', { p_kullanici: 'id-aras.zeynep@example.com', p_kullanici_adi: 'zeynep', p_ad_soyad: 'Zeynep Kaya', p_rol: 'personel', p_ekranlar: ['siparisler'], p_yazar: true }]);
});

test('personel, firmasız kişi ve platform sahibi personel açamaz', async (t) => {
  const o = ortam(t);
  for (const kim of ['ali', 'gezgin', 'sahip']) assert.equal((await o.cagir(kim, yeni)).status, 403, kim);
  assert.deepEqual(o.olay, []);
});

test('başka firmanın yöneticisi kendi koduyla açar; Aras adına açamaz', async (t) => {
  const o = ortam(t);
  await o.cagir('baran', { ...yeni, kod: 'aras', firma: 'aras' });
  assert.deepEqual(o.olay[0], ['hesap', 'batum.zeynep@example.com']);
});

test('geçersiz ad, kısa şifre, sürücü rolü ve bozuk ekran listesi hesap açmadan reddedilir', async (t) => {
  const o = ortam(t);
  for (const d of [{ kullanici_adi: 'Z Y' }, { kullanici_adi: 'a.b@c' }, { sifre: 'kisa' }, { sifre: 'x'.repeat(80) }, { rol: 'surucu' }, { rol: 'platform' }, { ekranlar: 'hepsi' }, { ekranlar: [1] }, { yazar: 'evet' }, { ad_soyad: ' ' }])
    assert.equal((await o.cagir('ayse', { ...yeni, ...d })).status, 400, JSON.stringify(d));
  assert.deepEqual(o.olay, []);
});

test('aynı kullanıcı adı ikinci kez açılamaz', async (t) => {
  const o = ortam(t);
  assert.equal((await o.cagir('ayse', { ...yeni, kullanici_adi: 'ali' })).status, 409);
  assert.deepEqual(o.olay, []);
});

test('veritabanı bağlamayı reddederse açılan hesap geri silinir', async (t) => {
  const o = ortam(t); o.rpcBoz();
  assert.equal((await o.cagir('ayse', yeni)).status, 400);
  assert.deepEqual(o.olay.map((x) => x[0]), ['hesap', 'sil']);
  assert.ok(!o.hesaplar.has('aras.zeynep@example.com'));
});

test('yönetici kendi personelinin şifresini değiştirir; başka firmanınkini bulamaz', async (t) => {
  const o = ortam(t);
  assert.equal((await o.cagir('ayse', { islem: 'sifre', kullanici_adi: 'ali', sifre: SIFRE })).status, 200);
  assert.deepEqual(o.olay, [['sifre', 'id-ali']]);
  assert.equal((await o.cagir('baran', { islem: 'sifre', kullanici_adi: 'ali', sifre: SIFRE })).status, 404);
  assert.equal((await o.cagir('ali', { islem: 'sifre', kullanici_adi: 'ali', sifre: SIFRE })).status, 403);
  assert.equal((await o.cagir('ayse', { islem: 'sifre', kullanici_adi: 'ali', sifre: 'kisa' })).status, 400);
  assert.equal(o.olay.length, 1);
});

test('yalnızca platform sahibi firma açar', async (t) => {
  const o = ortam(t), firma = { islem: 'firma_ac', kod: 'cinar', ad: 'Çınar Lojistik', paket: 'standart', arac_siniri: 15, deneme_gun: 14, kullanici_adi: 'cem', ad_soyad: 'Cem Çınar', sifre: SIFRE };
  assert.equal((await o.cagir('ayse', firma)).status, 403);
  assert.equal((await o.cagir('gezgin', firma)).status, 403);
  assert.equal((await o.cagir('sahip', { ...firma, kod: 'Ç1' })).status, 400);
  assert.equal((await o.cagir('sahip', { ...firma, paket: 'bedava' })).status, 400);
  assert.deepEqual(o.olay, []);
  assert.equal((await o.cagir('sahip', firma)).status, 200);
  assert.deepEqual(o.olay[0], ['hesap', 'cinar.cem@example.com']);
  assert.equal(o.olay[1][0], 'platform_firma_ac'); assert.equal(o.olay[1][1], 'sahip');
  assert.equal(o.olay[1][2].p_yonetici, 'id-cinar.cem@example.com');
});

test('bilinmeyen işlem reddedilir', async (t) => {
  const o = ortam(t);
  assert.equal((await o.cagir('ayse', { islem: 'hepsini_sil' })).status, 400);
});
