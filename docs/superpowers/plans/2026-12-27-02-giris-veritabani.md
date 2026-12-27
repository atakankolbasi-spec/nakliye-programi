# Giriş, Firma ve Roller — Uygulama Planı (Parça 2)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Firma hesabı açma, giriş, şifre sıfırlama, davet linkiyle kullanıcı ekleme ve roller; firma ayrımı veritabanında kilitli.

**Architecture:** Ekranlar oturuma yalnızca `OturumKaynagi` arayüzünden ulaşır. İki uygulaması var: `bellekOturum` (testler ve geliştirme; tarayıcı belleğinde) ve `supabaseOturum` (gerçek). Veritabanı kuralları `supabase/migrations` altında SQL; yerel Postgres üzerinde Supabase taklidiyle SQL testleri. Örnek veri gezintisi `/demo` altına taşınır; `/` giriş ister.

**Tech Stack:** mevcut (Vite, React, TS, Vitest, Playwright) + `@supabase/supabase-js`, Postgres 16 (test).

**Spec:** `docs/superpowers/specs/2026-12-26-nakliye-programi-ilk-surum-design.md` (§2.1, §2.2, §4, §6 davet)

## Global Constraints

- Bir firmanın verisi başka firmaya asla görünmez; bu ekranda değil veritabanında (RLS) kilitlenir.
- Roller: `yonetici` (her şey), `operasyon` (yazar), `goruntuleyici` (yalnızca okur).
- Deneme 14 gün; bitince hesap salt okunur olur ve "bizi arayın" yazar. Ödeme alınmaz.
- Davet: yönetici **link** üretir, kendisi gönderir. E-posta gönderilmez. Link 7 gün geçerli, tek kullanımlık.
- Gizli anahtar (service_role / secret, veritabanı şifresi) depoya, sohbete, ortam değişkenine girmez. Yalnızca proje adresi ve "publishable" anahtar kullanılır.
- Testler gerçek Supabase'e bağlanmadan çalışır.
- Bütün Türkçe metinler `src/metin/tr.ts` içinde; renkler `tema.css` değişkenlerinden.
- PCS deposuna ve PCS Supabase projesine dokunulmaz.

## Review Focus

1. Firma A'nın yöneticisi, firma B'nin üyesini/davetini/firmasını okuyamaz, değiştiremez; RPC'lere başka firmanın kimliğini vererek de yapamaz.
2. Üye olmayan ya da giriş yapmamış biri hiçbir tabloyu okuyamaz; `davet_bilgisi` dışında hiçbir işlevi çağıramaz.
3. Firma yöneticisiz kalamaz (son yöneticinin rolü düşürülemez, çıkarılamaz).
4. Davet iki kez kullanılamaz; süresi dolmuş ya da iptal edilmiş davet kabul edilmez; zaten bir firmada olan kullanıcı ikinci firmaya giremez.
5. İstemci `firmalar.durum` ve `deneme_bitis` alanlarını değiştiremez (deneme süresini kendi uzatamaz).

---

### Task 1: Veritabanı şeması, kurallar ve SQL testleri

