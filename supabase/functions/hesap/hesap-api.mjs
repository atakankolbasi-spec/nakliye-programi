// Hesap açma işlevi. Giriş hesabını yalnızca sunucu açabilir; kimin açabileceğine veritabanı karar verir:
// her adım çağıranın kendi oturumuyla denetlenir, sunucu anahtarı yalnızca hesabı açıp şifre koymak için kullanılır.
const AD = /^[a-z0-9_]{3,30}$/, KOD = /^[a-z0-9]{3,20}$/;
const sifreUygun = (s) => typeof s === 'string' && s.trim().length >= 12 && new TextEncoder().encode(s).length <= 72;
const metin = (s, en, cok) => typeof s === 'string' && s.trim().length >= en && s.trim().length <= cok;

export async function handle(req, base, secret, origin = '*') {
  const h = { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Headers': 'authorization,apikey,content-type', 'Cache-Control': 'no-store', Vary: 'Origin' };
  const reply = (obj, status = 200) => Response.json(obj, { status, headers: h });
  if (req.method === 'OPTIONS') return new Response(null, { headers: h });
  const auth = req.headers.get('authorization');
  if (req.method !== 'POST' || !auth?.startsWith('Bearer ')) return reply({ hata: 'giris' }, 401);
  async function call(path, method, body, bearer) {
    const r = await fetch(base + path, { method, headers: { apikey: secret, Authorization: bearer, 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body), redirect: 'error' });
    if (!r.ok) throw Error(String(r.status));
    return r.status === 204 ? null : r.json();
  }
  const ben = (path, method = 'GET', body) => call(path, method, body, auth);
  const sunucu = (path, method, body) => call(path, method, body, 'Bearer ' + secret);
  // Hesabı açar, verilen bağlama adımı başarısız olursa açtığı hesabı geri siler.
  async function hesapAc(eposta, sifre, bagla) {
    let yeni;
    try { yeni = await sunucu('/auth/v1/admin/users', 'POST', { email: eposta, email_confirm: true, password: sifre }); } catch { return reply({ hata: 'zaten_var' }, 409); }
    try { await bagla(yeni.id); } catch {
      try { await sunucu('/auth/v1/admin/users/' + yeni.id, 'DELETE'); } catch { /* geride bağsız hesap kalır; giriş yapamaz */ }
      return reply({ hata: 'reddedildi' }, 400);
    }
    return reply({ tamam: true });
  }
  try {
    const g = await req.json();
    if (!g || typeof g !== 'object') return reply({ hata: 'gecersiz' }, 400);
    if (g.islem === 'firma_ac') {
      if (await ben('/rest/v1/rpc/platformdayim', 'POST', {}) !== true) return reply({ hata: 'yetki' }, 403);
      if (!KOD.test(g.kod ?? '') || !AD.test(g.kullanici_adi ?? '') || !metin(g.ad, 2, 120) || !metin(g.ad_soyad, 2, 120) || !sifreUygun(g.sifre)
        || !['baslangic', 'standart', 'filo', 'kurumsal'].includes(g.paket) || !Number.isInteger(g.arac_siniri) || !Number.isInteger(g.deneme_gun)) return reply({ hata: 'gecersiz' }, 400);
      return hesapAc(g.kod + '.' + g.kullanici_adi + '@example.com', g.sifre, (id) => ben('/rest/v1/rpc/platform_firma_ac', 'POST',
        { p_kod: g.kod, p_ad: g.ad.trim(), p_paket: g.paket, p_arac_siniri: g.arac_siniri, p_deneme_gun: g.deneme_gun, p_yonetici: id, p_kullanici_adi: g.kullanici_adi, p_ad_soyad: g.ad_soyad.trim() }));
    }
    const durum = await ben('/rest/v1/rpc/depo_durum', 'POST', {});
    if (durum?.uye?.rol !== 'yonetici' || !KOD.test(durum.firma?.kod ?? '')) return reply({ hata: 'yetki' }, 403);
    if (g.islem === 'uye_ekle') {
      if (!AD.test(g.kullanici_adi ?? '') || !metin(g.ad_soyad, 2, 120) || !sifreUygun(g.sifre) || !['yonetici', 'personel'].includes(g.rol)
        || !Array.isArray(g.ekranlar) || !g.ekranlar.every((e) => typeof e === 'string') || typeof g.yazar !== 'boolean') return reply({ hata: 'gecersiz' }, 400);
      return hesapAc(durum.firma.kod + '.' + g.kullanici_adi + '@example.com', g.sifre, (id) => ben('/rest/v1/rpc/uye_ekle', 'POST',
        { p_kullanici: id, p_kullanici_adi: g.kullanici_adi, p_ad_soyad: g.ad_soyad.trim(), p_rol: g.rol, p_ekranlar: g.ekranlar, p_yazar: g.yazar }));
    }
    if (g.islem === 'sifre') {
      if (!AD.test(g.kullanici_adi ?? '') || !sifreUygun(g.sifre)) return reply({ hata: 'gecersiz' }, 400);
      // Yönetici yalnızca kendi firmasının üyelerini görür; başka firmanın kullanıcısı burada bulunmaz.
      const [uye] = await ben('/rest/v1/uyeler?select=kullanici_id&kullanici_adi=eq.' + g.kullanici_adi);
      if (!uye) return reply({ hata: 'bulunamadi' }, 404);
      await sunucu('/auth/v1/admin/users/' + uye.kullanici_id, 'PUT', { password: g.sifre });
      return reply({ tamam: true });
    }
    return reply({ hata: 'gecersiz' }, 400);
  } catch { return reply({ hata: 'reddedildi' }, 400); }
}
