import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from 'vitest'
import { app, click, dir, fillForm, launch, menu, page, problems, remote, reportFailure, shot } from './helpers'

/** Deneme görseli: gece göğü önünde bir siluet */
async function drawImage(name: string, width: number, height: number, hue: number): Promise<string> {
  const url = await page.evaluate(([w, h, hueValue]) => {
    const canvas = document.createElement('canvas')
    canvas.width = w!
    canvas.height = h!
    const g = canvas.getContext('2d')!
    const sky = g.createLinearGradient(0, 0, 0, h!)
    sky.addColorStop(0, `hsl(${hueValue} 30% 40%)`)
    sky.addColorStop(1, `hsl(${hueValue} 40% 10%)`)
    g.fillStyle = sky
    g.fillRect(0, 0, w!, h!)
    g.fillStyle = '#080606'
    g.beginPath()
    g.arc(w! / 2, h! * 0.33, h! * 0.13, 0, 7)
    g.ellipse(w! / 2, h! * 0.95, h! * 0.3, h! * 0.45, 0, 0, 7)
    g.fill()
    return canvas.toDataURL('image/png')
  }, [width, height, hue])
  const path = join(dir, name)
  writeFileSync(path, Buffer.from(url.split(',')[1]!, 'base64'))
  return path
}

async function addEntry(section: string, button: string, title: string, tagline: string, text: string, image: string) {
  await menu(section)
  await click(button)
  await page.getByRole('textbox', { name: 'Name', exact: true }).fill(title)
  await page.getByRole('textbox', { name: 'Short description' }).fill(tagline)
  await page.locator('.prose').click()
  await page.keyboard.type(text)
  await app!.evaluate(({ dialog }, path) => {
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [path] })
  }, image)
  await click('Add image')
  await click('Save image')
  await page.locator('.portrait img, .banner img').waitFor()
}

test('bağın üzerine gelince görselli önizleme açılır', { timeout: 55000 }, async () => {
  reportFailure()
  await launch()
  await click('Create your first project')
  await fillForm('İskeletler Şatosu', '', 'Create project')
  await page.locator('.volume').click()
  await click('Create your first story')
  await fillForm('Kemik Bahçesi', '', 'Create story')
  const portrait = await drawImage('itir.png', 600, 800, 350)
  const wide = await drawImage('kule.png', 1000, 700, 220)
  await addEntry('Characters', 'Create your first character', 'Itır', 'Şatonun son bekçisi',
    'Annesinden kalan anahtarları boynunda taşır. Geceleri koridorları sayar, çünkü sayı her sabah değişir. Kimseye söylemez.', portrait)
  await shot('15-karakter-sayfasi')
  await menu('Characters')
  await page.locator('.gallery-item img').waitFor()
  // Galeride siyah beyaz, üzerine gelince renkli
  const filter = () => page.locator('.gallery-item img').first().evaluate((img) => getComputedStyle(img).filter)
  await page.mouse.move(2, 2)
  await expect.poll(filter).toBe('grayscale(1)')
  await shot('16-galeri')
  await page.locator('.gallery-item').first().hover()
  await expect.poll(filter).toBe('none')
  await shot('42-galeri-renkli')
  await page.mouse.move(2, 2)
  await addEntry('Places', 'Create your first place', 'Çan Kulesi', 'Yüz yıldır kilitli', 'Çanı kimse çalmaz.', wide)
  await shot('31-mekan-sayfasi')
  await menu('Wiki')
  await page.locator('main').getByRole('button').first().click()
  await page.getByRole('textbox', { name: 'Name', exact: true }).fill('Kemik Dili')
  await page.getByRole('textbox', { name: 'Short description' }).fill('Ölülerin konuştuğu dil')
  await click('Add image')
  await click('Save image')
  await page.locator('.portrait img').waitFor()
  await menu('Wiki')
  await page.locator('.thumb img').waitFor()
  await shot('17-wiki-gorselli')

  await menu('Stories')
  await page.locator('.contents-main').first().click()
  await click('Write the first chapter')
  await page.getByRole('textbox', { name: 'Chapter title' }).waitFor()
  await page.keyboard.type('Eşik')
  await page.keyboard.press('Enter')
  for (const [before, query] of [['O gece ', 'ıt'], [' kapıyı açtı. Uzakta ', 'çan'], [' sustu. Duvarda ', 'kem']]) {
    await page.keyboard.type(`${before}@${query}`)
    await page.locator('.options li').first().waitFor()
    await page.keyboard.press('Enter')
  }
  await page.keyboard.type(' yazılıydı.')

  const link = (text: string) => page.locator('.entry-link', { hasText: text })
  const peek = page.locator('.peek')
  await link('Itır').hover()
  await peek.getByText('Annesinden kalan').waitFor()
  await peek.locator('img').waitFor()
  await page.waitForTimeout(250)
  await shot('18-onizleme-karakter')

  // Kelimeden karta geçince kart açık kalır, uzaklaşınca kapanır.
  await peek.getByRole('button', { name: 'Open page' }).hover()
  await page.waitForTimeout(500)
  expect(await peek.count()).toBe(1)
  await page.mouse.move(1200, 740)
  await peek.waitFor({ state: 'detached' })

  await link('Çan Kulesi').hover()
  await peek.getByText('Yüz yıldır kilitli').waitFor()
  await page.waitForTimeout(250)
  await shot('19-onizleme-mekan')
  await page.keyboard.type(' ')
  await peek.waitFor({ state: 'detached' })

  await link('Kemik Dili').hover()
  await peek.getByText('Ölülerin konuştuğu dil').waitFor()
  expect(await peek.locator('img').count()).toBe(1)
  await peek.getByRole('button', { name: 'Open page' }).click()
  await click('Back to chapter')
  await page.locator('.entry-link').first().waitFor()

  // Karttan yazının yanına: görsel orada da görünür.
  await link('Itır').hover()
  await click('Show beside')
  await page.locator('.side-page img').waitFor()
  await page.mouse.move(700, 740)
  await page.waitForTimeout(400)
  await shot('49-yan-sayfa-gorselli')
  await menu('Kemik Bahçesi')
  await page.locator('.linked .gallery img').nth(1).waitFor()
  await shot('20-hikaye-kayitlari')
  expect(remote).toEqual([])
  expect(problems).toEqual([])
})
