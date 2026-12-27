import { test, expect } from '@playwright/test'
import { ali, cikisYap, girisYap, kayitOl } from './yardimci'

test('kayıt: firma kurulur; üstte firma adı, rol ve deneme süresi görünür', async ({ page }) => {
  await kayitOl(page)
  await expect(page).toHaveURL(/\/$/)
  const bant = page.getByRole('banner')
  await expect(bant).toContainText('Ali Aras · Yönetici')
  await expect(bant).toContainText('Deneme · 14 gün')
  await expect(page.getByText('Örnek veriyle geziyorsunuz')).toHaveCount(0)
})

test('yeni hesap boş başlar: örnek firma verisi görünmez', async ({ page }) => {
  await kayitOl(page)
  await expect(page.getByRole('main')).toContainText('Henüz sefer girilmedi')
  await page.getByRole('navigation', { name: 'Ana menü' }).getByRole('link', { name: 'Seferler' }).click()
  await expect(page).toHaveURL(/\/seferler$/)
  await expect(page.getByRole('main')).not.toContainText('S-2412')
})

test('girişsiz açılan sayfa girişe yönlenir; giriş sonrası istenen sayfaya döner', async ({ page }) => {
  await kayitOl(page)
  await cikisYap(page)
  await page.goto('/seferler')
  await expect(page).toHaveURL(/\/giris$/)
  await girisYap(page)
  await expect(page).toHaveURL(/\/seferler$/)
  await expect(page.getByRole('banner')).toContainText('Aras Nakliyat')
})

test('oturum sayfa yenilenince sürer; giriş yapmış kişi giriş sayfasından panoya döner', async ({ page }) => {
  await kayitOl(page)
  await page.reload()
  await expect(page.getByRole('banner')).toContainText('Aras Nakliyat')
  await page.goto('/giris')
  await expect(page).toHaveURL(/\/$/)
  await page.goto('/kayit')
  await expect(page).toHaveURL(/\/$/)
})

test('giriş formu: boş alan ve yanlış şifre anlaşılır mesaj verir', async ({ page }) => {
  await kayitOl(page)
  await cikisYap(page)
  await page.getByRole('button', { name: 'Giriş yap' }).click()
  await expect(page.getByText('Geçerli bir e-posta adresi yazın')).toBeVisible()
  await expect(page.getByText('Şifrenizi yazın')).toBeVisible()
  await girisYap(page, ali.eposta, 'yanlis-sifre')
  await expect(page.getByRole('alert')).toHaveText('E-posta ya da şifre hatalı.')
  await expect(page).toHaveURL(/\/giris$/)
})

test('kayıt formu: eksik ve geçersiz alanlar; aynı e-posta ikinci kez kaydolamaz', async ({ page }) => {
  await page.goto('/kayit')
  await page.getByRole('button', { name: 'Hesabı oluştur' }).click()
  await expect(page.getByText('Adınızı ve soyadınızı yazın')).toBeVisible()
  await expect(page.getByText('Firma adını yazın')).toBeVisible()
  await expect(page.getByText('Geçerli bir e-posta adresi yazın')).toBeVisible()
  await expect(page.getByText('Şifre en az 8 karakter olmalı')).toBeVisible()
  await expect(page.getByLabel('Ad soyad')).toHaveAttribute('aria-invalid', 'true')

  await kayitOl(page)
  await cikisYap(page)
  await page.goto('/kayit')
  await page.getByLabel('Ad soyad').fill('Başka Biri')
  await page.getByLabel('Firma adı').fill('Başka Firma')
  await page.getByLabel('E-posta').fill(ali.eposta)
  await page.getByLabel('Şifre', { exact: true }).fill('gizli-sifre')
  await page.getByRole('button', { name: 'Hesabı oluştur' }).click()
  await expect(page.getByRole('alert')).toHaveText('Bu e-posta adresiyle açılmış bir hesap var. Giriş yapmayı deneyin.')
})

test('örnek veri gezintisi giriş istemez ve hesap açmaya yönlendirir', async ({ page }) => {
  await page.goto('/demo')
  await expect(page.getByRole('banner')).toContainText('ÖRNEK LOJİSTİK A.Ş.')
  await expect(page.getByText('Örnek veriyle geziyorsunuz')).toBeVisible()
  await page.getByRole('navigation', { name: 'Ana menü' }).getByRole('link', { name: 'Seferler' }).click()
  await expect(page).toHaveURL(/\/demo\/seferler$/)
  await page.getByRole('link', { name: 'Ücretsiz hesap aç' }).click()
  await expect(page).toHaveURL(/\/kayit$/)
  await expect(page.getByRole('heading', { name: 'Hesap açın' })).toBeVisible()
})

test('giriş sayfasından örnek veriye ve kayıt sayfasına geçilir', async ({ page }) => {
  await page.goto('/giris')
  await expect(page.getByRole('heading', { name: 'Giriş yapın' })).toBeVisible()
  await page.getByRole('link', { name: 'Hesap açın' }).click()
  await expect(page).toHaveURL(/\/kayit$/)
  await page.getByRole('link', { name: 'Örnek veriyle gezin' }).click()
  await expect(page).toHaveURL(/\/demo$/)
})

test('deneme bitince salt okunur uyarısı çıkar', async ({ page }) => {
  await kayitOl(page)
  await page.evaluate(() => {
    const d = JSON.parse(localStorage.getItem('nakliye-bellek-v1')!)
    d.firmalar[0].denemeBitis = '2020-01-01'
    localStorage.setItem('nakliye-bellek-v1', JSON.stringify(d))
  })
  await page.reload()
  await expect(page.getByRole('status')).toContainText('Deneme süreniz bitti')
  await expect(page.getByRole('banner')).toContainText('Deneme bitti')
})

test('şifremi unuttum: istekten sonra bilgi mesajı görünür', async ({ page }) => {
  await page.goto('/giris')
  await page.getByRole('link', { name: 'Şifremi unuttum' }).click()
  await expect(page).toHaveURL(/\/sifremi-unuttum$/)
  await page.getByRole('button', { name: 'Bağlantı gönder' }).click()
  await expect(page.getByText('Geçerli bir e-posta adresi yazın')).toBeVisible()
  await page.getByLabel('E-posta').fill('ali@aras.test')
  await page.getByRole('button', { name: 'Bağlantı gönder' }).click()
  await expect(page.getByRole('status')).toContainText('şifre yenileme bağlantısı gönderdik')
})

test('şifre yenileme: giriş yapmış kişi şifresini değiştirir; girişsiz açılırsa uyarır', async ({ page }) => {
  await page.goto('/sifre-yenile')
  await expect(page.getByRole('main')).toContainText('Bu bağlantı geçersiz ya da süresi dolmuş')
  await kayitOl(page)
  await page.goto('/sifre-yenile')
  await page.getByLabel('Yeni şifre', { exact: true }).fill('yeni-gizli-sifre')
  await page.getByLabel('Yeni şifre (tekrar)').fill('baska-bir-sifre')
  await page.getByRole('button', { name: 'Şifreyi değiştir' }).click()
  await expect(page.getByText('İki şifre aynı olmalı')).toBeVisible()
  await page.getByLabel('Yeni şifre (tekrar)').fill('yeni-gizli-sifre')
  await page.getByRole('button', { name: 'Şifreyi değiştir' }).click()
  await expect(page).toHaveURL(/\/$/)
  await cikisYap(page)
  await girisYap(page, ali.eposta, 'yeni-gizli-sifre')
  await expect(page.getByRole('banner')).toContainText('Aras Nakliyat')
})
