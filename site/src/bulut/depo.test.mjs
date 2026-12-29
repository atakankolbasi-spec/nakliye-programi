import test from 'node:test';
import assert from 'node:assert/strict';
import { ANA, parcala, topla, fark, alanAdi } from './depo.js';
import { seed } from '../../../src/data.js';

const satirlar = (m) => [...m].map(([k, v]) => { const i = k.indexOf('|'); return { alan: k.slice(0, i), kayit: k.slice(i + 1), veri: JSON.parse(v) }; });
const ornek = () => ({
  [ANA]: JSON.stringify(seed('demo-a')),
  [ANA + '.mrn']: JSON.stringify([{ number: '24TR0000000000000001', kind: 'T1', events: [] }]),
  [ANA + '.v5']: JSON.stringify({ rows: [{ id: 'r1', type: 'border' }], note: 'x' }),
  [ANA + '.trial.t1']: JSON.stringify({ pallets: 3 }),
  [ANA + '.watchId']: 'duz-metin-kimlik',
});

test('örnek firma kaydı parçalanıp toplanınca aynen geri gelir', () => {
  const b = ornek(), geri = topla(satirlar(parcala(b)));
  assert.deepEqual(Object.keys(geri).sort(), Object.keys(b).sort());
  for (const k of Object.keys(b)) {
    if (k === ANA + '.watchId') assert.equal(geri[k], b[k]);
    else assert.deepEqual(JSON.parse(geri[k]), JSON.parse(b[k]), k);
  }
});

test('her sipariş ayrı satırdır; sıra ayrı tutulur', () => {
  const m = parcala(ornek()), d = seed('demo-a');
  assert.equal([...m.keys()].filter((k) => k.startsWith('ana/orders|') && !k.includes('#')).length, d.orders.length);
  assert.deepEqual(JSON.parse(m.get('ana/orders|#sira')), d.orders.map((o) => String(o.id)));
  assert.ok(m.has('ana/activity|#tum'), 'kimliksiz liste tek satır');
  assert.ok(m.has('ana/expenses|#sira'), 'boş liste de liste olarak kalır');
  assert.deepEqual(JSON.parse(m.get('ana|#tum')), { version: d.version, companyId: d.companyId });
});

test('tek sipariş değişince yalnızca o satır gönderilir', () => {
  const b = ornek(), once = parcala(b), d = JSON.parse(b[ANA]);
  d.orders[2].weight = 12345;
  const f = fark(once, parcala({ ...b, [ANA]: JSON.stringify(d) }), new Map([['ana/orders|' + d.orders[2].id, 7]]));
  assert.equal(f.length, 1);
  assert.deepEqual({ alan: f[0].alan, kayit: f[0].kayit, surum: f[0].surum }, { alan: 'ana/orders', kayit: String(d.orders[2].id), surum: 7 });
  assert.equal(f[0].veri.weight, 12345);
});

test('yeni sipariş: yeni satır ve sıra satırı gider; sürüm 0', () => {
  const b = ornek(), d = JSON.parse(b[ANA]);
  d.orders.push({ id: 'o-yeni', code: 'S-99' });
  const f = fark(parcala(b), parcala({ ...b, [ANA]: JSON.stringify(d) }));
  assert.deepEqual(f.map((x) => x.alan + '|' + x.kayit).sort(), ['ana/orders|#sira', 'ana/orders|o-yeni']);
  assert.ok(f.every((x) => x.surum === 0));
});

test('listeden çıkan kayıt silme olarak gider', () => {
  const b = ornek(), d = JSON.parse(b[ANA]), silinen = d.customers.pop();
  const f = fark(parcala(b), parcala({ ...b, [ANA]: JSON.stringify(d) }));
  assert.equal(f.find((x) => x.kayit === String(silinen.id)).veri, null);
});

test('değişiklik yoksa fark boştur', () => {
  // Örnek veri içinde üretim anı (milisaniye) var; iki ayrı üretim farklı çıkabildiği için tek örnek kopyalanır.
  const bellek = ornek();
  assert.deepEqual(fark(parcala(bellek), parcala({ ...bellek })), []);
});

test('başkasının eklediği kayıt sırada yoksa sona eklenir, kaybolmaz', () => {
  const geri = topla([
    { alan: 'ana', kayit: '#tum', veri: { version: 1 } },
    { alan: 'ana/orders', kayit: '#sira', veri: ['a', 'b', 'yok'] },
    { alan: 'ana/orders', kayit: 'b', veri: { id: 'b' } },
    { alan: 'ana/orders', kayit: 'a', veri: { id: 'a' } },
    { alan: 'ana/orders', kayit: 'c', veri: { id: 'c' } },
  ]);
  assert.deepEqual(JSON.parse(geri[ANA]).orders.map((o) => o.id), ['a', 'b', 'c']);
});

test('görülmeyen liste (yetki yok) hiç yokmuş gibi toplanır', () => {
  const geri = topla([{ alan: 'ana', kayit: '#tum', veri: { version: 1 } }, { alan: 'ana/branches', kayit: '#sira', veri: [] }]);
  assert.deepEqual(JSON.parse(geri[ANA]), { version: 1, branches: [] });
});

test('aynı kimlik iki kez geçen ya da kimliksiz liste tek satır saklanır', () => {
  const m = parcala({ [ANA + '.x']: JSON.stringify([{ id: 1 }, { id: 1 }]), [ANA + '.y']: JSON.stringify([1, 2]) });
  assert.deepEqual([...m.keys()].sort(), ['x|#tum', 'y|#tum']);
});

test('alan dışı anahtar ve ayırıcı içeren ad reddedilir', () => {
  assert.throws(() => alanAdi('baska.anahtar'));
  assert.throws(() => parcala({ [ANA + '.a|b']: '1' }));
  assert.throws(() => parcala({ [ANA]: JSON.stringify({ 'a/b': [] }) }));
  assert.throws(() => parcala({ [ANA + '.demo/x']: '[]' }));
});
