# Nakliye Yönetim Programı — İlk Sürüm Tasarımı

Tarih: 26.12.2026 · Çalışma adı: "ÜRÜN ADI" (gerçek ad sonra konacak)

## 1. Amaç

Nakliye firmalarına aylık abonelikle satılacak, internetten çalışan bir sefer ve filo
yönetim programı. Firma kendi hesabını açar, yalnızca kendi verisini görür.

Hedef müşteri (üçü birden, baştan):
- Küçük ve orta filo, yurtiçi ağırlıklı (5–50 araç).
- Uluslararası / transit taşıma yapan firmalar.
- Öz malı aracı olmayan, yükü tedarikçi araçlara veren organizatörler.

Başarı ölçüsü: bir nakliyeci deneme hesabı açıp 10 dakika içinde ilk müşterisini, aracını,
sürücüsünü ve seferini girebilmeli; seferin kârını ve ayın özetini görebilmeli.

## 2. Kapsam

### İlk sürümde var
1. **Firma hesabı:** kayıt, giriş, şifre sıfırlama, 14 gün deneme, firma bilgileri.
2. **Kullanıcılar ve roller:** Yönetici (her şey), Operasyon (sefer, cari, filo, sürücü; para
   görür), Görüntüleyici (yalnızca okur). Yönetici e-posta ile kullanıcı davet eder.
3. **Cariler:** müşteri ve tedarikçi aynı listede (tür: müşteri / tedarikçi / ikisi de),
   vergi bilgisi, iletişim, kayıtlı adresler.
4. **Filo:** çekici ve dorse kartları (plaka, tür, marka-model, durum: müsait / seferde /
   bakımda). "Seferde" durumu açık sefere göre otomatik.
5. **Sürücüler:** kart (ad, telefon, TC/ehliyet no isteğe bağlı), durum: müsait / seferde.
6. **Seferler:**
   - Tür: yurtiçi / yurtdışı / transit. Yük: komple / parsiyel.
   - Duraklar: en az bir yükleme ve bir teslim; parsiyelde çok durak (sıra, adres, tarih).
   - Araç kaynağı: öz mal (çekici + dorse + sürücü seçilir) **ya da** tedarikçi aracı
     (tedarikçi cari + plaka + sürücü adı elle + alış navlunu).
   - Para: satış navlunu, alış navlunu (tedarikçide), masraf kalemleri (yakıt, yol/köprü,
     sürücü, diğer), vade günü. Para birimi TL / EUR / USD; **her seferin tek para birimi
     vardır**, kâr = satış − alış − masraflar, o para biriminde gösterilir.
   - Durum: Planlandı → Yüklendi → Yolda → Teslim edildi → Fatura bekliyor → Kapandı.
     Geri alınabilir; her değişiklik kim/ne zaman kaydedilir.
   - Liste: arama (sefer no, plaka, müşteri), dönem, tür ve durum filtresi, sayfalama.
   - Sefer no firma bazında sıralı: S-0001, S-0002…
7. **Ana pano:** dönem filtresi (bugün / hafta / ay / yıl / özel), tür, sürücü, araç filtresi;
   toplam gelir, gider, net kâr, km başına gelir; gelir-gider çizgisi, en yoğun güzergâhlar,
   gider dağılımı, en çok çalışılan müşteriler; güncel seferler tablosu.
   Toplamlar TL'dir: dövizli sefer, sefere girilen **kur** ile TL'ye çevrilir (kur seferde
   elle girilir; otomatik kur çekme yok).
8. **Excel ve PDF:** sefer listesi, cari, filo, sürücü listeleri; ekrandaki filtreyle.
9. **Tanıtım sitesi:** açılış (3B tır sahnesi burada), özellikler, paketler, SSS, demo talep
   formu, yasal sayfa yer tutucuları. Paket fiyatları ve sınırları **yer tutucu**; kullanıcı
   sonra belirler. Ödeme alınmaz: deneme bitince hesap "salt okunur" olur, "bizi arayın" yazar.
10. **Dil:** Türkçe. Metinler tek dosyada toplanır ki İngilizce sonradan eklenebilsin.

