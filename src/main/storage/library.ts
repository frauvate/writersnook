import { copyFileSync, existsSync, mkdirSync, renameSync, rmSync } from 'node:fs'
import { copyFile, mkdir, readdir, rename, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { inspect, isBackup } from '../db/backups'
import { isImageName } from '../image-type'
import { DATABASE, hasLibrary } from './folders'
import { syncFile } from './settings'

/** `accept` ile tanınan dosyaları kopyalar. Yarım kalan geçici adla durur; hedefteki bir yedeğin üzerine yazılmaz. */
export async function copyFiles(from: string, to: string, accept: (name: string) => boolean): Promise<void> {
  if (!existsSync(from)) return
  const names = (await readdir(from)).filter(accept)
  if (names.length) await mkdir(to, { recursive: true })
  for (const name of names) {
    const [source, target] = [join(from, name), join(to, name)]
    const { size } = await stat(source)
    const there = await stat(target).catch(() => null)
    if (there && (there.size === size || isBackup(name))) continue
    await copyFile(source, `${target}.tmp`)
    if ((await stat(`${target}.tmp`)).size !== size) throw new Error(`${name} could not be copied completely.`)
    await rename(`${target}.tmp`, target)
  }
}

export const copyImages = (from: string, to: string): Promise<void> => copyFiles(from, to, isImageName)

/** Veritabanı en son ve denetlenerek yerine konur: yarım kalan bir kopya kitaplık sanılmaz. */
function placeDatabase(dir: string, write: (path: string) => void): void {
  const target = join(dir, DATABASE)
  if (['', '-wal', '-shm'].some((end) => existsSync(target + end))) {
    throw new Error('This folder already has WritersNook files in it. Choose another folder.')
  }
  mkdirSync(dir, { recursive: true })
  const temporary = `${target}.tmp`
  rmSync(temporary, { force: true })
  try {
    write(temporary)
    inspect(temporary, () => undefined, 'The copy')
    syncFile(temporary)
    renameSync(temporary, target)
  } finally {
    rmSync(temporary, { force: true })
  }
}

/** Kitaplığı görselleri ve yedekleriyle kopyalar. Eskisine dokunmaz. */
export async function copyLibrary(from: string, to: string): Promise<void> {
  if (hasLibrary(to)) throw new Error('This folder already has a library in it.')
  await copyImages(join(from, 'images'), join(to, 'images'))
  await copyFiles(join(from, 'backups'), join(to, 'backups'), isBackup)
  placeDatabase(to, (path) => {
    const db = new DatabaseSync(join(from, DATABASE), { readOnly: true })
    try {
      db.prepare('VACUUM INTO ?').run(path)
    } finally {
      db.close()
    }
  })
}

/** Yazıların diski kaybolduysa yedekten yeni bir kitaplık kurar. */
export async function libraryFromBackup(folder: string, name: string, to: string): Promise<void> {
  if (hasLibrary(to)) throw new Error('This folder already has a library in it.')
  await copyImages(join(folder, 'images'), join(to, 'images'))
  placeDatabase(to, (path) => copyFileSync(join(folder, name), path))
}
