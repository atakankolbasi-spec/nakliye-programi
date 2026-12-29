# ORTAK ÇALIŞMA VE YAYIN ÖNCESİ KONTROL

Bu dalda #15 (9fdbb33) temel alınarak #16 (5bb15c8) V8 açılışı çok firmalı girişe uyarlandı. İki çalışmanın site/src/bridge.js dosyasını ayrı ayrı kopyalamayın. Bu dosyada firma kodu, kullanıcı adı ve şifre birlikte kalmalı. İlk odak firma kodunda olmalı.

## Yeni görev devri

- Başlarken git fetch origin ile güncel sürümleri alın. Bu dalı temel alan ayrı görev dalları açın. Aynı dosyayı düzenlemeden önce açık değişiklikleri kontrol edin.
- Tasarım ve kontrol için codex/ ile, uygulama için claude/ ile başlayan ayrı dal adları kullanın. Teslimde temel commit, değişen dosyalar, testler ve eksikleri yazın.
- Ortak kontrol için karşılaştırma hedefi codex/ortak-kontrol. main, chatgpt-surum ve canlı yayın ayrı onay bekler. Gerçek veri, erişim bilgileri ve özel yapılandırma eklemeyin.

## Tekrarlanabilir yerel kontrol

Node ve Playwright hazır olan çalışma kopyasının kökünde çalıştırın.

```sh
node --test tests/*.test.mjs scripts/cloud/staff.test.mjs site/src/bulut/*.test.mjs moduller/*.test.js
node scripts/cloud/dogrula.mjs test-results/dogrula
node scripts/cloud/acilis-dogrula.mjs test-results/acilis-dogrula
```

Giriş testleri örnek sunucu yanıtları kullanır. scripts/cloud/verify.mjs eski tek yönetici akışına aittir. Gerçek yetki denetimini doğrulamak için ayrı test veritabanında supabase/v2/test dosyalarını inceleyip iki örnek firmanın birbirinin kayıtlarına erişemediğini sınayın. Mevcut hesap ve verileri taşıma, yedekten geri dönme ve gerçek cihaz testi tamamlanmadan satışa hazır kabul etmeyin. Bu dal üretim ayarları içermez.