### İkinci aşama (şimdi yapılmayacak)
Belgeler ve bitiş hatırlatmaları, gümrük/transit belge takibi, hakediş, ayrıntılı raporlar,
tahsilat takvimi, müşteri takip linki, sürücü telefon ekranı, bildirim e-postaları, İngilizce.

### En son (kullanıcının anlaşması gerekir)
Kartla ödeme, canlı GPS, e-fatura, U-ETDS, mağazada mobil uygulama.

### Olmaması gerekenler
- Bir firmanın verisi başka firmaya asla görünmemeli. Bu, ekranda değil veritabanında kilitlenir.
- TraxOps'un adı, yazıları, görselleri, renk kimliği kopyalanmaz.
- Kullanıcının PCS TRANSİT YYS deposuna ve Supabase projesine dokunulmaz.
- Silme kalıcı olmaz: kayıtlar "silindi" işaretlenir, yönetici geri alabilir.

## 3. Görünüm (onaylandı)

Onaylanan örnekler: `docs/tasarim/ana-pano.png`, `docs/tasarim/sefer-listesi.png`
(kaynakları aynı klasörde `.html` + `v2.css`).

- Siyah zemin, altın ana vurgu; yardımcı renkler yeşil (gelir), kırmızı (gider), mavi, mor, turuncu.
- Üst menü: Ana Pano, Seferler, Cariler, Filo, Sürücüler, Raporlar (ilk sürümde Raporlar yok,
  menüde "yakında"). Sağda firma adı, kullanıcı, tema, dil, bildirim.
- Yoğun, veri dolu ekranlar: filtre çubuğu, renkli gösterge kutuları, grafikler, dolu tablo,
  sol kenarı renkli durum etiketleri, satır işlem düğmeleri.
- Cariler, filo, sürücüler ve sefer formu aynı çizgide yapılır; her yeni ekran önce ekran
  görüntüsüyle kullanıcıya gösterilir.
- Hedef ekran masaüstü (1280+); telefonda bozulmadan okunur olması yeterli.

## 4. Nasıl yapılacak

### Düşünülen yollar
1. **Tarayıcıda çalışan uygulama + Supabase (seçildi).** Kullanıcının PCS programındaki düzenle
   aynı; ücretsiz başlar, sunucu bakımı yok, firma ayrımı veritabanı kurallarıyla yapılır.
2. Kendi sunucusu olan uygulama (Node/Django + Postgres). Daha esnek ama baştan aylık masraf
   ve bakım; kullanıcı yazılımcı değil. Elendi.
3. Hazır açık kaynak TMS/ERP uyarlamak. Hızlı başlar ama tasarım ve satış hakkı kısıtlı,
   görünüm beklentisini karşılamaz. Elendi.

Kullanıcı "nasıl"ı bana bıraktı; aşağıdakiler benim kararım.

### Kararlar
- **Ön yüz:** Vite + React + TypeScript, tek sayfa uygulama. Grafikler elle SVG ya da hafif
  bir kütüphane. Excel için SheetJS, PDF için tarayıcı yazdırma düzeni ya da jsPDF.
- **Veri ve giriş:** yeni, ayrı bir Supabase projesi (Auth + Postgres). Her tabloda
  `firma_id`; satır düzeyi güvenlik (RLS) ile kullanıcı yalnızca üyesi olduğu firmanın
  satırlarını görür/yazar; rol yetkisi de RLS'te. Şema değişiklikleri `supabase/migrations`
  altında SQL dosyaları; kullanıcı bunları Supabase SQL ekranına yapıştırır (adım adım anlatılır).
- **Ana tablolar:** firmalar, firma_uyeleri (kullanıcı, rol), davetler, cariler, adresler,
  araclar (çekici/dorse), suruculer, seferler, sefer_duraklari, sefer_masraflari,
  sefer_durum_gecmisi, demo_talepleri.
- **Test:** önce test. Hesap mantığı (kâr, kur, durum geçişi) için birim testleri; ekran
  akışları için Playwright. Testler gerçek Supabase'e bağlanmadan çalışabilmeli (veri katmanı
  arkasında bellek içi sahte uygulama). RLS kuralları için ayrı SQL testleri.
- **Çalışma düzeni:** dal → PR → GitHub testleri yeşil → kullanıcı onayı → birleştirme →
  yayının doğrulanması → kısa Türkçe rapor.
