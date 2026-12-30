// Tanıtım sitesinin içeriği. r: görsellerin klasörü.
export const icerik=r=>`<div id="ilerleme"></div>
<nav><div class="w">
  <div class="logo">TRUCK <span>OPERATION</span></div>
  <div class="links"><a href="#ekranlar">Program</a><a href="#ozellikler">Özellikler</a><a href="#fark">Farkımız</a><a href="#fiyat">Fiyatlar</a><a href="#sss">Sorular</a><button type="button" class="btn o" data-giris>Giriş Yap</button></div>
</div></nav>

<header class="kahraman">
<div class="kb" style="background-image:url(${r}kahraman.jpg)"></div><div class="perde"></div>
<div class="iz" style="top:78%"></div><div class="iz" style="top:84%;animation-delay:-1.6s;width:22%"></div><div class="iz" style="top:91%;animation-delay:-3.1s;width:36%"></div>
<div class="w">
  <div class="tag"><i></i>Yurt içi ve uluslararası taşımacılık</div>
  <h1><span class="k" style="animation-delay:.05s">Yükünüz</span> <span class="k" style="animation-delay:.18s">yolda.</span><br><span class="k altin" style="animation-delay:.38s">Kontrol sizde.</span></h1>
  <p class="sub">Tek ekrandan yönetin: <b id="yazi">sipariş ve sefer</b><span class="imlec"></span></p>
  <div class="cta"><button type="button" class="btn g" data-giris>Giriş Yap</button><a class="btn o" href="#ekranlar">Programı gör</a></div>
  <div class="small">Kurulum yok · Telefondan ve bilgisayardan açılır</div>
</div>
<div class="asagi">Kaydır</div>
</header>
<div class="serit"><div>
  <span>Sipariş</span><b>◆</b><span>Sefer</span><b>◆</b><span>3B yükleme planı</span><b>◆</b><span>CMR</span><b>◆</b><span>T1 / T2 takibi</span><b>◆</b><span>Filo</span><b>◆</b><span>Sürücü</span><b>◆</b><span>Teklif</span><b>◆</b><span>Finans</span><b>◆</b><span>Raporlar</span><b>◆</b>
  <span>Sipariş</span><b>◆</b><span>Sefer</span><b>◆</b><span>3B yükleme planı</span><b>◆</b><span>CMR</span><b>◆</b><span>T1 / T2 takibi</span><b>◆</b><span>Filo</span><b>◆</b><span>Sürücü</span><b>◆</b><span>Teklif</span><b>◆</b><span>Finans</span><b>◆</b><span>Raporlar</span><b>◆</b>
</div></div>

<section class="vitrin" id="ekranlar"><div class="yap"><div class="w iki2">
  <div class="sol2">
    <div class="kicker">Program</div>
    <h2>Dört ekran, bütün iş</h2>
    <div style="margin-top:26px">
      <div class="sek on"><i></i><h3>Operasyon merkezi</h3><p>Yoldaki seferler, müsait araçlar, bugünün işleri ve kârınız tek bakışta.</p></div>
      <div class="sek"><i></i><h3>3B yükleme planı</h3><p>Paletleri dorseye yerleştirin, dingil ağırlığını görün, planı sürücüye gönderin.</p></div>
      <div class="sek"><i></i><h3>Finans</h3><p>Alacaklar, ödemeler ve sefer giderleri. Vadesi gelen hiçbir tahsilat gözden kaçmaz.</p></div>
      <div class="sek"><i></i><h3>Raporlar</h3><p>Şube, araç ve müşteri bazında gelir, gider ve net kâr.</p></div>
    </div>
  </div>
  <div class="cerceve"><div class="bar"><i></i><i></i><i></i></div>
    <img class="on" src="${r}ekran-1.jpg" alt="Operasyon merkezi"><img src="${r}ekran-2.jpg" alt="3B yükleme planı"><img src="${r}ekran-3.jpg" alt="Finans"><img src="${r}ekran-4.jpg" alt="Raporlar">
  </div>
</div></div></section>


<section id="ozellikler"><div class="w">
  <div class="kicker rv">Özellikler</div>
  <h2 class="rv">Tekliften tahsilata, hiçbir adım açıkta kalmaz</h2>
  <p class="lead rv">Excel dosyaları, WhatsApp mesajları ve defterler tarihe karışır.</p>
  <div class="grid">
    <div class="card rv"><div class="ico"><svg viewBox="0 0 24 24"><path d="M3 7h11v9H3zM14 10h4l3 3v3h-7M7 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM17 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z"/></svg></div><h3>Sipariş ve sefer</h3><p>Komple ve parsiyel yükler, sefer planlama, durum takibi. Aynı yöne giden yükleri tek araca toplama önerisi.</p></div>
    <div class="card rv" style="--g:.1s"><div class="ico"><svg viewBox="0 0 24 24"><path d="M12 3l9 5v8l-9 5-9-5V8zM3 8l9 5 9-5M12 13v8"/></svg></div><h3>3B yükleme planı</h3><p>Paletleri dorseye yerleştirin, boşaltma sırasını görün, dingil ağırlığını hesaplayın. Sürücüye tek tıkla gönderin.</p></div>
    <div class="card rv" style="--g:.2s"><div class="ico"><svg viewBox="0 0 24 24"><path d="M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h7"/></svg></div><h3>Belge ve gümrük</h3><p>CMR, yükleme listesi ve teklif belgeleri firma başlığınızla hazır. T1 / T2 beyanlarını MRN numarasıyla izleyin.</p></div>
    <div class="card rv"><div class="ico"><svg viewBox="0 0 24 24"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg></div><h3>Finans ve kârlılık</h3><p>Tahsilat, ödeme, gider. Hangi sefer, araç ve müşteri kazandırıyor; hangisi zarar ettiriyor, tek bakışta.</p></div>
    <div class="card rv" style="--g:.1s"><div class="ico"><svg viewBox="0 0 24 24"><path d="M12 8v5l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z"/></svg></div><h3>Süre uyarıları</h3><p>Muayene, sigorta, ehliyet, vize ve bakım tarihleri dolmadan haber verir. Sefere çıkacak araçta eksik belge kalmaz.</p></div>
    <div class="card rv" style="--g:.2s"><div class="ico"><svg viewBox="0 0 24 24"><path d="M16 20v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2M9.5 10a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM21 20v-2a4 4 0 0 0-3-3.8M16 3.2a3.5 3.5 0 0 1 0 6.8"/></svg></div><h3>Ekip ve yetki</h3><p>Personelinizi siz eklersiniz. Kim hangi ekranı görecek, kim kayıt girecek, hangi şubeye bakacak; siz belirlersiniz.</p></div>
  </div>
</div></section>

<section class="bant"><div class="rs" data-p style="background-image:url(${r}bant.jpg)"></div><div class="dev" data-kay><span>Her sefer</span>kontrol altında<span>Her sefer</span>kontrol altında<span>Her sefer</span>kontrol altında</div></section>

<section class="rota" id="fark" style="background-image:url(${r}fark.jpg)"><div class="w"><div class="iki">
  <div class="rv sol">
    <div class="kicker">Farkımız</div>
    <h2>Yük nerede? Artık kimse telefon açmıyor</h2>
    <div class="liste">
      <div class="madde"><b>01</b><div><h3>Gerçekçi varış saati</h3><p>Sürüş ve dinlenme süresi kurallarına göre molaları yerleştirir, tutabileceğiniz saati verir.</p></div></div>
      <div class="madde"><b>02</b><div><h3>Müşteriye takip linki</h3><p>Müşteriniz giriş yapmadan yükünün durumunu görür. Fiyat ve sürücü bilgisi paylaşılmaz.</p></div></div>
      <div class="madde"><b>03</b><div><h3>Teslim fotoğrafı ve imza</h3><p>Sürücü telefonundan teslim kanıtını yükler; sipariş kendiliğinden kapanır.</p></div></div>
      <div class="madde"><b>04</b><div><h3>Baştan kâr hesabı</h3><p>Teklif vermeden önce sefer maliyetini ve kârınızı görürsünüz.</p></div></div>
    </div>
  </div>
  <div class="harita rv sag" id="harita">
    <svg viewBox="0 0 560 360">
      <path class="golge" d="M500 300 C430 290 400 230 340 220 S250 190 210 140 S120 80 60 60"/>
      <path class="cizgi" id="rota" d="M500 300 C430 290 400 230 340 220 S250 190 210 140 S120 80 60 60"/>
      <circle class="durak" data-d="0" cx="500" cy="300" r="9"/><text class="sehir" x="500" y="335" text-anchor="middle">İSTANBUL</text>
      <circle class="durak" data-d="1" cx="340" cy="220" r="9"/><text class="sehir" x="352" y="254">KAPIKULE</text>
      <circle class="durak" data-d="2" cx="210" cy="140" r="9"/><text class="sehir" x="228" y="150">VİYANA</text>
      <circle class="durak" data-d="3" cx="60" cy="60" r="9"/><text class="sehir" x="60" y="36" text-anchor="middle">MÜNİH</text>
      <g id="tir" opacity="0"><circle r="16" fill="rgba(233,184,106,.25)"><animate attributeName="r" values="12;22;12" dur="1.6s" repeatCount="indefinite"/></circle><circle r="7" fill="#f8dfae"/></g>
    </svg>
    <div class="adimlar"><div data-d="0">Yüklendi</div><div data-d="1">Sınırda</div><div data-d="2">Yolda</div><div data-d="3">Teslim edildi</div></div>
  </div>
</div></div></section>

<section class="galeri"><div class="akan"><div class="fot"><img src="${r}g1.jpg" alt=""><b>Depo ve rampa</b></div><div class="fot"><img src="${r}g2.jpg" alt=""><b>3B yükleme</b></div><div class="fot"><img src="${r}g3.jpg" alt=""><b>Liman ve gümrük</b></div><div class="fot"><img src="${r}g4.jpg" alt=""><b>Uluslararası hat</b></div><div class="fot"><img src="${r}g5.jpg" alt=""><b>Sürücü ve filo</b></div><div class="fot"><img src="${r}g6.jpg" alt=""><b>Teslim</b></div><div class="fot"><img src="${r}g7.jpg" alt=""><b>Finans</b></div><div class="fot"><img src="${r}g1.jpg" alt=""><b>Depo ve rampa</b></div><div class="fot"><img src="${r}g2.jpg" alt=""><b>3B yükleme</b></div><div class="fot"><img src="${r}g3.jpg" alt=""><b>Liman ve gümrük</b></div><div class="fot"><img src="${r}g4.jpg" alt=""><b>Uluslararası hat</b></div><div class="fot"><img src="${r}g5.jpg" alt=""><b>Sürücü ve filo</b></div><div class="fot"><img src="${r}g6.jpg" alt=""><b>Teslim</b></div><div class="fot"><img src="${r}g7.jpg" alt=""><b>Finans</b></div></div></section>

<section class="orta" id="fiyat" style="padding-top:60px"><div class="w">
  <div class="kicker rv">Fiyatlar</div>
  <h2 class="rv">Tek paket. Gizli ücret yok.</h2>
  <p class="lead rv">Bütün ekranlar her pakette. Süre uzadıkça aylar hediye.</p>
  <div class="plans">
    <div class="plan rv sol">
      <h3>1 Aylık</h3>
      <div class="tutar"><span data-say="2500">0</span> <small>₺</small></div>
      <div class="aylik">Aylık ödeme</div>
      <span class="kazanc bos">Taahhüt yok</span>
      <ul><li>Bütün ekranlar</li><li>Telefon ve bilgisayardan erişim</li><li>Personel ve yetki yönetimi</li><li>Güncellemeler dahil</li></ul>
    </div>
    <div class="plan one rv buyu" style="--g:.15s">
      <div class="rozet">★ En avantajlı</div>
      <h3>12 Aylık</h3>
      <div class="tutar"><span data-say="25000">0</span> <small>₺</small></div>
      <div class="aylik">Aylık 2.083 ₺'ye gelir</div>
      <span class="kazanc">2 ay hediye · 5.000 ₺ kazanç</span>
      <ul><li>Bütün ekranlar</li><li>Telefon ve bilgisayardan erişim</li><li>Personel ve yetki yönetimi</li><li>Güncellemeler dahil</li><li>Excel'den veri aktarımında destek</li></ul>
    </div>
    <div class="plan rv sag">
      <h3>6 Aylık</h3>
      <div class="tutar"><span data-say="12500">0</span> <small>₺</small></div>
      <div class="aylik">Aylık 2.083 ₺'ye gelir</div>
      <span class="kazanc">1 ay hediye · 2.500 ₺ kazanç</span>
      <ul><li>Bütün ekranlar</li><li>Telefon ve bilgisayardan erişim</li><li>Personel ve yetki yönetimi</li><li>Güncellemeler dahil</li></ul>
    </div>
  </div>
  <div class="not rv">Fiyatlar firma başınadır · İlk 14 gün ücretsiz</div>
</div></section>

<section style="padding-top:0"><div class="w">
  <div class="kicker rv">Nasıl başlanır</div>
  <h2 class="rv">Bugün başlayın, yarın sefer planlayın</h2>
  <div class="adim">
    <div class="card rv"><b>1</b><h3>Hesabınızı açalım</h3><p>Firmanız ve ana yönetici hesabınız bizim tarafımızdan açılır. Kurulum gerekmez.</p></div>
    <div class="card rv" style="--g:.15s"><b>2</b><h3>Listelerinizi aktarın</h3><p>Araç, sürücü ve müşteri listenizi Excel'den yapıştırın.</p></div>
    <div class="card rv" style="--g:.3s"><b>3</b><h3>Ekibinizi ekleyin</h3><p>Personelinize kullanıcı açın, yetkilerini belirleyin, ilk seferinizi planlayın.</p></div>
  </div>
</div></section>

<section id="sss" style="padding-top:0"><div class="w sss">
  <div class="kicker rv">Sık sorulanlar</div>
  <h2 class="rv">Merak edilenler</h2>
  <div style="margin-top:28px" class="rv">
    <details open><summary>Verilerim güvende mi?</summary><p>Her firmanın verisi ayrı tutulur; bir firma başka firmanın kaydını göremez. Kim neyi ne zaman değiştirdi, kayıt altındadır.</p></details>
    <details><summary>Kaç kişi kullanabilir?</summary><p>Ana yönetici kendi personelini ekler ve yetkilerini belirler.</p></details>
    <details><summary>Telefonda çalışıyor mu?</summary><p>Evet. Ayrı bir uygulama indirmeden telefonun tarayıcısından açılır.</p></details>
    <details><summary>Mevcut kayıtlarımı taşıyabilir miyim?</summary><p>Evet. Excel'deki araç, sürücü ve müşteri listeleriniz tek seferde içeri alınır; hatalı satırlar size gösterilir.</p></details>
  </div>
</div></section>

<section class="son" style="background-image:url(${r}g3.jpg)"><div class="isik a"></div><div class="w">
  <h2 class="rv buyu">Filonuz hazır. Programınız da hazır olsun.</h2>
  <div class="cta rv" style="justify-content:center"><button type="button" class="btn g" data-giris>Giriş Yap</button><a class="btn o" href="#fiyat">Fiyatları gör</a></div>
</div></section>

<footer><div class="w"><span>© 2026 Truck Operation</span><span>Nakliye operasyon platformu</span></div></footer>`;
