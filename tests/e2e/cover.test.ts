import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from 'vitest'
import { app, click, dir, fillForm, launch, main, page, problems, remote, reportFailure, shot } from './helpers'

/** Dört köşesi farklı renkte, ortasında daire olan yatay görsel */
async function drawImage(): Promise<string> {
  const url = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 1400
    canvas.height = 700
    const g = canvas.getContext('2d')!
    const colors = ['#5a2a2a', '#2a3f5a', '#2f4a35', '#6a5a30']
    colors.forEach((color, i) => {
      g.fillStyle = color
      g.fillRect((i % 2) * 700, Math.floor(i / 2) * 350, 700, 350)
    })
    g.fillStyle = '#ddd3c7'
    g.beginPath()
    g.arc(700, 350, 120, 0, 7)
    g.fill()
    return canvas.toDataURL('image/png')
  })
  const path = join(dir, 'kapak.png')
  writeFileSync(path, Buffer.from(url.split(',')[1]!, 'base64'))
  return path
}

const viewBox = () => page.locator('.volume img').evaluate((el) =>
  (globalThis as unknown as { getComputedStyle(e: unknown): Record<string, string> }).getComputedStyle(el)['objectViewBox']!
    .match(/[\d.]+(?=%)/g)!.map(Number))

test('kapak seçilir, kırpılır, yeniden düzenlenir ve kaldırılır', { timeout: 55000 }, async () => {
  reportFailure()
  await launch()
  await click('İlk projeni oluştur')
  await fillForm('İskeletler Şatosu', '', 'Projeyi oluştur')
  const image = await drawImage()
  await app!.evaluate(({ dialog }, path) => {
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [path] })
  }, image)

  await click('Kapak: İskeletler Şatosu')
  const stage = () => page.locator('.crop-stage')
  const frame = (await page.locator('.crop-frame').boundingBox())!
  expect(frame.width / frame.height).toBeCloseTo(5 / 7, 2)
  await page.getByLabel('Yakınlık').fill('2')
  const box = (await stage().boundingBox())!
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width / 2 + 60, box.y + box.height / 2 + 40, { steps: 4 })
  await page.mouse.up()
  await page.waitForTimeout(250)
  await shot('24-kirpma')
  await click('Kapağı kaydet')
  await page.locator('.volume img').waitFor()
  // Sağa ve aşağı sürüklemek görselin sol üstünü gösterir: üst ve sol pay küçülür.
  const [top, right, bottom, left] = await viewBox()
  expect(top! + bottom!).toBeCloseTo(50, 1)
  expect(top!).toBeLessThan(bottom!)
  expect(left!).toBeLessThan(right!)
  await shot('25-kapak')

  // Kapanınca kalır; yeniden açınca kadraj kaldığı yerdedir.
  await app!.close()
  await launch()
  await page.locator('.volume img').waitFor()
  const saved = await viewBox()
  await click('Kapak: İskeletler Şatosu')
  expect(Number(await page.getByLabel('Yakınlık').inputValue())).toBeCloseTo(2, 1)
  await stage().press('ArrowRight')
  await click('Vazgeç')
  expect(await viewBox()).toEqual(saved)
  await click('Kapak: İskeletler Şatosu')
  await page.setViewportSize({ width: 860, height: 600 })
  await page.waitForTimeout(250)
  await shot('26-kirpma-dar')
  const save = (await page.getByRole('button', { name: 'Kapağı kaydet' }).boundingBox())!
  expect(save.y + save.height).toBeLessThan(600)
  await click('Kapağı kaldır')
  await page.locator('.volume img').waitFor({ state: 'detached' })
  await main().locator('.volume-initial').waitFor()
  expect(remote).toEqual([])
  expect(problems).toEqual([])
})
