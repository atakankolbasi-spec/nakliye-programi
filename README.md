# NAKLİYE PROGRAMI · SÜRÜM 7

Bu dal kaynak kopyasıdır. Gönderim yayın başlatmaz. Canlı ayarlar, hesap bilgileri, gerçek kayıtlar ve gizli anahtarlar dahil değildir.

- **site/** yayınlanan statik dosyaları içerir. site/src/nt-public.js yalnızca test değerleri içerir. Dağıtım sırasında dosyayı depo dışında kendi proje adresiniz, tarayıcıya uygun yayınlanabilir anahtarınız ve yönetici giriş takma adınızla oluşturun. Sunucu anahtarı tarayıcıya konmaz.
- **supabase/functions/nt-watch/** zamanlanmış takip ve bildirim işlevi. Canlı giriş dosyasındaki sabitleri NT_PUSH_CONTACT ve NT_OWNER_ALIAS ortam değişkenleriyle değiştirdik. İkinci değer tarayıcıdaki alias ile eşleşmelidir.
- **supabase/functions/nt-staff/** hesap ve yetki işlevi. İki işlev de kendi doğrulamasını yapar.
- **scripts/cloud/** SQL ve kaynak geliştirme araçları. Yeni, boş test ortamında setup.sql, check.sql (geri alınan denetim), live.sql, staff.sql kullanılır. schedule.sql yalnızca gerekli kasalar ve zamanlayıcı hazır olduğunda çalıştırılır. Canlı veritabanında yeniden çalıştırmayın.
- **src/**, **assets/** ve kökteki HTML dosyaları örnekli geliştirme sürümüdür. Bulut sürümü için scripts/cloud/build.mjs komutu önceki çalışma dizini düzeninde ../nt-public.json okur ve ../nt-cloud-web/dist dizinine yazar. Hazır site kopyası site/ altındadır.
- **tests/** ve **scripts/cloud/** altında testler bulunur. Bağımlılıklar hazırsa kökte node --test tests/*.test.mjs scripts/cloud/staff.test.mjs ve node scripts/cloud/verify.mjs çalıştırın. İkincisi site/ üzerinde örnek yanıtlar kullanır. Yerel örnek için npm run build ve npm run test:e2e kullanılır.

## YAYIN GEÇMİŞİ

Statik site OpenAI Sites üzerinden site-workflow.mjs ile paketlendi, save_site_version ve deploy_site_version ile yayımlandı. Sites dağıtımında site/ içeriği dist/ olarak hazırlanır ve .openai/hosting.json depo dışındaki gerçek ayarla oluşturulur. Cloudflare alan adı bağlantısını sağlar. Bu sürüm kullanıcıya ait bir Cloudflare Worker projesine wrangler deploy ile gönderilmedi.

## YEREL ÖRNEĞİN NOTLARI
## DURUM

Onaylanan siyah/altın tasarımın **yerel, örnek verili çalışan sürümü**.
Satışa veya gerçek firma verisiyle kullanıma hazır değildir. Sunucu, gerçek giriş,
firma yetkilendirmesi, banka, e-fatura ve GPS bağlantısı yoktur.

## ÇALIŞAN İŞLER

- Müşteri, taşıyıcı, araç, sürücü ve şube kartlarını ekleme ve düzenleme.
- Kalıcı silme yerine arşivleme ve geri alma; geçmiş bağlantılarını koruma.
- Müşteride birden fazla örnek adres; taşıyıcıda banka/hesap ve bakiye bilgisi.
- Araçta çekici/dorse, kapasite, sigorta/muayene; sürücüde ehliyet/sağlık tarihleri.
- Sipariş ekleme; henüz sefere bağlı olmayan siparişi düzenleme.
- Bir veya daha fazla siparişi tek sefere bağlama; komple ve parsiyel yük kontrolü.
- Araç/sürücü müsaitliği, taşıyıcı eşleşmesi, toplam kapasite kontrolü.
- İşi alan/yürüten şubeyi ayırma, şubeler arası iç taşıma bedeli.
- Her parsiyel yükte bağımsız yükleme ve teslim durumları.
- Ek sefer giderleri, müşteri tahsilatları, taşıyıcı ödemeleri ve hareket listesi.
- Firma/şube/sefer kârlılığı; iç bedelleri firma toplamından karşılıklı çıkarma.
- TL/EUR/USD; kayıt anındaki kurun saklanması; üç örnek tarih için rapor kuru.
- Şube/dönem/taşıma türü filtreleri, arama, yerel işlem geçmişi.
- Excel ile açılabilen CSV; raporu tarayıcıdan yazdırma/PDF olarak kaydetme.
- İki örnek firma için ayrı yerel kayıtlar ve JSON yedeği indirme.
- Masaüstü ve telefon düzenleri; tüm görünen metinlerde Türkçe büyük harf.

## SINIRLAR

- Örnek firmalar arasında yerel geçiş **güvenli çok firmalı yapı değildir**.
  Aynı tarayıcıdaki kullanıcı iki örneğe de erişebilir. Gerçek giriş, roller,
  şube yetkileri ve sunucuda veri ayrımı yapılmadı.
- Veriler yalnızca tarayıcının localStorage alanında. Ortak kullanım ve otomatik
  yedek yok. Tarayıcı verileri silinirse kayıt kaybolabilir; JSON yedeği dışa
  aktarılır, içe alma henüz yok. Bozuk kayıt algılanırsa üzerine yazılmaz.
- Gelir sipariş bedelidir; kâr, planlama/işletme özetidir. Vergi, kur farkı,
  resmî muhasebe, banka mutabakatı veya resmî fatura anlamına gelmez.
- Başlangıç sefer gideri ve sonradan eklenen giderler ayrı saklanır.
  Tahsilat/ödeme kârı ikinci kez değiştirmez. Başlangıçta tahsil edilmiş örnek
  tutarlar açılış bakiyeleridir, hareket satırı değildir.
- Sefer kârlılığı seferin tüm tarihli giderlerini içerir. Dönem raporu ise
  işlemin kendi tarihini kullanır. Sefere atanmayan siparişler sadece firma ve
  şube özetine girer. Bu nedenle iki raporun kapsamı aynı değildir.
- Kurlar tamamen örnektir. Resmî kur servisi yok. Rapor kuru yalnızca arayüzdeki
  üç örnek tarihten seçilir; herhangi bir günün gerçek kuru getirilmez.
- Harita Natural Earth ülke sınırları ve kayıtlı bazı şehirlerden oluşur.
  Çizgiler kuş uçuşu temsili güzergâhtır; gerçek yol, durak sıralaması, araç
  konumu, canlı GPS, mesafe veya varış süresi değildir.
- Hatırlatma sayıları kayıt tarihlerinden yerel hesaplanır. E-posta, SMS veya
  dış bildirim gönderilmez. Belge dosyası yükleme ve paylaşma henüz yok.
- Sefer iptali, mali kayıt düzeltme/ters kayıt, iade ve hakediş henüz yok.
  Sefere bağlanmış sipariş tutarı düzenlenemez.
- Satış paketleri, tanıtım sitesi, ödeme alma, resmî entegrasyonlar ve sürücü
  uygulaması sonraki aşamalardadır.

## MEVCUT MAKİNEDE ÇALIŞTIRMA

Bağımlılıklar bu çalışma sırasında, kurulum için ayrıca onay istenmesi talimatı
gelmeden önce hazırlandı. Bundan sonra yeni kurulum için önce ad/kaynak ve onay
gerekir. Aşağıdaki komutlar var olan araçları kullanır; kurulum komutu değildir.

```powershell
npm start
npm test
npm run build
npm run test:e2e
```

- Yerel önizleme: `http://127.0.0.1:4173`
- Testler: `dist/` çıktısını geçici olarak `127.0.0.1:4174` üzerinden sınar.
- Ekran görüntüsü: `node scripts/capture.mjs <hedef-klasör>`
- `npm run build` yalnızca yerel `dist/` klasörünü hazırlar. Yayın yapmaz.

GitHub test iş akışı dosyası hazırlıdır, ancak bu yerel çalışma henüz GitHub'a
gönderilmedi. Yayın iş akışı yoktur; servis/erişim/güvenlik ayarları değiştirilmez.

## HESAPLARDA DOĞRULANAN ÖRNEK

150.000 TL müşteri bedeli, 110.000 TL iç taşıma, 80.000 TL sefer maliyeti:

- İşi alan şube: 40.000 TL kâr.
- Yürüten şube: 30.000 TL kâr.
- Firma: 70.000 TL kâr.
- Yürüten şubeye 1.000 TL ek gider: firma 69.000 TL, yürüten şube 29.000 TL.
- Sonradan 20.000 TL tahsilat ve 20.000 TL taşıyıcı ödemesi: kâr aynı kalır;
  ilgili alacak/borç azalır.

Bu akış hem masaüstü hem telefon tarayıcı boyutunda otomatik sınanır.

## OKUNAKLILIK VE TELEFON DÜZENİ

- Masaüstü liste verileri 16 px, ikincil bilgiler ve işlem butonları en az 14 px;
  alan başlıkları en az 12 px. Yazı ve işlem kontrastı artırıldı.
- 1100 px ve altında tablolar aynı bilgileri taşıyan etiketli kartlara dönüşür.
  Sürücüler dahil müşteri, taşıyıcı, araç, şube, sipariş, sefer, finans ve rapor
  listelerinde alan veya işlem saklanmaz; yatay kaydırma gerekmez.
- Telefonda yan menü yerine klavyeyle de kullanılabilen MENÜ düğmesi vardır.
- İşlem alanları en az 44 px; mobil düzenle/arşivle düğmeleri yan yana ve 48 px.
- Formlarda Tab/Shift+Tab odağı pencere içinde kalır. Escape pencereyi kapatır;
  düzenlemeden sonra aynı kayda, arşivlemeden sonra ilgili liste düğmesine dönülür.
- Arama ve filtreler ekranı yenilediğinde klavye odağı ve arama imleci korunur.
- Yeni testler dış sayfa taşmasının yanında tablonun iç kaymasını ve tek tek
  hücrelerin ekran dışında kalmasını kontrol eder. Liste metinlerinde en az
  4,5:1 kontrast, yazı boyutu ve işlem alanı boyutu ölçülür.
- Gerçek ekleme/düzenleme/arşivleme/geri alma ve klavye akışı 390 px ve 1600 px
  Chromium ölçülerinde sınanır. Eski işlev ve hesap testleri değiştirilmedi.
- Fiziksel telefon, Safari/Firefox ve ekran okuyucuyla insan testi henüz yoktur.
  Bu kontroller tam erişilebilirlik denetimi veya sertifikası değildir.

Mevcut araçlarla ekran görüntüsü:
`node scripts/capture-readability.mjs <hedef-klasör>`

## SÜRÜCÜ EKRANI · YEREL DENEME

`npm start` SONRASI http://127.0.0.1:4173/surucu.html ADRESİNİ AÇIN.
AYARLAR SAYFASINDAN DA ULAŞILIR. MERKEZDEN BAĞIMSIZ, TEK ÖRNEK SÜRÜCÜ
VE İSTANBUL–BERLİN HATTINDA TEKRARLANABİLEN BİR DENEMEDİR.
TARAYICIDA `nakliye.driver.practice.1` ANAHTARINDA SAKLANIR.
GERÇEK BELGE, İMZA VEYA KİŞİSEL BİLGİ GİRMEYİN.

1. SEFERİ BAŞLATIN. MOLA SAYACI YENİLEME SONRASINDA DA ÇALIŞIR.
2. MASRAFLARDA ÖRNEK TUTAR GİRİN. GİDER MERKEZE AKTARILMAZ.
3. YOLA DEVAM EDİN VE TESLİMAT NOKTASINA VARDIM DÜĞMESİNE BASIN.
4. ÖRNEK CMR KULLANIN VEYA EN ÇOK 600.000 BAYTLIK ÖRNEK PNG/JPEG SEÇİN.
5. İMZA AL EKRANINDA ÖRNEK ÇİZİM KULLANIN VE KAYDEDİN. BU RESMÎ İMZA DEĞİLDİR.
6. TESLİMATI ONAYLAYIN. PROFİLDEN GEÇMİŞ ÖRNEKLERİ İNCELEYEBİLİRSİNİZ.

KONUM ALINMAZ. ROTA, MESAFE VE VARIŞ SAATİ TEMSİLİDİR. CİHAZLAR ARASI
EŞİTLEME, GERÇEK HESAP, MESAJLAŞMA, HAKEDİŞ VE MAĞAZA UYGULAMASI YOKTUR.
TARAYICI ALANI DOLARSA KAYIT BAŞARISIZ OLABİLİR. MERKEZ YEDEĞİ BU DENEMEYİ İÇERMEZ.
## BAĞLI SÜRÜCÜ DENEMESİ

1. AYNI TARAYICIDA MERKEZDEN SÜRÜCÜLER SAYFASINI AÇIN.
2. İLGİLİ KARTTA BAĞLI EKRANI AÇ DÜĞMESİNE BASIN. YENİ SEKMEYİ AÇIK TUTUN.
3. MERKEZDE SEFERLERDEN BU SÜRÜCÜYE BİR SEFER PLANLAYIN. DEVAM EDEN
   SEFER İÇİN İNCELE İÇİNDEN DE BAĞLI EKRANI AÇABİLİRSİNİZ.
4. SEFER DETAYINDA MESAJ GÖNDERİN. BAĞLI SEKMEDE MESAJ BÖLÜMÜNDEN YANITLAYIN.
5. BAĞLI EKRAN, MASRAFLARI SEFERİN ÖRNEK KURLARIYLA YÜRÜTEN ŞUBEYE İŞLER.
   BAŞLATMA TÜM BEKLEYEN YÜKLERİ YÜKLENDİ SAYAR. TESLİMATLAR SİPARİŞ
   SIRASINDA YAPILIR. SÜRÜCÜ HER YÜKE ÖRNEK CMR VE DENEME İMZASI EKLER.
   MERKEZİN ELLE DURUM DEĞİŞTİRME İŞLEVİ AYRICA KULLANILABİLİR.

BU EKRANLAR FİRMA VE SÜRÜCÜ SEÇİMİNİ ADRESTEN OKUR. YETKİ KONTROLÜ YOKTUR.
GERÇEK VERİ VE EVRAK KULLANMAYIN. MESAJ VE EVRAKLAR DAHİL TÜM BAĞLI İŞLEMLER
YEREL FİRMA KAYDINA VE İNDİRİLEN MERKEZ YEDEĞİNE GİRER. İKİ SEKMEDE TAM
AYNI ANDA KAYIT YAPMAYIN. TARAYICI ALANI SINIRLIDIR. HARİTA TEMSİLİDİR.
BİLDİRİMLER AÇIK SEKME İÇİNDEDİR. TELEFON VE BİLGİSAYAR ARASINDA AKTARIM YOKTUR.

## SEFER EVRAKLARI

SEFERLER → İNCELE → SEFER EVRAKLARI. LADELIST YATAY A4 OLARAK HER SAYFADA
EN ÇOK BEŞ SİPARİŞ GÖSTERİR. TOPLAMLAR TÜM SEFERE AİTTİR. CMR DİKEY A4,
HER SİPARİŞ İÇİN BİR SAYFADIR. TEK SİPARİŞ VEYA TÜMÜ YAZDIRILABİLİR.
TARAYICI YAZDIRMA EKRANINDA PDF OLARAK KAYDET SEÇİLEBİLİR.

BİLGİLERİ TAMAMLA EKRANINDA FİRMA BAŞLIĞI VE ADRESİ FİRMA GENELİNDE,
DIŞ TAŞIYICI ADRESİ SEFERDE, YÜK VE TESLİM BİLGİLERİ SİPARİŞTE SAKLANIR.
KAYITLI MÜŞTERİ TÜRÜ TEK ANLAMLIYSA İLGİLİ TARAF ÖNERİLİR. ÇİFT ROLDE
EKSİK TARAF İSİMLERİ ELLE GİRİLİR. SİPARİŞ ÜCRETİ YALNIZCA İSTENİRSE
CMR ÜZERİNDE GÖSTERİLİR. BU SEÇİM BELGE EKRANI KAPANINCA SIFIRLANIR.

AĞIRLIK SİPARİŞ TONAJINDAN KG OLARAK ALINIR. PALETLER SİPARİŞ İÇİNDE
TEK ÖLÇÜLÜDÜR. LDM İÇİN TABAN ALANI 2,40 METREYE BÖLÜNÜR. EKSİK ÖLÇÜLER
VE HESAPLANAMAYAN TOPLAMLAR ÇİZGİYLE GÖSTERİLİR. BELGELER HER AÇILIŞTA
GÜNCEL KAYITLARDAN ÜRETİLİR. İMZALI NÜSHA ARŞİVİ, RESMÎ E-CMR VEYA
YASAL UYGUNLUK ONAYI YOKTUR. SADECE ÖRNEK VERİ KULLANIN.

## 3B DORSE YÜKLEME PLANI • V4

SEFERLER → İNCELE → 3B YÜKLEME PLANI. SF-1050 ÖRNEĞİNDE 24 PALET VAR.
ESKİ KAYITTA PALET BİLGİLERİ EKSİKSE ÖNCE BOŞ ALANLARI TAMAMLAYIN.
3B VE ÜSTTEN GÖRÜNÜMDE PALETİ TAŞIYIN. BOŞ ALANDA SÜRÜKLEYEREK DÖNDÜRÜN.
OK TUŞLARI 1 CM, SHIFT İLE 10 CM TAŞIR. ESCAPE TAŞIMAYI İPTAL EDER.
PALETİ 90 DERECE DÖNDÜRDÜĞÜNÜZDE MEVCUT KONUMA SIĞMAZSA BOŞ YER ARANIR.
İSTİFLEME AYNI SİPARİŞTE AYNI TABAN ÖLÇÜLERİYLE EN FAZLA İKİ KATTIR.
ÖNCE ÜSTTEKİ PALETİ AYIRIN. DİZİLİMİ VEYA DORSEYİ DEĞİŞTİRMEK PLANI YENİDEN OLUŞTURUR.
ÖNCEKİ 15 KAYIT PLAN GEÇMİŞİNDEN AÇILABİLİR. AYNI TARAYICIDA SAKLANIR.
SÜRÜCÜYE GÖNDER AYNI TARAYICIDA ATANAN SÜRÜCÜYE PLANIN BİR KOPYASINI GÖSTERİR.
DEĞİŞİKLİKLERİ PAYLAŞMAK İÇİN TEKRAR GÖNDERİN. GERÇEK ERİŞİM DENETİMİ VE DIŞ BİLDİRİM YOKTUR.

DORSELER ÖRNEK DİKDÖRTGEN KULLANIM ALANLARIDIR. LOWBED KADEMELERİ, ÖZEL YÜK ŞEKİLLERİ,
SABİTLEME, DAYANIM VE YASAL SINIRLAR HESAPLANMAZ. AĞIRLIK SİPARİŞ BAŞINA EŞİT PAYLAŞILIR.
AKS TAHMİNİ İKİ AKSLI ÇEKİCİ VE TEK DORSE AKS GRUBU İÇİN STATİK HESAPTIR.
BOŞ PALET ADEDİ İKİ YÖNDE IZGARA DENEMESİDİR. EN YÜKSEK KAPASİTE GARANTİSİ YOKTUR.
OYNATMA YERLEŞİM SIRASINI GÖSTERİR. AKS DEĞERLERİ TAM PLANA AİTTİR.
GERÇEK SEVK İÇİN KULLANILMAZ.

### STÜDYO VE SERBEST GÖRÜNÜM

STÜDYO, ONAYLANAN BOŞ ARAÇ GÖRSELİNİ SABİT AÇIDAN KULLANIR. YÜKLER SEFERİN
PALET KONUMLARINA GÖRE AYRICA ÇİZİLİR. TÜM ARAÇLARDA AYNI TEMSİLİ TIR FOTOĞRAFI
GÖRÜNÜR. ÖLÇÜ VE YERLEŞİM İÇİN ÜSTTEN GÖRÜNÜMÜ KULLANIN.
BOŞ ALANI SÜRÜKLEMEK SERBEST 3B MODELE GEÇER. STÜDYO DÜĞMESİ İLE GERİ DÖNÜLÜR.
TAM EKRANDAN ÇIKMAK İÇİN PLANA DÖN VEYA ESC TUŞUNU KULLANIN.

### ÜSTTEN, YANDAN VE ARKADAN GÖRÜNÜM

STÜDYO, ÜSTTEN, YANDAN VE ARKADAN GÖRÜNÜMLERDE SABİT AÇILI TEMSİLİ ARAÇ GÖRSELLERİ
KULLANILIR. AYNI SEFERİN YÜKLERİ HER AÇIDA YENİDEN ÇİZİLİR. ÜSTTEN GÖRÜNÜMDE
ÜST SİMGE ² İKİNCİ KATI GÖSTERİR. YANDAN VE ARKADAN SADECE GÖRÜNEN YÜKLER SEÇİLİR.
PALET TAŞIMAK İÇİN ÜSTTEN, STÜDYO VEYA SERBEST 3B GÖRÜNÜME GEÇİN.
TAM EKRANDA ALTTAKİ OKLARLA AÇI DEĞİŞTİRİLİR.
