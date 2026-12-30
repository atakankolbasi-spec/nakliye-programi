// Program ile kayıt deposu arasındaki bağ. cagir(islev, govde) sunucu işlevini çağırır.
// Ekranlar eskisi gibi getItem/setItem kullanır; burada yalnızca değişen kayıtlar gönderilir.
import { ANA, alanAdi, parcala, topla, fark } from './depo.js';

const LISTELER = ['branches', 'routeDetails', 'expenses', 'payments', 'customers', 'carriers', 'vehicles', 'drivers', 'orders', 'trips', 'activity'];
export const MESAJ = {
  yetki: 'BU KAYIT İÇİN YETKİNİZ YOK.',
  cakisma: 'BU KAYDI AYNI ANDA BAŞKA BİRİ DEĞİŞTİRDİ. SAYFAYI YENİLEYİP TEKRAR DENEYİN.',
  durdu: 'BULUT KAYDI DURDU. SAYFAYI YENİLEYİN.',
};

export async function depoBagla(cagir, bildir = () => {}) {
  const [durum, satirlar] = await Promise.all([cagir('depo_durum'), cagir('depo_oku')]);
  if (!durum) throw Error('uye_degil');
  const yazilan = new Set(durum.yazilan);
  const yazabilir = (alan) => yazilan.has(alan) || (alan.startsWith('trial.') && yazilan.has('trial.*'));
  const surumler = new Map(satirlar.map((s) => [s.alan + '|' + s.kayit, s.surum]));
  const bellek = topla(satirlar);
  // Göremediği ya da henüz hiç yazılmamış listeler boş liste olarak açılır; ekranlar bunu bekler.
  // İlk şube (MERKEZ) ve sürüm bilgisi firma açılırken sunucuda hazırlanır.
  const ana = JSON.parse(bellek[ANA] ?? '{}');
  ana.version ??= 1;
  for (const ad of LISTELER) ana[ad] ??= [];
  bellek[ANA] = JSON.stringify(ana);
  let onceki = parcala(bellek);
  let zincir = Promise.resolve(), bekleyen = 0, durdu = '';

  function gonder() {
    bekleyen++; bildir('kaydediliyor');
    zincir = zincir.then(async () => {
      if (durdu) return;
      const simdiki = parcala(bellek), degisen = fark(onceki, simdiki, surumler);
      if (degisen.length) {
        const sonuc = await cagir('depo_yaz', { p_degisiklikler: degisen });
        if (sonuc.cakisma) throw Error('cakisma');
        for (const s of sonuc.surumler) {
          if (s.surum) surumler.set(s.alan + '|' + s.kayit, s.surum); else surumler.delete(s.alan + '|' + s.kayit);
        }
        onceki = simdiki;
      }
      bekleyen--;
      if (!bekleyen) bildir('kaydedildi');
    }).catch((e) => { durdu = e.message === 'cakisma' ? MESAJ.cakisma : MESAJ.durdu; bildir('durdu', durdu); });
    return zincir;
  }

  return {
    durum, bellek,
    get bekleyen() { return bekleyen; },
    get durdu() { return durdu; },
    bitir: () => zincir,
    oku: (k) => (Object.hasOwn(bellek, k) ? bellek[k] : null),
    yaz(k, v) {
      if (durdu) throw Error(durdu);
      if (bellek[k] === v) return;
      const eski = bellek[k];
      bellek[k] = v;
      let degisen;
      try { alanAdi(k); degisen = fark(onceki, parcala(bellek), surumler); } catch (e) { if (eski === undefined) delete bellek[k]; else bellek[k] = eski; throw e; }
      if (!durum.firma.acik || degisen.some((d) => !yazabilir(d.alan))) {
        if (eski === undefined) delete bellek[k]; else bellek[k] = eski;
        throw Error(MESAJ.yetki);
      }
      gonder();
    },
  };
}
