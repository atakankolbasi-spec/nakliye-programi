import { expect, type Page } from '@playwright/test'

export const ali = { adSoyad: 'Ali Aras', firmaAdi: 'Aras Nakliyat', eposta: 'ali@aras.test', sifre: 'gizli-sifre' }

export async function kayitOl(page: Page, g = ali) {
  await page.goto('/kayit')
  await page.getByLabel('Ad soyad').fill(g.adSoyad)
  await page.getByLabel('Firma adı').fill(g.firmaAdi)
  await page.getByLabel('E-posta').fill(g.eposta)
  await page.getByLabel('Şifre', { exact: true }).fill(g.sifre)
  await page.getByRole('button', { name: 'Hesabı oluştur' }).click()
  await expect(page.getByRole('banner')).toContainText(g.firmaAdi)
}

export async function girisYap(page: Page, eposta = ali.eposta, sifre = ali.sifre) {
  await page.getByLabel('E-posta').fill(eposta)
  await page.getByLabel('Şifre', { exact: true }).fill(sifre)
  await page.getByRole('button', { name: 'Giriş yap' }).click()
}

export async function cikisYap(page: Page) {
  await page.getByRole('button', { name: 'Hesap menüsü' }).click()
  await page.getByRole('menuitem', { name: 'Çıkış' }).click()
  await expect(page).toHaveURL(/\/giris$/)
}

export const kullanicilaraGit = async (page: Page) => {
  await page.getByRole('button', { name: 'Hesap menüsü' }).click()
  await page.getByRole('menuitem', { name: 'Kullanıcılar' }).click()
  await expect(page).toHaveURL(/\/ayarlar\/kullanicilar$/)
  await expect(page.getByRole('heading', { name: 'Kullanıcılar', level: 1 })).toBeVisible()
}
export const davetUret = async (page: Page, rol: string) => {
  await page.getByLabel('Davet edilecek kişinin rolü').selectOption({ label: rol })
  await page.getByRole('button', { name: 'Davet linki oluştur' }).click()
  const link = await page.getByLabel('Davet linki').inputValue()
  expect(link).toMatch(/\/davet\/[0-9a-f]{32,}$/)
  return link
}

/** Yönetici olarak girişliyken davet üretir, çıkar ve davetli olarak hesap açıp katılır. */
export async function davetleKatil(page: Page, rol: string, kisi: { adSoyad: string; eposta: string }) {
  await kullanicilaraGit(page)
  const link = await davetUret(page, rol)
  await cikisYap(page)
  await page.goto(link)
  await page.getByLabel('Ad soyad').fill(kisi.adSoyad)
  await page.getByLabel('E-posta').fill(kisi.eposta)
  await page.getByLabel('Şifre', { exact: true }).fill(ali.sifre)
  await page.getByRole('button', { name: 'Hesap aç ve katıl' }).click()
  await expect(page.getByRole('banner')).toContainText(`${kisi.adSoyad} · ${rol}`)
}
