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
