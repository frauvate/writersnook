import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from 'vitest'
import { app, body, click, dir, fillForm, item, launch, menu, page, problems, remote, reportFailure, shot } from './helpers'

const caps = () => page.locator('.prose .drop-cap')

/** Bir metin parçasının ilk harfine çift tıklar. */
async function doubleClickStart(paragraph: number) {
  const at = await body().locator('p').nth(paragraph).evaluate((p) => {
    ;(p as any).scrollIntoView({ block: 'center' })
    const doc = (p as unknown as { ownerDocument: any }).ownerDocument
    const range = doc.createRange()
    const text = doc.createTreeWalker(p, 4).nextNode()
    range.setStart(text, 0)
    range.setEnd(text, 1)
    const box = range.getBoundingClientRect()
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
  })
  await page.mouse.dblclick(at.x, at.y)
}

test('bölüm görseli ve büyük baş harf', { timeout: 55000 }, async () => {
  reportFailure()
  await launch()
  await click('İlk projeni oluştur')
  await fillForm('İskeletler Şatosu', '', 'Projeyi oluştur')
  await page.locator('.volume').click()
  await menu('Yeni hikaye')
  await fillForm('Kemik Bahçesi', '', 'Hikayeyi oluştur')
  await menu('Yeni bölüm: Kemik Bahçesi')
  await page.getByRole('textbox', { name: 'Bölüm adı' }).waitFor()
  await page.keyboard.type('Eşik')
  await page.keyboard.press('Enter')
  const first = 'İlk çan sesiyle birlikte şatonun bütün ışıkları söndü. Itır, elindeki kısa mumu siper ederek avluya çıktı ve bahçeye inen basamakları birer birer saymaya başladı. Kırk ikinci basamak yoktu.'
  await page.keyboard.type(first)
  await page.keyboard.press('Enter')
  const second = '— Kim var orada, dedi. Sesi taşlara çarpıp geri döndü. Karanlığın içinde bir şey, onun sesini bir kez daha, bu defa daha yavaş tekrarladı ve sonra sustu.'
  await page.keyboard.type(second)

  // Yeni bölüm büyük baş harfle başlar; Enter ile açılan paragraf sıradandır.
  expect(await caps().allTextContents()).toEqual(['İ'])
  expect(await body().locator('p').allTextContents()).toEqual([first, second])

  const image = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 1600
    canvas.height = 1000
    const g = canvas.getContext('2d')!
    const sky = g.createLinearGradient(0, 0, 0, 1000)
    sky.addColorStop(0, '#1d2433')
    sky.addColorStop(1, '#5a2a2a')
    g.fillStyle = sky
    g.fillRect(0, 0, 1600, 1000)
    g.fillStyle = '#080606'
    for (const [x, w, h] of [[300, 200, 420], [500, 500, 300], [1000, 140, 620]]) g.fillRect(x!, 1000 - h!, w!, h!)
    return canvas.toDataURL('image/png')
  })
  const file = join(dir, 'bolum.png')
  writeFileSync(file, Buffer.from(image.split(',')[1]!, 'base64'))
  await app!.evaluate(({ dialog }, path) => {
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [path] })
  }, file)
  await click('Görsel ekle')
  await page.locator('.crop-stage').waitFor()
  await click('Görseli kaydet')
  await page.locator('.banner img').waitFor()
  const banner = (await page.locator('.banner').boundingBox())!
  expect(banner.width / banner.height).toBeCloseTo(16 / 9, 1)
  const title = (await page.getByRole('textbox', { name: 'Bölüm adı' }).boundingBox())!
  expect(banner.y + banner.height).toBeLessThan(title.y)
  await page.waitForTimeout(300)
  await shot('29-bolum-acilisi')

  // İlk harfe çift tıklamak kapatır, yeniden açar; her paragrafta çalışır.
  await doubleClickStart(0)
  expect(await caps().count()).toBe(0)
  await doubleClickStart(0)
  expect(await caps().allTextContents()).toEqual(['İ'])
  await doubleClickStart(1)
  expect(await caps().allTextContents()).toEqual(['İ', 'K'])
  await page.waitForTimeout(300)
  await shot('30-bas-harf')
  // Harf seçili kalmaz: yazılan onu silmez.
  expect(await page.evaluate(() => String((globalThis as any).getSelection()))).toBe('')
  await page.keyboard.type('x')
  expect(await body().locator('p').nth(1).textContent()).toBe(`x${second}`)
  await page.keyboard.press('Backspace')
  expect(await body().locator('p').allTextContents()).toEqual([first, second])
  await doubleClickStart(1)
  expect(await caps().allTextContents()).toEqual(['İ'])
  await doubleClickStart(1)
  expect(await caps().allTextContents()).toEqual(['İ', 'K'])
  await page.keyboard.press('Control+z')
  expect(await caps().allTextContents()).toEqual(['İ'])

  // Başka bir sözcüğe çift tıklamak olağan seçimi yapar.
  await body().locator('p').nth(1).dblclick()
  expect(await caps().count()).toBe(1)
  expect(await page.evaluate(() => String((globalThis as any).getSelection()).trim().length)).toBeGreaterThan(0)

  // Düğmesi de var; harfin önüne ve arkasına yazmak bozmaz.
  await page.keyboard.press('Control+Home')
  await click('Baş harf')
  expect(await caps().count()).toBe(0)
  await click('Baş harf')
  await page.keyboard.press('Control+Home')
  await page.keyboard.type('Ve ')
  expect(await caps().allTextContents()).toEqual(['V'])
  expect(await body().locator('p').first().textContent()).toBe(`Ve ${first}`)
  await app!.close()

  await launch()
  await page.locator('.volume').click()
  await menu('Kemik Bahçesi')
  await item('Eşik').click()
  await page.locator('.banner img').waitFor()
  expect(await caps().allTextContents()).toEqual(['V'])
  await click('Görseli düzenle')
  await click('Görseli kaldır')
  await page.locator('.banner').waitFor({ state: 'detached' })
  expect(remote).toEqual([])
  expect(problems).toEqual([])
})
