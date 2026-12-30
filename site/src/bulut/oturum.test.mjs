import test from 'node:test';
import assert from 'node:assert/strict';
import { ANA } from './depo.js';
import { depoBagla, MESAJ } from './oturum.js';

// Sunucunun küçük taklidi: depo_yaz kurallarının aynısı (sürüm denetimi, toplu ret).
function sunucu(yazilan = ['ana', 'ana/orders', 'ana/customers', 'ana/activity', 'ana/branches', 'ana/trips', 'mrn', 'trial.*'], acik = true) {
  // Firma açılırken sunucunun hazırladığı ilk satırlar.
  const satir = new Map([
    ['ana|#tum', { veri: JSON.stringify({ version: 1, companyId: 'demo-a' }), surum: 1 }],
    ['ana/branches|#sira', { veri: '["b1"]', surum: 1 }],
    ['ana/branches|b1', { veri: JSON.stringify({ id: 'b1', name: 'MERKEZ', city: 'MERKEZ', archived: false }), surum: 1 }],
  ]), cagrilar = [];
  const cagir = async (islev, govde) => {
    cagrilar.push([islev, govde]);
    if (islev === 'depo_durum') return { firma: { ad: 'ARAS', kod: 'aras', acik }, uye: { rol: 'personel' }, okunan: yazilan, yazilan };
    if (islev === 'depo_oku') return [...satir].map(([k, v]) => ({ alan: k.split('|')[0], kayit: k.split('|')[1], veri: JSON.parse(v.veri), surum: v.surum }));
    const d = govde.p_degisiklikler, cakisma = [];
    for (const x of d) if (x.kayit !== '#sira' && x.alan !== 'ana/activity' && (satir.get(x.alan + '|' + x.kayit)?.surum ?? 0) !== x.surum) cakisma.push({ alan: x.alan, kayit: x.kayit });
    if (cakisma.length) return { cakisma };
    return { surumler: d.map((x) => {
      const k = x.alan + '|' + x.kayit;
      if (x.veri === null) { satir.delete(k); return { alan: x.alan, kayit: x.kayit, surum: 0 }; }
      const surum = (satir.get(k)?.surum ?? 0) + 1; satir.set(k, { veri: JSON.stringify(x.veri), surum });
      return { alan: x.alan, kayit: x.kayit, surum };
    }) };
  };
  return { cagir, satir, yazmalar: () => cagrilar.filter((c) => c[0] === 'depo_yaz').map((c) => c[1].p_degisiklikler) };
}
const ana = (o) => JSON.parse(o.oku(ANA));
const anaYaz = (o, degistir) => { const d = ana(o); degistir(d); o.yaz(ANA, JSON.stringify(d)); return o.bitir(); };

test('boş firmada program boş listelerle açılır ve hiçbir şey göndermez', async () => {
  const s = sunucu(), o = await depoBagla(s.cagir);
  assert.deepEqual(ana(o).orders, []);
  assert.deepEqual(ana(o).trips, []);
  assert.equal(s.yazmalar().length, 0);
});

test('yeni sipariş yalnızca kendi satırını ve sırayı gönderir; yeniden açınca geri gelir', async () => {
  const s = sunucu(), o = await depoBagla(s.cagir);
  await anaYaz(o, (d) => d.orders.push({ id: 'o1', code: 'S-1' }));
  assert.deepEqual(s.yazmalar()[0].map((x) => x.alan + '|' + x.kayit).sort(), ['ana/orders|#sira', 'ana/orders|o1']);
  await anaYaz(o, (d) => d.orders.push({ id: 'o2', code: 'S-2' }));
  assert.deepEqual(s.yazmalar()[1].map((x) => x.alan + '|' + x.kayit).sort(), ['ana/orders|#sira', 'ana/orders|o2']);
  const o2 = await depoBagla(s.cagir);
  assert.deepEqual(ana(o2).orders, [{ id: 'o1', code: 'S-1' }, { id: 'o2', code: 'S-2' }]);
  assert.deepEqual(ana(o2).branches.map((x) => x.name), ['MERKEZ']);
  await anaYaz(o2, (d) => d.branches.push({ id: 'b2', name: 'İZMİR' }));
  assert.deepEqual(ana(await depoBagla(s.cagir)).branches.map((x) => x.name), ['MERKEZ', 'İZMİR']);
});

test('iki kişi farklı siparişleri değiştirince ikisi de kaydedilir', async () => {
  const s = sunucu(), ilk = await depoBagla(s.cagir);
  await anaYaz(ilk, (d) => d.orders.push({ id: 'o1', w: 1 }, { id: 'o2', w: 1 }));
  const a = await depoBagla(s.cagir), b = await depoBagla(s.cagir);
  await anaYaz(a, (d) => { d.orders[0].w = 5; });
  await anaYaz(b, (d) => { d.orders[1].w = 9; });
  assert.equal(a.durdu, ''); assert.equal(b.durdu, '');
  assert.deepEqual(ana(await depoBagla(s.cagir)).orders, [{ id: 'o1', w: 5 }, { id: 'o2', w: 9 }]);
});

