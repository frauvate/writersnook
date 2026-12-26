import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from 'vitest'
import type { Bridge } from '../../src/shared/api'
import { app, click, dir, fillForm, launch, main, menu, page, problems, remote, reportFailure, shot } from './helpers'

const node = (name: string) => page.locator('.graph-node', { hasText: name })

/** Uygulamanın kendi API'siyle dolu bir proje kurar. */
async function seed(pictures: string[]) {
  await app!.evaluate(({ dialog }, paths) => {
    const queue = [...paths]
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [queue.shift()!] })
  }, pictures)
  await page.evaluate(async (count) => {
    const api = (globalThis as unknown as { api: Bridge }).api
    const ok = async <T>(result: Promise<{ ok: true; value: T } | { ok: false; error: string }>): Promise<T> => {
      const settled = await result
      if (!settled.ok) throw new Error(settled.error)
      return settled.value
    }
    const project = (await ok(api.projects.list()))[0]!
    const images: string[] = []
    for (let i = 0; i < count; i++) images.push((await ok(api.images.pick()))!)
    const text = (...ids: string[]) => ({
      type: 'doc',
      content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Metin ' }, ...ids.map((entryId) => ({ type: 'text', text: 'bağ', marks: [{ type: 'entryLink', attrs: { entryId } }] }))] }]
    })
    const add = async (kind: 'character' | 'location' | 'wiki', title: string, tagline: string, image?: string, ...ids: string[]) => {
      const { id } = await ok(api.entries.create(project.id, kind))
      await ok(api.entries.save(id, { title, tagline, category: '', content: text(...ids) }))
      if (image) await ok(api.entries.setImage(id, { name: image, crop: null }))
      return id
    }
    const itir = await add('character', 'Itır', 'Şatonun son bekçisi', images[0])
    const omer = await add('character', 'Ömer Kalfa', 'Mezar taşlarını yontan usta', images[1])
    const nesrin = await add('character', 'Nesrin', 'Itır’ın annesi')
    const cemil = await add('character', 'Cemil Bey', 'Köyün hekimi', images[2])
    const sato = await add('location', 'Kuzey Şatosu', 'Rüzgarın dinmediği yer', images[3])
    const kule = await add('location', 'Çan Kulesi', 'Yüz yıldır kilitli')
    const bahce = await add('location', 'Kemik Bahçesi', 'Untitled mezarlar')
    const dil = await add('wiki', 'Kemik Dili', 'Ölülerin konuştuğu dil', undefined, nesrin)
    await add('wiki', 'Büyük Salgın', 'Köyü boşaltan kış', undefined, cemil)
    await ok(api.entries.setParent(kule, sato))
    await ok(api.entries.setParent(bahce, sato))
    await ok(api.relations.create(itir, { otherId: omer, label: 'ustası', reverseLabel: 'çırağı' }))
    await ok(api.relations.create(itir, { otherId: nesrin, label: 'annesi', reverseLabel: 'kızı' }))
    await ok(api.relations.create(cemil, { otherId: nesrin, label: 'eski nişanlısı', reverseLabel: '' }))
    await ok(api.relations.create(itir, { otherId: sato, label: 'burada yaşıyor', reverseLabel: '' }))
    const story = await ok(api.stories.create(project.id, { title: 'Bekçinin Kızı', description: '' }))
    const second = await ok(api.stories.create(project.id, { title: 'Salgın Kışı', description: '' }))
    const chapter = async (storyId: string, title: string, ...ids: string[]) => {
      const { id } = await ok(api.chapters.create(storyId))
      await ok(api.chapters.save(id, { title, content: text(...ids) }))
    }
    await chapter(story.id, 'Çan Sustuğunda', itir, kule)
    await chapter(story.id, 'Bekçi', itir, omer, bahce)
    await chapter(story.id, 'Taşın Dili', omer, dil)
    await chapter(second.id, 'İlk Kar', cemil, nesrin)
  }, pictures.length)
}

async function drawImage(name: string, width: number, height: number, hue: number) {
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
    g.arc(w! / 2, h! * 0.38, h! * 0.15, 0, 7)
    g.ellipse(w! / 2, h!, h! * 0.3, h! * 0.42, 0, 0, 7)
    g.fill()
    return canvas.toDataURL('image/png')
  }, [width, height, hue])
  const path = join(dir, name)
  writeFileSync(path, Buffer.from(url.split(',')[1]!, 'base64'))
  return path
}

