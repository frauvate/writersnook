import { copyFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from 'vitest'
import type { Bridge } from '../../src/shared/api'
import { app, click, dir, fillForm, item, launch, menu, page, problems, remote, reportFailure, shot } from './helpers'

const saveTo = (path: string | null) =>
  app!.evaluate(({ dialog }, filePath) => {
    dialog.showSaveDialog = async () => ({ canceled: !filePath, filePath: filePath ?? '' })
  }, path)

/** Elle bakılacak kopyalar */
const keep = (path: string, name: string) => {
  const out = process.env['SCREENSHOT_DIR']
  if (out) copyFileSync(path, join(out, name))
}

test('hikaye, bölüm ve sayfa Word ve PDF olarak aktarılır', { timeout: 55000 }, async () => {
  reportFailure()
  await launch()
  await click('Create your first project')
  await fillForm('İskeletler Şatosu', '', 'Create project')
  const picture = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 1200
    canvas.height = 900
    const g = canvas.getContext('2d')!
    const sky = g.createLinearGradient(0, 0, 0, 900)
    sky.addColorStop(0, '#26304a')
    sky.addColorStop(1, '#8a3b30')
    g.fillStyle = sky
    g.fillRect(0, 0, 1200, 900)
    g.fillStyle = '#080606'
    for (const [x, w, h] of [[200, 160, 420], [360, 420, 280], [780, 110, 560]]) g.fillRect(x!, 900 - h!, w!, h!)
    return canvas.toDataURL('image/webp')
  })
  const file = join(dir, 'kapak.webp')
  writeFileSync(file, Buffer.from(picture.split(',')[1]!, 'base64'))
  await app!.evaluate(({ dialog }, path) => {
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [path] })
  }, file)

  await page.evaluate(async () => {
    const api = (globalThis as unknown as { api: Bridge }).api
    const ok = async <T>(result: Promise<{ ok: true; value: T } | { ok: false; error: string }>): Promise<T> => {
      const settled = await result
      if (!settled.ok) throw new Error(settled.error)
      return settled.value
    }
    const text = (value: string, ...marks: string[]) => ({ type: 'text', text: value, ...(marks.length && { marks: marks.map((type) => ({ type })) }) })
    const p = (...content: object[]) => ({ type: 'paragraph', content })
    const long = 'Şatonun çanı o gece üç kez çaldı, sonra bir daha hiç çalmadı. Işıklar birer birer sönerken Itır, avluda kalan son meşaleyi eline aldı ve bahçeye inen basamakları saymaya başladı. Kırk ikinci basamak yoktu; yerinde yalnızca soğuk, ıslak bir toprak kokusu vardı. '
    const project = (await ok(api.projects.list()))[0]!
    const story = await ok(api.stories.create(project.id, { title: 'Kemik Bahçesi', description: 'Summary' }))
    const chapter = async (title: string, content: object[], image?: string) => {
      const { id } = await ok(api.chapters.create(story.id))
      await ok(api.chapters.save(id, { title, content: { type: 'doc', content } as never }))
      if (image) await ok(api.chapters.setImage(id, { name: image, crop: null }))
    }
    const name = (await ok(api.images.pick()))!
    await chapter('Çan Sustuğunda', [
      p(text('Kuzey Şatosu')),
      { type: 'paragraph', attrs: { dropCap: true }, content: [text(long.repeat(2))] },
      { type: 'paragraph', attrs: { dropCap: true }, content: [text('— Kim var orada, dedi. Sesi taşlara çarpıp geri döndü. '), text('Kimse', 'italic'), text(' yanıt vermedi. ' + long)] },
      { type: 'horizontalRule' },
      p(text('Sabah olduğunda bahçede yeni bir mezar vardı.', 'bold')),
      ...Array.from({ length: 9 }, () => p(text(long)))
    ], name)
    await chapter('Bekçi', [
      { type: 'heading', attrs: { level: 2 }, content: [text('Eşyalar')] },
      { type: 'orderedList', content: ['Anahtar', 'Mum'].map((value) => ({ type: 'listItem', content: [p(text(value))] })) },
      { type: 'bulletList', content: [{ type: 'listItem', content: [p(text('Taş')), { type: 'bulletList', content: [{ type: 'listItem', content: [p(text('Mezar taşı'))] }] }] }] },
      { type: 'blockquote', content: [p(text('Ölüler unutmaz.'))] },
      p(text(long))
    ])
    const entry = await ok(api.entries.create(project.id, 'character'))
    await ok(api.entries.save(entry.id, { title: 'Itır', tagline: 'Şatonun son bekçisi', category: '', content: { type: 'doc', content: [p(text(long))] } as never }))
    await ok(api.entries.setImage(entry.id, { name, crop: null }))
  })

  await page.locator('.volume').click()
  await menu('Kemik Bahçesi')
  await click('Export')
  await page.getByRole('dialog').getByText('II. Bekçi').waitFor()
  await page.waitForTimeout(250)
  await shot('37-disa-aktar')

  // Yer seçmekten vazgeçmek pencereyi kapatmaz ve dosya yazmaz.
  await saveTo(null)
  await click('Choose location and export')
  await page.getByRole('button', { name: 'Choose location and export' }).waitFor()

  const word = join(dir, 'hikaye.docx')
  await saveTo(word)
  await click('Choose location and export')
  await page.getByText('Exported').waitFor()
  await shot('38-disa-aktarildi')
  expect(readFileSync(word).subarray(0, 2).toString()).toBe('PK')
  keep(word, 'hikaye.docx')
  await click('Close')

  const pdf = join(dir, 'hikaye.pdf')
  await saveTo(pdf)
  await click('Export')
  await page.getByLabel('PDF').check()
  await page.getByLabel('Page size').selectOption('A5')
  await click('Choose location and export')
  await page.getByText('Exported').waitFor()
  expect(readFileSync(pdf).subarray(0, 5).toString()).toBe('%PDF-')
  keep(pdf, 'hikaye.pdf')
  await click('Close')

  // Markdown: görseller yandaki klasörde, sayfa boyutu sorulmaz.
  const markdown = join(dir, 'hikaye.md')
  await saveTo(markdown)
  await click('Export')
  await page.getByLabel('Markdown').check()
  expect(await page.getByLabel('Page size').count()).toBe(0)
  await shot('50-markdown')
  await click('Choose location and export')
  await page.getByText('Exported').waitFor()
  const written = readFileSync(markdown, 'utf8')
  expect(written).toContain('# Kemik Bahçesi\n\n## I. Çan Sustuğunda\n\n![](<hikaye-images/1.jpg>)\n\nKuzey Şatosu\n')
  expect(written).toContain('*Kimse* yanıt vermedi.')
  expect(written).toContain('- Taş\n  - Mezar taşı\n\n> Ölüler unutmaz.')
  expect(readFileSync(join(dir, 'hikaye-images', '1.jpg')).subarray(0, 3).toString('hex')).toBe('ffd8ff')
  keep(markdown, 'hikaye.md')
  await click('Close')

  // Yazılamayan yer anlaşılır bir hata verir, pencere açık kalır.
  await saveTo(join(dir, 'olmayan', 'x.pdf'))
  await click('Export')
  await click('Choose location and export')
  await page.getByRole('dialog').getByRole('alert').waitFor()
  await click('Cancel')

  // Tek bölüm ve karakter sayfası; az önce yazılan da girer.
  await item('Bekçi').click()
  await page.getByRole('textbox', { name: 'Chapter text' }).click()
  await page.keyboard.type('Yenisöz ')
  const chapter = join(dir, 'bolum.pdf')
  await saveTo(chapter)
  await click('Export')
  await page.getByLabel('PDF').check()
  await click('Choose location and export')
  await page.getByText('Exported').waitFor()
  keep(chapter, 'bolum.pdf')
  await click('Close')
  await menu('Characters')
  await page.locator('.gallery-item, .contents-main').first().click()
  for (const [format, name] of [['PDF', 'karakter.pdf'], ['Word', 'karakter.docx']] as const) {
    await saveTo(join(dir, name))
    await click('Export')
    await page.getByLabel(format).check()
    await click('Choose location and export')
    await page.getByText('Exported').waitFor()
    expect(existsSync(join(dir, name))).toBe(true)
    keep(join(dir, name), name)
    await click('Close')
  }
  // Gizli pencereler kapanmış olmalı.
  expect(await app!.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length)).toBe(1)
  expect(remote).toEqual([])
  expect(problems).toEqual([])
})
