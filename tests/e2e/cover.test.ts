import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from 'vitest'
import { app, click, dir, fillForm, launch, main, menu, page, problems, remote, reportFailure, shot } from './helpers'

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
  await click('Create your first project')
  await fillForm('İskeletler Şatosu', '', 'Create project')
  const image = await drawImage()
  await app!.evaluate(({ dialog }, path) => {
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [path] })
  }, image)

  await click('Cover: İskeletler Şatosu')
  const stage = () => page.locator('.crop-stage')
  const frame = (await page.locator('.crop-frame').boundingBox())!
  expect(frame.width / frame.height).toBeCloseTo(5 / 7, 2)
  await page.getByLabel('Zoom').fill('2')
  const box = (await stage().boundingBox())!
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width / 2 + 60, box.y + box.height / 2 + 40, { steps: 4 })
  await page.mouse.up()
  await page.waitForTimeout(250)
  await shot('24-kirpma')
  await click('Save cover')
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
  await click('Cover: İskeletler Şatosu')
  // Değer, görsel yüklenince yerine oturur.
  await expect.poll(async () => Number(await page.getByLabel('Zoom').inputValue())).toBeCloseTo(2, 1)
  await stage().press('ArrowRight')
  await click('Cancel')
  expect(await viewBox()).toEqual(saved)
  await click('Cover: İskeletler Şatosu')
  await page.setViewportSize({ width: 860, height: 600 })
  await page.waitForTimeout(250)
  await shot('26-kirpma-dar')
  const save = (await page.getByRole('button', { name: 'Save cover' }).boundingBox())!
  expect(save.y + save.height).toBeLessThan(600)
  await click('Remove cover')
  await page.locator('.volume img').waitFor({ state: 'detached' })
  await main().locator('.volume-initial').waitFor()
  expect(remote).toEqual([])
  expect(problems).toEqual([])
})

test('görselsiz kapakta ad kesilmez', { timeout: 40000 }, async () => {
  if (await page.getByRole('dialog').count()) await page.keyboard.press('Escape')
  await page.setViewportSize({ width: 1280, height: 840 })
  const titles = ['The Bone Garden', 'Ivy', 'The House Beneath the Northern Lighthouse', 'Incomprehensibilities', 'Şatonun Çığlığı', 'A Very Long History of the House Beneath the Northern Lighthouse']
  for (const title of titles) {
    await menu('Library')
    await click('New project')
    await fillForm(title, '', 'Create project')
  }
  await menu('Library')
  await expect.poll(() => page.locator('.volume-title').count()).toBeGreaterThanOrEqual(titles.length)
  await page.waitForTimeout(300)
  await shot('40-kapaklar')
  // Son ad bilerek fazla uzun: üç noktayla biter. Ötekiler kutusuna tam sığar, hiçbiri çerçeveden taşmaz.
  const covers = await page.locator('.volume:not(.volume-picture)').evaluateAll((all) => all.map((cover) => {
    const title = cover.querySelector('.volume-title')!
    return { name: title.textContent, hidden: title.scrollHeight - title.clientHeight, spill: title.getBoundingClientRect().bottom - (cover.getBoundingClientRect().bottom - 16) }
  }))
  for (const { name, hidden, spill } of covers) {
    expect(spill, name!).toBeLessThanOrEqual(0)
    if (name !== titles.at(-1)) expect(hidden, name!).toBeLessThanOrEqual(2)
  }
})
