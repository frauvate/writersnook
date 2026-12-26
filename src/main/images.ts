import { dialog } from 'electron'
import { randomUUID } from 'node:crypto'
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { Stores } from '../shared/api'
import { imageType } from './image-type'

export { isImageName } from './image-type'

const MAX_BYTES = 30 * 1024 * 1024

/**
 * Seçilen görseller rastgele adla kopyalanır ve hiç silinmez.
 * Böylece eski bir veritabanı yedeğine dönülürse görselleri de yerinde olur.
 */
export function imageStore(dir: string): Stores['images'] {
  return {
    async pick() {
      const { canceled, filePaths } = await dialog.showOpenDialog({
        title: 'Görsel seç',
        properties: ['openFile'],
        filters: [{ name: 'Görseller', extensions: ['jpg', 'jpeg', 'png', 'webp', 'gif'] }]
      })
      const source = filePaths[0]
      if (canceled || !source) return null
      if ((await stat(source)).size > MAX_BYTES) throw new Error('Görsel 30 MB’tan büyük. Daha küçük bir dosya seç.')

      const bytes = await readFile(source)
      const type = imageType(bytes)
      if (!type) throw new Error('Bu dosya açılamadı. JPG, PNG, WebP veya GIF seç.')
      const name = `${randomUUID()}.${type}`
      await mkdir(dir, { recursive: true })
      await writeFile(join(dir, name), bytes, { flag: 'wx', flush: true })
      return name
    }
  }
}