test('graf çizilir, seçilir, süzülür ve düzeni hatırlar', { timeout: 55000 }, async () => {
  reportFailure()
  await launch()
  await click('Create your first project')
  await fillForm('İskeletler Şatosu', '', 'Create project')
  await page.locator('.volume').click()
  await menu('Graph')
  await main().getByText('appear here as you add them').waitFor()
  await menu('Library')
  await seed([await drawImage('a.png', 300, 400, 350), await drawImage('b.png', 300, 400, 30), await drawImage('c.png', 300, 400, 200), await drawImage('d.png', 400, 300, 220)])

  await page.locator('.volume').click()
  await menu('Graph')
  await page.locator('.graph-node img').nth(3).waitFor()
  expect(await page.locator('.graph-node').count()).toBe(13)
  expect(await page.locator('.graph-edges line[data-kind="relation"]').count()).toBe(4)
  const area = (await page.locator('.graph-canvas').boundingBox())!
  for (const each of await page.locator('.graph-node').all()) {
    const at = (await each.boundingBox())!
    expect(at.x + at.width / 2).toBeGreaterThan(area.x)
    expect(at.x + at.width / 2).toBeLessThan(area.x + area.width)
    expect(at.y).toBeGreaterThan(area.y)
    expect(at.y + at.height).toBeLessThan(area.y + area.height)
  }
  await shot('27-graf')

  // Seçmek komşuları gösterir; ilişki adı seçilenin gözünden yazılır.
  const itir = node('Itır')
  await itir.click()
  const panel = page.locator('.graph-panel')
  await panel.getByText('ustası').waitFor()
  await page.locator('.graph-edges text', { hasText: 'annesi' }).waitFor()
  // Panel açılınca seçilenin bütün komşuları ekranda kalır.
  await page.waitForTimeout(700)
  const stage = (await page.locator('.graph-canvas').boundingBox())!
  for (const name of ['Itır', 'Ömer Kalfa', 'Nesrin', 'Kuzey Şatosu', 'Bekçi', 'Çan Sustuğunda']) {
    const at = (await node(name).boundingBox())!
    expect(at.x + at.width / 2, name).toBeGreaterThan(stage.x)
    expect(at.x + at.width / 2, name).toBeLessThan(stage.x + stage.width)
  }
  await shot('28-graf-secili')
  // Seçili düğüm renkli, ötekiler üzerine gelinene kadar siyah beyaz
  const filter = (name: string) => page.locator('.graph-node', { hasText: name }).locator('img').evaluate((img) => getComputedStyle(img).filter)
  expect(await filter('Itır')).toBe('none')
  expect(await filter('Ömer Kalfa')).toBe('grayscale(1)')
  await page.locator('.graph-node', { hasText: 'Ömer Kalfa' }).hover()
  await expect.poll(() => filter('Ömer Kalfa')).toBe('none')
  await panel.getByRole('button', { name: 'Ömer Kalfa' }).click()
  await panel.getByText('çırağı').waitFor()
  await click('Close')

  // Süzgeçler
  await click('Chapters')
  expect(await page.locator('.graph-node').count()).toBe(9)
  await click('Chapters')
  await page.getByLabel('Story', { exact: true }).selectOption({ label: 'Salgın Kışı' })
  expect(await page.locator('.graph-node').count()).toBe(3)
  await page.getByLabel('Story', { exact: true }).selectOption({ label: 'All stories' })

  // Elle taşınan yerinde kalır ve sürüklemek seçmez.
  const before = (await node('Kemik Dili').boundingBox())!
  const x = before.x + before.width / 2
  await page.mouse.move(x, before.y + 10)
  await page.mouse.down()
  await page.mouse.move(x + 30, before.y + 40, { steps: 4 })
  await page.mouse.up()
  expect(await panel.count()).toBe(0)
  const after = (await node('Kemik Dili').boundingBox())!
  expect(after.x - before.x).toBeCloseTo(30, 0)
  const offset = async () => {
    const [a, b] = [(await node('Kemik Dili').boundingBox())!, (await node('Itır').boundingBox())!]
    return (a.x - b.x) / b.width
  }
  const moved = await offset()

  // Sayfa açılır, grafa dönülür, düzen aynı kalır.
  await itir.dblclick()
  await click('Back to graph')
  await node('Kemik Dili').waitFor()
  expect(await page.evaluate(() => Object.keys(localStorage).some((key) => key.startsWith('graph:')))).toBe(true)
  await click('Rearrange')
  expect(await offset()).not.toBeCloseTo(moved, 2)

  // Yakınlaştırma ve bölüm açma
  await click('Zoom in')
  await click('Fit')
  await node('İlk Kar').click()
  await click('Open chapter')
  await page.getByRole('textbox', { name: 'Chapter text' }).waitFor()
  await main().getByText('İlk Kar').waitFor()
  expect(remote).toEqual([])
  expect(problems).toEqual([])
})
