import { closeSync, existsSync, fsyncSync, mkdirSync, openSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, isAbsolute } from 'node:path'

/** Yazıların yeri. Uygulamanın kendi ayar klasöründe durur, yazılarla birlikte taşınmaz. */
export interface StorageSettings {
  data: string
  /** Ayrı bir yedek klasörü. null ise yedekler yazıların yanındaki `backups` klasöründedir. */
  backups: string | null
}

const isPath = (value: unknown): value is string => typeof value === 'string' && isAbsolute(value)

/** Dosya hiç yoksa null döner. Okunamıyorsa hata verir: ilk açılış sanılıp boş kitaplık açılmasın. */
export function readSettings(file: string): StorageSettings | null {
  if (!existsSync(file)) return null
  let value: Partial<StorageSettings> | null = null
  try {
    value = JSON.parse(readFileSync(file, 'utf8')) as Partial<StorageSettings> | null
  } catch {
    // Aşağıda anlatılır.
  }
  if (!isPath(value?.data) || (value.backups !== null && !isPath(value.backups))) {
    throw new Error(`The file that remembers where your writing is could not be read: ${file}`)
  }
  return { data: value.data, backups: value.backups }
}

export function writeSettings(file: string, settings: StorageSettings): void {
  mkdirSync(dirname(file), { recursive: true })
  const temporary = `${file}.tmp`
  writeFileSync(temporary, JSON.stringify(settings, null, 2))
  syncFile(temporary)
  renameSync(temporary, file)
}

/** Yazılanın gerçekten diske indiğinden emin olur. */
export function syncFile(path: string): void {
  const handle = openSync(path, 'r+')
  try {
    fsyncSync(handle)
  } finally {
    closeSync(handle)
  }
}
