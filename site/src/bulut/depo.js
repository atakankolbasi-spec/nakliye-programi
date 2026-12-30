// Tarayıcıdaki kayıtları (anahtar → JSON metni) sunucudaki tek tek satırlara çevirir ve geri toplar.
// Her satır: alan (hangi liste) + kayit (listenin hangi kaydı) + veri. Böylece iki kişi aynı anda
// farklı kayıtlarda çalışabilir; yalnızca aynı kaydı değiştirenler çakışır.
export const ANA = 'nakliye.preview.v1';
const SIRA = '#sira', TUM = '#tum';

const kimlikli = (liste) => Array.isArray(liste) && liste.length > 0 &&
  liste.every((x) => x && typeof x === 'object' && !Array.isArray(x) && ['string', 'number'].includes(typeof x.id) && String(x.id) !== '' && !String(x.id).startsWith('#')) &&
  new Set(liste.map((x) => String(x.id))).size === liste.length;

// Anahtar adından alan adı: ana kayıt 'ana', diğerleri son eki (v5, mrn, trial.X ...).
export function alanAdi(anahtar) {
  if (anahtar === ANA) return 'ana';
  if (anahtar.startsWith(ANA + '.')) return anahtar.slice(ANA.length + 1);
  throw Error('KAYIT ALANI GEÇERSİZ.');
}
const anahtarAdi = (alan) => (alan === 'ana' ? ANA : ANA + '.' + alan);

function listeSatirlari(alan, liste, cikti) {
  if (kimlikli(liste) || liste.length === 0) {
    cikti.set(alan + '|' + SIRA, JSON.stringify(liste.map((x) => String(x.id))));
    for (const x of liste) cikti.set(alan + '|' + x.id, JSON.stringify(x));
  } else cikti.set(alan + '|' + TUM, JSON.stringify(liste));
}

// bellek: {anahtar: JSON metni}. Dönen: Map('alan|kayit' → JSON metni).
export function parcala(bellek) {
  const cikti = new Map();
  for (const [anahtar, metin] of Object.entries(bellek)) {
    const alan = alanAdi(anahtar);
    if (alan.includes('|') || alan.includes('/')) throw Error('KAYIT ALANI GEÇERSİZ.');
    let deger;
    try { deger = JSON.parse(metin); } catch { deger = undefined; }
    if (Array.isArray(deger)) listeSatirlari(alan, deger, cikti);
    else if (alan === 'ana' && deger && typeof deger === 'object') {
      const duz = {};
      for (const [ad, v] of Object.entries(deger)) {
        if (ad.includes('|') || ad.includes('/')) throw Error('KAYIT ALANI GEÇERSİZ.');
        if (Array.isArray(v)) listeSatirlari('ana/' + ad, v, cikti); else duz[ad] = v;
      }
      cikti.set('ana|' + TUM, JSON.stringify(duz));
    } else cikti.set(alan + '|' + TUM, deger === undefined ? JSON.stringify({ '#ham': metin }) : JSON.stringify(deger));
  }
  return cikti;
}

// satirlar: [{alan, kayit, veri}] (veri: çözülmüş JSON). Dönen: {anahtar: JSON metni}.
export function topla(satirlar) {
  const alanlar = new Map();
  for (const s of satirlar) {
    if (!alanlar.has(s.alan)) alanlar.set(s.alan, new Map());
    alanlar.get(s.alan).set(String(s.kayit), s.veri);
  }
  const liste = (kayitlar) => {
    if (kayitlar.has(TUM)) return kayitlar.get(TUM);
    const sira = Array.isArray(kayitlar.get(SIRA)) ? kayitlar.get(SIRA).map(String) : [];
    const gorulen = new Set(), sonuc = [];
    for (const id of sira) if (kayitlar.has(id) && !gorulen.has(id)) { gorulen.add(id); sonuc.push(kayitlar.get(id)); }
    for (const [id, v] of kayitlar) if (!id.startsWith('#') && !gorulen.has(id)) sonuc.push(v);
    return sonuc;
  };
  const bellek = {};
  const ana = { ...(alanlar.get('ana')?.get(TUM) ?? {}) };
  let anaVar = alanlar.has('ana');
  for (const [alan, kayitlar] of alanlar) {
    if (alan === 'ana') continue;
    if (alan.startsWith('ana/')) { ana[alan.slice(4)] = liste(kayitlar); anaVar = true; continue; }
    const tek = kayitlar.size === 1 && kayitlar.has(TUM) ? kayitlar.get(TUM) : liste(kayitlar);
    bellek[anahtarAdi(alan)] = tek && typeof tek === 'object' && !Array.isArray(tek) && Object.hasOwn(tek, '#ham') ? tek['#ham'] : JSON.stringify(tek);
  }
  if (anaVar) bellek[ANA] = JSON.stringify(ana);
  return bellek;
}

// İki parçalanmış durum arasındaki fark: sunucuya gidecek değişiklikler.
// surumler: Map('alan|kayit' → sunucudaki sürüm). veri null ise kayıt silinir.
export function fark(onceki, simdiki, surumler = new Map()) {
  const degisiklikler = [];
  const ekle = (k, veri) => {
    const i = k.indexOf('|');
    degisiklikler.push({ alan: k.slice(0, i), kayit: k.slice(i + 1), surum: surumler.get(k) ?? 0, veri });
  };
  for (const [k, v] of simdiki) if (onceki.get(k) !== v) ekle(k, JSON.parse(v));
  for (const k of onceki.keys()) if (!simdiki.has(k)) ekle(k, null);
  return degisiklikler;
}
