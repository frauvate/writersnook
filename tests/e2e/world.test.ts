import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from 'vitest'
import { app, click, dir, fillForm, launch, page, problems, remote, reportFailure, shot } from './helpers'

// 2x2 kırmızı PNG
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFElEQVR4nGNcICbHwMDAxAAGjAwABVgAYeSqAccAAAAASUVORK5CYII='
const text = () => page.getByRole('textbox', { name: 'Sayfa metni' })

async function pick(file: string) {
  await app!.evaluate(({ dialog }, path) => {
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [path] })
  }, file)
}

async function fillEntry(title: string, tagline: string, category: string, body: string) {
  await page.getByRole('textbox', { name: 'Ad', exact: true }).fill(title)
  await page.getByRole('textbox', { name: 'Kısa tanım' }).fill(tagline)
  await page.locator('.field input[list]').fill(category)
  await text().click()
  await page.keyboard.type(body)
}

test('karakter, mekan ve wiki', { timeout: 55000 }, async () => {
  reportFailure()
  await launch()
  const image = join(dir, 'portre.png')
  writeFileSync(image, Buffer.from(PNG, 'base64'))
  const fake = join(dir, 'sahte.png')
  writeFileSync(fake, 'resim değil')

  await click('İlk projeni oluştur')
  await fillForm('İskeletler Şatosu', '', 'Projeyi oluştur')
  await page.locator('.volume').click()
  await click('İlk hikayeni oluştur')
  await fillForm('Kemik Bahçesi', '', 'Hikayeyi oluştur')

  await click('Karakterler')
  await click('İlk karakterini oluştur')
  await fillEntry('Itır', 'Şatonun son bekçisi', 'Ana karakter', 'Çanın neden sustuğunu bilen tek kişi, ama bunu kimseye söylemiyor.')
  await page.getByLabel('Kemik Bahçesi').check()
  await pick(fake)
  await click('Görsel ekle')
  await page.getByText('Bu dosya açılamadı').waitFor()
  await pick(image)
  await click('Görsel ekle')
  await page.locator('.portrait img').waitFor()
  expect(await page.locator('.portrait img').evaluate((el) => (el as unknown as { decode(): Promise<void> }).decode().then(() => 'ok'))).toBe('ok')
  await shot('7-karakter')
  await page.locator('.nav-item', { hasText: 'Karakterler' }).click()
  await click('Yeni karakter')
  await fillEntry('Ömer Kalfa', 'Mezar taşlarını yontan usta', 'Yan karakter', 'Az konuşur.')
  await page.locator('.nav-item', { hasText: 'Karakterler' }).click()
  await page.getByText('Ömer Kalfa').waitFor()
  await shot('8-karakterler')

  await click('Mekanlar')
  await click('İlk mekanını oluştur')
  await fillEntry('Kuzey Şatosu', 'Rüzgarın hiç dinmediği taş yığını', 'Yapı', 'Üç kulesi var.')
  await page.locator('.nav-item', { hasText: 'Mekanlar' }).click()
  await click('Yeni mekan')
  await fillEntry('Çan Kulesi', 'Yüz yıldır kilitli', 'Oda', 'Anahtarı kayıp.')
  await page.getByLabel('İçinde bulunduğu yer').selectOption({ label: 'Kuzey Şatosu' })
  await click('Kuzey Şatosu sayfasını aç')
  await page.getByRole('heading', { name: 'İçindeki yerler' }).waitFor()
  await page.locator('.nav-item', { hasText: 'Mekanlar' }).click()
  await page.getByText('Üst: Kuzey Şatosu').waitFor()
  await shot('9-mekanlar')

  await click('Wiki')
  await click('İlk sayfanı oluştur')
  await fillEntry('Kemik Dili', 'Ölülerle konuşmanın kuralları', 'Büyü sistemi', 'Her söz bir anıya mal olur.')
  // Kaydetmeyi beklemeden uygulamayı kapat.
  await page.keyboard.type(' SON SÖZ')
  await app!.close()

  await launch()
  await page.locator('.volume').click()
  await click('Wiki')
  await page.getByRole('heading', { name: 'Büyü sistemi' }).waitFor()
  await shot('10-wiki')
  await page.locator('.contents-main').click()
  await text().getByText('SON SÖZ').waitFor()

  await click('Hikayeler')
  await page.locator('.contents-main').click()
  await page.locator('.linked').getByRole('button', { name: 'Itır' }).click()
  await page.locator('.portrait img').waitFor()
  expect(await page.getByLabel('Kemik Bahçesi').isChecked()).toBe(true)
  await page.setViewportSize({ width: 860, height: 600 }).catch(() => undefined)
  await shot('11-dar')

  await click('Sil')
  await click('Karakteri sil')
  await page.getByRole('dialog').waitFor({ state: 'detached' })
  await click('Kitaplık')
  await click('Çöp kutusu')
  await page.getByText('Karakter, İskeletler Şatosu').waitFor()
  await click('Geri getir: Itır')
  await page.getByText('Çöp kutusu boş.').waitFor()

  expect(remote).toEqual([])
  expect(problems).toEqual([])
})
