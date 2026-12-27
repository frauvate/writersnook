import { app, dialog, shell, type BrowserWindow } from 'electron'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { basename, dirname, extname, join } from 'node:path'
import type { DatabaseSync } from 'node:sqlite'
import type { Stores } from '../../shared/api'
import { defaultCrop, refitCrop } from '../../shared/crop'
import type { ExportInput } from '../../shared/types'
import { imageType } from '../image-type'
import { toHtml } from './html'
import { toMarkdown } from './markdown'
import { collect, type Section } from './source'
import { toWord, type Jpeg } from './word'

const FORMATS = {
  docx: { name: 'Word document', extension: 'docx' },
  pdf: { name: 'PDF', extension: 'pdf' },
  md: { name: 'Markdown', extension: 'md' }
}

/** Windows'un dosya adında kabul etmediği işaretleri çıkarır. */
export const fileName = (title: string): string =>
  title.replace(/[<>:"/\\|?*\p{Cc}]/gu, ' ').replace(/\s+/g, ' ').trim().replace(/[. ]+$/, '').slice(0, 100) || 'Untitled'

/** Gizli sayfada çalışır: görselin seçilen alanını, dosya türü ne olursa olsun JPEG yapar. */
async function drawPicture(url: string, area: string): Promise<{ url: string; width: number; height: number }> {
  const image = new Image()
  image.src = url
  await image.decode()
  const { x, y, width, height } = JSON.parse(area) as { x: number; y: number; width: number; height: number }
  const canvas = document.createElement('canvas')
  canvas.width = Math.min(1800, Math.round(width * image.naturalWidth))
  canvas.height = Math.round((canvas.width * height * image.naturalHeight) / (width * image.naturalWidth))
  const context = canvas.getContext('2d')!
  context.fillStyle = '#fff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.drawImage(
    image,
    x * image.naturalWidth, y * image.naturalHeight, width * image.naturalWidth, height * image.naturalHeight,
    0, 0, canvas.width, canvas.height
  )
  return { url: canvas.toDataURL('image/jpeg', 0.9), width: canvas.width, height: canvas.height }
}

async function imageRatio(url: string): Promise<number> {
  const image = new Image()
  image.src = url
  await image.decode()
  return image.naturalWidth / image.naturalHeight
}

const call = (window: BrowserWindow, work: (...args: string[]) => Promise<unknown>, ...args: string[]) =>
  window.webContents.executeJavaScript(`(${work})(${args.map((arg) => JSON.stringify(arg)).join()})`)

async function prepare(window: BrowserWindow, images: string, picture: NonNullable<Section['picture']>): Promise<Jpeg & { url: string }> {
  const bytes = await readFile(join(images, picture.source.name))
  const url = `data:image/${imageType(bytes)};base64,${bytes.toString('base64')}`
  const { ratio } = picture.shape
  const own = (await call(window, imageRatio, url)) as number
  const area = picture.source.crop
    ? refitCrop(picture.source.crop, own, ratio)
    : defaultCrop(own, ratio, picture.shape.anchorY)
  const drawn = (await call(window, drawPicture, url, JSON.stringify(area))) as { url: string; width: number; height: number }
  return { ...drawn, data: Buffer.from(drawn.url.slice(drawn.url.indexOf(',') + 1), 'base64') }
}

async function toPdf(window: BrowserWindow, html: string, title: string, pageSize: ExportInput['pageSize']): Promise<Buffer> {
  await call(
    window,
    async (body, heading, size) => {
      document.title = heading!
      document.documentElement.dataset['size'] = size
      document.head.append(Object.assign(document.createElement('style'), { textContent: `@page { size: ${size} }` }))
      document.body.innerHTML = body!
      await document.fonts.ready
      await Promise.all([...document.images].map((image) => image.decode()))
    },
    html, title, pageSize
  )
  return window.webContents.printToPDF({ preferCSSPageSize: true, printBackground: true, generateTaggedPDF: true, generateDocumentOutline: true })
}

/** Yazma hatasını anlaşılır hale getirir. */
async function writing(work: Promise<unknown>): Promise<void> {
  try {
    await work
  } catch (error) {
    const { code } = error as NodeJS.ErrnoException
    if (code === 'EBUSY' || code === 'EPERM' || code === 'EACCES') {
      throw new Error('The file could not be written. If it is open in Word or another program, close it and try again.')
    }
    throw error
  }
}

export function exportStore(db: DatabaseSync, images: string, openPage: () => Promise<BrowserWindow>): Stores['exporter'] {
  let last: string | null = null

  return {
    async run(input) {
      const format = Object.hasOwn(FORMATS, input?.format) ? FORMATS[input.format] : null
      if (!format || !['A4', 'A5'].includes(input.pageSize)) throw new Error('Invalid export settings.')
      const doc = collect(db, input)

      const { canceled, filePath } = await dialog.showSaveDialog({
        title: 'Export',
        defaultPath: join(app.getPath('documents'), `${fileName(doc.title)}.${format.extension}`),
        filters: [{ name: format.name, extensions: [format.extension] }]
      })
      if (canceled || !filePath) return null

      let missingPictures = 0
      const window = await openPage()
      let file: Buffer
      try {
        const pictures: ((Jpeg & { url: string }) | null)[] = []
        for (const { picture } of doc.sections) {
          pictures.push(
            picture &&
              (await prepare(window, images, picture).catch((error: unknown) => {
                console.error('export picture', error)
                missingPictures++
                return null
              }))
          )
        }
        if (input.format === 'md') {
          // Markdown görseli içine alamaz: dosyanın yanındaki klasöre konur.
          const folder = `${basename(filePath, extname(filePath))}-images`
          const names = pictures.map((picture, index) => picture && `${folder}/${index + 1}.jpg`)
          file = Buffer.from(toMarkdown(doc, names))
          if (names.some(Boolean)) await writing(mkdir(join(dirname(filePath), folder), { recursive: true }))
          for (const [index, picture] of pictures.entries()) {
            if (picture) await writing(writeFile(join(dirname(filePath), names[index]!), picture.data))
          }
        } else file = input.format === 'docx'
          ? await toWord(doc, input.pageSize, pictures)
          : await toPdf(window, toHtml(doc, pictures.map((picture) => picture?.url ?? null)), doc.title, input.pageSize)
      } finally {
        window.destroy()
      }

      await writing(writeFile(filePath, file))
      last = filePath
      return { path: filePath, missingPictures }
    },

    reveal() {
      if (last) shell.showItemInFolder(last)
      return null
    }
  }
}
