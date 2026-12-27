import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { basename, dirname, join, relative, isAbsolute } from 'node:path'
import { randomUUID } from 'node:crypto'
import { listBackups } from '../db/backups'

export const DATABASE = 'writersnook.db'
/** Uygulamanın kurulduğu klasörün adı "WritersNook", karışmasınlar. */
const LIBRARY = 'WritersNook Library'
const BACKUPS = 'WritersNook Backups'

export const hasLibrary = (dir: string): boolean => existsSync(join(dir, DATABASE))

/** Disk kökü veya içinde başka dosyalar olan bir klasör seçilirse kendi alt klasörümüz kullanılır. */
function ownFolder(picked: string, name: string, isOurs: (dir: string) => boolean): string {
  if (isOurs(picked) || basename(picked) === name) return picked
  const root = dirname(picked) === picked
  return !root && (!existsSync(picked) || readdirSync(picked).length === 0) ? picked : join(picked, name)
}
export const libraryFolder = (picked: string): string => ownFolder(picked, LIBRARY, hasLibrary)
export const backupFolder = (picked: string): string =>
  ownFolder(picked, BACKUPS, (dir) => !hasLibrary(dir) && listBackups([dir]).length > 0)

export function isInside(path: string, parent: string): boolean {
  const way = relative(parent, path)
  return !way.startsWith('..') && !isAbsolute(way)
}

/** Eşitleme programları açık veritabanını bozabilir. */
export const isSynced = (path: string): boolean =>
  /[\\/](onedrive|dropbox|google ?drive|my drive|icloud ?drive|yandex\.?disk)\b/i.test(path)

/** Klasörü oluşturur ve yazılabildiğini dener. */
export function checkFolder(path: string, appFolder: string | null): void {
  if (/^[\\/]{2}/.test(path)) throw new Error('Network folders are not reliable enough for this. Choose a folder on a disk in this computer.')
  if (appFolder && isInside(path, appFolder)) {
    throw new Error('This is inside the folder the app is installed in, which is emptied when the app is removed. Choose another folder.')
  }
  const probe = join(path, `.nook-${randomUUID()}`)
  try {
    mkdirSync(path, { recursive: true })
    writeFileSync(probe, 'x', { flag: 'wx' })
    rmSync(probe)
  } catch (error) {
    throw new Error(`The app cannot write to ${path}. ${error instanceof Error ? error.message : ''}`)
  }
}
