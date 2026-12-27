import { test, expect } from '@playwright/test'

test('üst menü: öğeler, etkin sayfa, firma bilgisi', async ({ page }) => {
  await page.goto('/demo')
  const menu = page.getByRole('navigation', { name: 'Ana menü' })
  await expect(menu.getByRole('link')).toHaveText(['Ana Pano', 'Seferler', 'Cariler', 'Filo', 'Sürücüler'])
  await expect(menu.getByText('Raporlar')).toBeVisible()
  await expect(menu.getByText('yakında')).toBeVisible()
  await expect(menu.getByRole('link', { name: 'Raporlar' })).toHaveCount(0)
  await expect(menu.getByRole('link', { name: 'Ana Pano' })).toHaveAttribute('aria-current', 'page')

  await menu.getByRole('link', { name: 'Seferler' }).click()
  await expect(page).toHaveURL(/\/seferler$/)
  await expect(menu.getByRole('link', { name: 'Seferler' })).toHaveAttribute('aria-current', 'page')
  await expect(menu.getByRole('link', { name: 'Ana Pano' })).not.toHaveAttribute('aria-current', 'page')

  const bant = page.getByRole('banner')
  await expect(bant).toContainText('ÖRNEK LOJİSTİK A.Ş.')
  await expect(bant).toContainText('Ahmet Yıldız · Yönetici')
  await expect(bant.getByRole('button')).toHaveCount(0)
})

test('Filo ve Sürücüler menüden açılır; artık "hazırlanıyor" yazmaz', async ({ page }) => {
  await page.goto('/demo')
  const menu = page.getByRole('navigation', { name: 'Ana menü' })
  for (const [ad, yol, ilkSatir] of [['Filo', '/demo/filo', '34 ABC 123'], ['Sürücüler', '/demo/suruculer', 'Ali Kaya']] as const) {
    await menu.getByRole('link', { name: ad }).click()
    await expect(page).toHaveURL(new RegExp(`${yol}$`))
    await expect(page.getByRole('heading', { name: ad, level: 1 })).toBeAttached()
    await expect(menu.getByRole('link', { name: ad })).toHaveAttribute('aria-current', 'page')
    await expect(page.getByRole('row', { name: new RegExp(ilkSatir) })).toBeVisible()
    await expect(page.getByRole('main')).not.toContainText('Bu bölüm hazırlanıyor')
  }
})

test('bilinmeyen adres: sayfa bulunamadı ve Ana Pano bağlantısı', async ({ page }) => {
  await page.goto('/demo/olmayan-sayfa')
  await expect(page.getByRole('heading', { name: 'Sayfa bulunamadı' })).toBeVisible()
  await page.getByRole('main').getByRole('link', { name: 'Ana Pano' }).click()
  await expect(page).toHaveURL(/\/demo$/)
  await expect(page.getByText('Toplam Gelir')).toBeVisible()
})

test('sayfa adresi doğrudan açılıp yenilenebilir', async ({ page }) => {
  await page.goto('/demo/seferler')
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Seferler' })).toBeVisible()
})