test('iki kişi aynı siparişi değiştirince ikincisi durur ve ilkinin kaydı kalır', async () => {
  const s = sunucu(), ilk = await depoBagla(s.cagir);
  await anaYaz(ilk, (d) => d.orders.push({ id: 'o1', w: 1 }));
  const a = await depoBagla(s.cagir), b = await depoBagla(s.cagir), olaylar = [];
  const b2 = await depoBagla(s.cagir, (...x) => olaylar.push(x));
  await anaYaz(a, (d) => { d.orders[0].w = 5; });
  await anaYaz(b2, (d) => { d.orders[0].w = 9; });
  assert.equal(b2.durdu, MESAJ.cakisma);
  assert.deepEqual(olaylar.at(-1), ['durdu', MESAJ.cakisma]);
  assert.throws(() => b2.yaz(ANA, '{}'), { message: MESAJ.cakisma });
  assert.equal(ana(await depoBagla(s.cagir)).orders[0].w, 5);
  assert.equal(b.durdu, '');
});

test('iki kişi aynı anda yeni sipariş eklerse ikisi de listede kalır', async () => {
  const s = sunucu(), a = await depoBagla(s.cagir), b = await depoBagla(s.cagir);
  await anaYaz(a, (d) => d.orders.push({ id: 'oa' }));
  await anaYaz(b, (d) => d.orders.push({ id: 'ob' }));
  assert.deepEqual(ana(await depoBagla(s.cagir)).orders.map((x) => x.id).sort(), ['oa', 'ob']);
});

test('yetkisi olmayan listeye yazma ekranda hata verir ve sunucuya gitmez', async () => {
  const s = sunucu(['ana/orders', 'ana/activity']), o = await depoBagla(s.cagir), once = o.oku(ANA);
  assert.throws(() => { const d = ana(o); d.vehicles.push({ id: 'v1' }); o.yaz(ANA, JSON.stringify(d)); }, { message: MESAJ.yetki });
  assert.equal(o.oku(ANA), once, 'bellek geri alınır');
  assert.equal(s.yazmalar().length, 0);
  await anaYaz(o, (d) => d.orders.push({ id: 'o1' }));
  assert.equal(s.yazmalar().length, 1);
  assert.ok(s.yazmalar()[0].every((x) => ['ana/orders', 'ana/activity'].includes(x.alan)), 'yazamadığı listeler hiç gönderilmez');
});

test('kapalı firmada hiçbir şey yazılamaz', async () => {
  const s = sunucu(undefined, false), o = await depoBagla(s.cagir);
  assert.throws(() => { const d = ana(o); d.orders.push({ id: 'o1' }); o.yaz(ANA, JSON.stringify(d)); }, { message: MESAJ.yetki });
});

test('deneme yükleme planı ve MRN listesi kendi alanına yazılır', async () => {
  const s = sunucu(), o = await depoBagla(s.cagir);
  o.yaz(ANA + '.trial.t1', JSON.stringify({ pallets: 3 }));
  o.yaz(ANA + '.mrn', JSON.stringify([{ number: 'X', kind: 'T1' }]));
  await o.bitir();
  const o2 = await depoBagla(s.cagir);
  assert.deepEqual(JSON.parse(o2.oku(ANA + '.trial.t1')), { pallets: 3 });
  assert.deepEqual(JSON.parse(o2.oku(ANA + '.mrn')), [{ number: 'X', kind: 'T1' }]);
});

test('alan dışı anahtar reddedilir, aynı değer yeniden gönderilmez', async () => {
  const s = sunucu(), o = await depoBagla(s.cagir);
  assert.throws(() => o.yaz('baska', '1'));
  assert.equal(o.oku('baska'), null);
  o.yaz(ANA, o.oku(ANA)); await o.bitir();
  assert.equal(s.yazmalar().length, 0);
});

test('bağlantı hatasında kayıt durur ve kullanıcıya bildirilir', async () => {
  const s = sunucu(); let bozuk = false;
  const o = await depoBagla(async (i, g) => { if (bozuk && i === 'depo_yaz') throw Error('ag'); return s.cagir(i, g); });
  bozuk = true;
  await anaYaz(o, (d) => d.orders.push({ id: 'o1' }));
  assert.equal(o.durdu, MESAJ.durdu);
});

test('üye olmayan giriş reddedilir', async () => {
  await assert.rejects(depoBagla(async (i) => (i === 'depo_durum' ? null : [])), { message: 'uye_degil' });
});
