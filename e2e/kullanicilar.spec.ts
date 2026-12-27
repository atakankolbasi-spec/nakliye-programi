import { test, expect, type Page } from '@playwright/test'
import { cikisYap, girisYap, kayitOl } from './yardimci'

const kullanicilaraGit = async (page: Page) => {
  await page.getByRole('button', { name: 'Hesap menüsü' }).click()
  await page.getByRole('menuitem', { name: 'Kullanıcılar' }).click()
  await expect(page).toHaveURL(/\/ayarlar\/kullanicilar$/)
  await expect(page.getByRole('heading', { name: 'Kullanıcılar', level: 1 })).toBeVisible()
}
const davetUret = async (page: Page, rol: string) => {
  await page.getByLabel('Davet edilecek kişinin rolü').selectOption({ label: rol })
  await page.getByRole('button', { name: 'Davet linki oluştur' }).click()
  const link = await page.getByLabel('Davet linki').inputValue()
  expect(link).toMatch(/\/davet\/[0-9a-f]{32,}$/)
  return link
}

test('davet: yönetici link üretir, davetli katılır, link ikinci kez kullanılamaz', async ({ page }) => {
  await kayitOl(page)
  await kullanicilaraGit(page)
  await expect(page.getByRole('row', { name: /Ali Aras/ })).toContainText('ali@aras.test')
  const link = await davetUret(page, 'Operasyon')
  await expect(page.getByTestId('bekleyen-davetler').getByRole('listitem')).toHaveCount(1)
  await cikisYap(page)

  await page.goto(link)
  await expect(page.getByRole('main')).toContainText('Aras Nakliyat sizi "Operasyon" olarak ekibine davet ediyor.')
  await page.getByRole('button', { name: 'Hesap aç ve katıl' }).click()
  await expect(page.getByText('Adınızı ve soyadınızı yazın')).toBeVisible()
  await page.getByLabel('Ad soyad').fill('Ayşe Aras')
  await page.getByLabel('E-posta').fill('ayse@aras.test')
  await page.getByLabel('Şifre', { exact: true }).fill('gizli-sifre')
  await page.getByRole('button', { name: 'Hesap aç ve katıl' }).click()
  await expect(page.getByRole('banner')).toContainText('Aras Nakliyat')
  await expect(page.getByRole('banner')).toContainText('Ayşe Aras · Operasyon')

  // Operasyon kullanıcısı üyeleri görür ama yönetemez.
  await kullanicilaraGit(page)
  await expect(page.getByRole('row')).toHaveCount(3)
  await expect(page.getByRole('button', { name: 'Davet linki oluştur' })).toHaveCount(0)
  await expect(page.getByRole('combobox')).toHaveCount(0)
  await expect(page.getByRole('button', { name: /çıkar/i })).toHaveCount(0)
  await page.goto(link)
  await expect(page.getByRole('main')).toContainText('Bu hesap zaten Aras Nakliyat firmasına bağlı')
  await page.goto('/')
  await cikisYap(page)

  await page.goto(link)
  await expect(page.getByRole('main')).toContainText('Bu davet geçersiz ya da süresi dolmuş')
})

test('yönetici rol değiştirir ve üye çıkarır; firma yöneticisiz bırakılamaz', async ({ page }) => {
  await kayitOl(page)
  await kullanicilaraGit(page)
  const link = await davetUret(page, 'Görüntüleyici')
  await cikisYap(page)
  await page.goto(link)
  await page.getByLabel('Ad soyad').fill('Ayşe Aras')
  await page.getByLabel('E-posta').fill('ayse@aras.test')
  await page.getByLabel('Şifre', { exact: true }).fill('gizli-sifre')
  await page.getByRole('button', { name: 'Hesap aç ve katıl' }).click()
  await expect(page.getByRole('banner')).toContainText('Ayşe Aras · Görüntüleyici')
  await cikisYap(page)
  await girisYap(page)
  await kullanicilaraGit(page)
  await expect(page.getByTestId('bekleyen-davetler')).toHaveCount(0)

  await page.getByLabel('Ali Aras rolü').selectOption({ label: 'Operasyon' })
  await expect(page.getByRole('alert')).toHaveText('Firmada en az bir yönetici kalmalı. Önce başka birini yönetici yapın.')
  await expect(page.getByLabel('Ali Aras rolü')).toHaveValue('yonetici')

  await page.getByLabel('Ayşe Aras rolü').selectOption({ label: 'Operasyon' })
  await expect(page.getByLabel('Ayşe Aras rolü')).toHaveValue('operasyon')
  await expect(page.getByRole('alert')).toHaveCount(0)
  await page.reload()
  await expect(page.getByLabel('Ayşe Aras rolü')).toHaveValue('operasyon')

  await expect(page.getByRole('button', { name: 'Ali Aras kişisini çıkar' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Ayşe Aras kişisini çıkar' }).click()
  await page.getByRole('button', { name: 'Evet, çıkar' }).click()
  await expect(page.getByRole('row')).toHaveCount(2)
  await cikisYap(page)
  await girisYap(page, 'ayse@aras.test', 'gizli-sifre')
  await expect(page).toHaveURL(/\/firma-kur$/)
  await expect(page.getByRole('heading', { name: 'Firmanızı tanımlayın' })).toBeVisible()
})

test('bekleyen davet iptal edilir ve link geçersiz olur', async ({ page }) => {
  await kayitOl(page)
  await kullanicilaraGit(page)
  const link = await davetUret(page, 'Operasyon')
  await page.getByTestId('bekleyen-davetler').getByRole('button', { name: 'İptal et' }).click()
  await expect(page.getByTestId('bekleyen-davetler')).toHaveCount(0)
  await expect(page.getByLabel('Davet linki')).toHaveCount(0)
  await cikisYap(page)
  await page.goto(link)
  await expect(page.getByRole('main')).toContainText('Bu davet geçersiz ya da süresi dolmuş')
})

test('davetli, giriş sayfasına sapsa bile yeni firma kurmaya değil davete geri yönlenir', async ({ page }) => {
  await kayitOl(page)
  await kullanicilaraGit(page)
  const link = await davetUret(page, 'Operasyon')
  await cikisYap(page)
  await page.goto(link)
  await page.getByRole('link', { name: 'Giriş yapın' }).click()
  await expect(page).toHaveURL(/\/giris$/)
  await page.getByRole('link', { name: 'Hesap açın' }).click()
  await expect(page).toHaveURL(/\/davet\/[0-9a-f]+$/)
  await expect(page.getByLabel('Firma adı')).toHaveCount(0)
})