**Files:**
- Create: `supabase/test/00_supabase_taklit.sql` — `anon`, `authenticated`, `service_role` rolleri; `auth.users(id, email)`; `auth.uid()`; Supabase'in varsayılanı gibi `public` içindeki tablo ve işlevlere geniş yetki (testin gerçeğe benzemesi için); `test.giris(uuid)`, `test.cik()`, `test.esit(text, anyelement, anyelement)`, `test.hata_bekle(text, text)`.
- Create: `supabase/test/testler.sql`, `supabase/test/calistir.sh` (`PG*` ortam değişkenleriyle; taze veritabanı kurar, taklit + bütün migration'lar + testler; hata olursa çıkış kodu ≠ 0)
- Create: `supabase/migrations/0001_firma_uye_davet.sql`
- Modify: `package.json` (`"sql-test": "bash supabase/test/calistir.sh"`), `.github/workflows/ci.yml` (postgres:16 servisi + `npm run sql-test`)

**Interfaces — Produces (istemcinin kullandığı):**
- Tablolar: `firmalar(id, ad, durum firma_durumu, deneme_bitis date, olusturuldu)`, `firma_uyeleri(firma_id, kullanici_id, rol uye_rolu, ad_soyad, eposta, katildi)` (kullanıcı başına tek firma), `davetler(kod, firma_id, rol, olusturan, son_gecerlilik, kullanan, kullanildi, iptal)`.
- Yardımcılar (sonraki parçaların RLS kuralları kullanır): `firmam() uuid`, `rolum() uye_rolu`, `firma_yazilabilir() boolean`, `yazabilirim() boolean`.
- RPC: `firma_olustur(p_firma_adi text, p_ad_soyad text) uuid`, `davet_olustur(p_rol uye_rolu) → (kod, rol, son_gecerlilik)`, `davet_iptal(p_kod text)`, `davet_bilgisi(p_kod text) → (firma_adi, rol)` (anon çağırabilir), `davet_kabul(p_kod text, p_ad_soyad text) uuid`, `uye_rol_degistir(p_kullanici uuid, p_rol uye_rolu)`, `uye_cikar(p_kullanici uuid)`.
- Hata kodları (`raise exception ... using errcode`): `P0001` + mesajda sabit anahtar: `giris_gerekli`, `zaten_uye`, `yetki_yok`, `davet_gecersiz`, `son_yonetici`, `gecersiz_ad`.

- [ ] Step 1: Testleri yaz (Review Focus 1–5'in hepsi + mutlu yol: firma kur → 14 gün deneme → davet → kabul → üyeler görünür; deneme bitince `firma_yazilabilir()` yanlış; `durum='etkin'` iken doğru; görüntüleyici için `yazabilirim()` yanlış).
- [ ] Step 2: `npm run sql-test` → Expected: FAIL (tablolar yok).
- [ ] Step 3: Migration'ı yaz. Bütün tablolarda RLS açık; `anon` ve `authenticated` için önce `revoke all`, sonra yalnızca gerekenler (`select`; `firmalar` için `update(ad)`). İşlevler `security definer`, `set search_path = ''`; `revoke execute ... from public, anon`, `grant execute ... to authenticated` (yalnızca `davet_bilgisi` anon'a da açık).
- [ ] Step 4: `npm run sql-test` → Expected: bütün satırlar `ok`, çıkış 0.
- [ ] Step 5: Commit.

### Task 2: Oturum arayüzü, kurallar ve bellek uygulaması

**Files:**
- Create: `src/oturum/tipler.ts`, `src/oturum/yetki.ts` (+ `yetki.test.ts`), `src/oturum/bellek.ts` (+ `bellek.test.ts`)

**Interfaces — Produces:**
```ts
type Rol = 'yonetici' | 'operasyon' | 'goruntuleyici'
interface Kullanici { id: string; eposta: string; adSoyad: string }
interface Firma { id: string; ad: string; durum: 'deneme' | 'etkin' | 'durduruldu'; denemeBitis: string }
interface Oturum { kullanici: Kullanici; firma: Firma | null; rol: Rol | null }
interface Uye { kullaniciId: string; adSoyad: string; eposta: string; rol: Rol }
interface Davet { kod: string; rol: Rol; sonGecerlilik: string }
type HataKodu = 'gecersiz_giris' | 'eposta_kayitli' | 'zayif_sifre' | 'eposta_onayi' | 'zaten_uye'
  | 'davet_gecersiz' | 'yetki_yok' | 'son_yonetici' | 'gecersiz_ad' | 'baglanti'
class OturumHatasi extends Error { kod: HataKodu }
interface OturumKaynagi {
  mevcut(): Promise<Oturum | null>
  kayit(g: { adSoyad: string; eposta: string; sifre: string; firmaAdi?: string; davetKodu?: string }): Promise<Oturum>
  giris(eposta: string, sifre: string): Promise<Oturum>
  cikis(): Promise<void>
  sifreSifirlamaIste(eposta: string): Promise<void>
  sifreDegistir(yeni: string): Promise<void>
  firmaKur(firmaAdi: string, adSoyad: string): Promise<Oturum>
  uyeler(): Promise<Uye[]>
  rolDegistir(kullaniciId: string, rol: Rol): Promise<void>
  uyeCikar(kullaniciId: string): Promise<void>
  davetler(): Promise<Davet[]>
  davetOlustur(rol: Rol): Promise<Davet>
  davetIptal(kod: string): Promise<void>
  davetBilgisi(kod: string): Promise<{ firmaAdi: string; rol: Rol } | null>
  davetKabul(kod: string, adSoyad: string): Promise<Oturum>
}
// yetki.ts
yazabilir(rol: Rol | null): boolean            // yonetici, operasyon
yonetebilir(rol: Rol | null): boolean          // yalnızca yonetici
denemeDurumu(f: Firma, bugun: string): { kalanGun: number; saltOkunur: boolean }
sifreGecerli(s: string): boolean               // en az 8 karakter
epostaGecerli(s: string): boolean
bellekOturum(depo?: Storage, bugun?: () => string): OturumKaynagi
```
`bellekOturum` SQL ile aynı kuralları uygular (aynı hata kodları) ve durumu `depo`ya yazar (sayfa yenilenince oturum sürer). Deneme: bugün + 14 gün; bitiş günü dahil yazılabilir.

- [ ] Testler önce (kurallar + bellek akışları: kayıt, çift e-posta, yanlış şifre, davetle kayıt, son yönetici, tek kullanımlık davet, başka firmanın üyesine dokunamama) → FAIL → uygula → PASS → commit.

### Task 3: Giriş ekranları ve korumalı kabuk

**Files:**
- Create: `src/oturum/OturumBaglami.tsx` (`OturumSaglayici`, `useOturum(): { oturum, yukleniyor, kaynak, yenile() }`), `src/oturum/secim.ts` (ortama göre kaynak: `VITE_SUPABASE_URL` varsa Supabase, yoksa bellek)
- Create: `src/sayfalar/giris/{GirisKabugu,Giris,Kayit,SifremiUnuttum,SifreYenile,DavetKabul,FirmaKur}.tsx`
- Create: `src/veri/bos.ts` (`bosKaynak(oturum, bugun)`: listeler boş, firma bilgisi oturumdan)
- Modify: `src/App.tsx` (rotalar), `src/kabuk/UstMenu.tsx` (bağlantı kökü, kullanıcı menüsü, deneme rozeti), `src/kabuk/Kabuk.tsx` (demo şeridi / deneme bitti şeridi), `src/metin/tr.ts`, `src/tema/tema.css`
- Modify: `e2e/*.spec.ts` (örnek veri testleri `/demo` altına), Create: `e2e/giris.spec.ts`
- Modify: `playwright.config.ts` (`vite build --mode e2e`)

**Rotalar:** `/giris`, `/kayit`, `/sifremi-unuttum`, `/sifre-yenile`, `/davet/:kod`, `/firma-kur`, `/demo/*` (örnek veri, giriş istemez, üstte "Örnek veriyle geziyorsunuz · Hesap aç" şeridi), geri kalan her şey giriş ister (`/giris`e yönlenir, giriş sonrası istenen sayfaya döner). Girişli ama firmasız kullanıcı `/firma-kur`a gider. Girişli kullanıcı `/giris` ve `/kayit`ı açarsa `/`a döner.

- [ ] e2e önce: kayıt → panoda firma adı ve "14 gün"; çıkış → giriş; yanlış şifre mesajı; `/seferler` girişsiz → `/giris` → giriş sonrası `/seferler`; `/demo` girişsiz açılır; formlar boş/geçersizken hata gösterir. → FAIL → uygula → PASS → commit.

### Task 4: Kullanıcılar ekranı ve davet

**Files:**
- Create: `src/sayfalar/ayarlar/Kullanicilar.tsx`; Modify: `src/App.tsx`, `src/kabuk/UstMenu.tsx`, `src/metin/tr.ts`, `e2e/kullanicilar.spec.ts`

Rota `/ayarlar/kullanicilar`: üye tablosu (ad, e-posta, rol; yöneticide rol seçimi ve "çıkar"), "Davet linki oluştur" (rol seç → link + kopyala), bekleyen davetler ve iptal. Yönetici olmayan üyeleri görür ama değiştiremez; davet bölümü görünmez.

- [ ] e2e önce: yönetici davet üretir → ikinci tarayıcı bağlamı linkle kayıt olur → yönetici listede görür → rolünü değiştirir → çıkarır; son yöneticinin rolü düşürülemez (mesaj); operasyon kullanıcısı davet bölümünü görmez; kullanılmış link "geçersiz" der. → FAIL → uygula → PASS → commit.

### Task 5: Supabase uygulaması ve canlı duman testi

**Files:**
- Create: `src/oturum/supabase.ts` (`supabaseOturum(url, anahtar): OturumKaynagi`; Supabase hatalarını `HataKodu`na çevirir), `src/oturum/supabase.test.ts` (hata çevirisi için birim testi), `.env.production` (proje adresi + publishable anahtar), `canli/duman.test.ts` + `vitest.canli.config.ts` (`npm run canli`; yalnızca elle çalışır, CI'da değil)

- [ ] Hata çevirisi testi önce → uygula → `npm test`, `npm run tip`, `npm run build`.
- [ ] Kullanıcı SQL'i yapıştırdıktan sonra: `npm run canli` → iki deneme firmasıyla kayıt, davet, kabul ve firma ayrımı gerçek projede doğrulanır.

## Bu parçada yok
Platform (satıcı) ekranı, cari/filo/sefer tabloları, kendi e-posta sunucusu, hesap silme, şifre sıfırlama bağlantısının yayın adresine ayarlanması (yayın parçasında).