- **Yayın:** depo özel olduğu için ücretsiz GitHub Pages kullanılamaz. Öneri: Cloudflare Pages
  (ücretsiz, özel depoyla çalışır). Kullanıcının hesap açması gerekir; yayın adımında anlatılır.

### Yapım sırası (her biri ayrı PR)
1. İskelet, tema, üst menü, test düzeni, sahte veriyle çalışan demo modu.
2. Supabase şeması + RLS + kayıt/giriş + firma ve roller.
3. Cariler · 4. Filo ve sürücüler · 5. Seferler (form, liste, durum) · 6. Ana pano ·
7. Excel/PDF · 8. Tanıtım sitesi ve demo formu · 9. Yayın.

## 5. Yapana bırakılanlar
Klasör düzeni, bileşen adları, grafik kütüphanesi seçimi, form doğrulama ayrıntıları,
tablo sütun genişlikleri, sayfa başına satır sayısı, sahte demo verisinin içeriği.

## 6. Denetimden sonra verilen kararlar (benim kararım, kullanıcı değiştirebilir)
- **Satıcı ekranı:** yalnızca ürün sahibinin girdiği küçük bir "Platform" ekranı: firmalar
  listesi, deneme süresini uzatma / hesabı etkinleştirme / durdurma, demo taleplerini görme.
  Firma kilidinin üstünde ayrı bir "platform yöneticisi" yetkisiyle çalışır.
- **Örnekteki düğmeler:** konum ve paylaş düğmeleri, bildirim zili, tema ve dil düğmesi ilk
  sürümde **yok** (ikinci aşama). Satır düğmeleri: görüntüle, düzenle, sil. Satır kutucukları:
  seçilenleri Excel/PDF'e aktarma ve toplu silme.
- **Pano hesabı:** sefer, **yükleme tarihine** göre döneme girer. "Planlandı" ve "İptal"
  seferler gelir/gider toplamına girmez. Duruma **İptal** eklenir (silmeden ayrı).
- **Km:** seferde isteğe bağlı "toplam km" alanı, elle girilir. Km girilmemiş seferler
  "km başına gelir" hesabına katılmaz.
- **Davet ve e-posta:** ilk sürümde yönetici bir **davet linki** üretir, kopyalayıp kendisi
  gönderir (e-posta sunucusu gerekmez). Şifre sıfırlama Supabase'in kendi e-postasıyla.
  Kendi e-posta hesabı (SMTP) yayın öncesi ayrı adım.
- **3B tır sahnesi:** hazır/lisanslı model kullanılmaz; basit şekillerden kurulmuş, hafif,
  kendi yapımımız bir tır (three.js). Yavaş cihazda durağan görsele düşer.
- **Canlı demo:** tanıtım sitesinde kayıt olmadan açılan, sahte veriyle çalışan demo; hiçbir
  şey kaydedilmez.

## 7. Parsiyel sefer (kullanıcı kararı: çok müşterili)
- Bir sefer = bir araç + bir güzergâh. Seferin altında bir ya da daha çok **yük** vardır
  (tablo: `sefer_yukleri`). Komple seferde tek yük, parsiyelde birden çok yük.
- Her yükün kendi müşterisi, yükleme ve teslim adresi/tarihi, satış navlunu, vadesi ve kısa
  yük tanımı (cins, kap, kg — isteğe bağlı) vardır. Yük durumu ayrı tutulmaz; sefer durumunu izler.
- Para birimi ve kur sefer düzeyindedir; bütün yükler seferin para birimindedir.
- Seferin satış navlunu = yüklerin toplamı. Alış navlunu ve masraflar sefer düzeyinde.
  Kâr = yük navlunları toplamı − alış − masraflar.
- Duraklar yüklerin yükleme/teslim noktalarından türetilir; ayrı durak girişi yoktur.
- Listede parsiyel sefer tek satırdır: "3 yük · 3 müşteri"; satır açılınca yükler görünür.
  "En çok çalışılan müşteriler" yük navlunlarına göre hesaplanır.

## 8. Açık konular (kullanıcıdan beklenen)
- Ürün adı ve alan adı.
- Paket fiyatları ve sınırları.
- Supabase projesi ve yayın hesabı (sırası gelince).
