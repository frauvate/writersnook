import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, parse } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, expect, test } from 'vitest'
import { copyDatabase, listBackups } from '../../src/main/db/backups'
import { openDatabase } from '../../src/main/db/database'
import { projectStore } from '../../src/main/db/projects'
import { backupFolder, checkFolder, isInside, isSynced, libraryFolder } from '../../src/main/storage/folders'
import { copyLibrary, libraryFromBackup } from '../../src/main/storage/library'
import { readSettings, writeSettings } from '../../src/main/storage/settings'

const IMAGE = '0b8f7a52-6c1e-4d7e-9a53-1f2e3d4c5b6a.png'
let dir: string
beforeEach(() => (dir = mkdtempSync(join(tmpdir(), 'nook-storage-'))))
afterEach(() => rmSync(dir, { recursive: true, force: true }))

function library(name: string, title: string) {
  const at = join(dir, name)
  const db = openDatabase(join(at, 'writersnook.db'))
  projectStore(db).create({ title, description: '' })
  mkdirSync(join(at, 'images'))
  writeFileSync(join(at, 'images', IMAGE), 'görsel')
  writeFileSync(join(at, 'images', 'baska.txt'), 'x')
  copyDatabase(db, join(at, 'backups', 'gunluk-2026-01-01.db'))
  return { at, db }
}
const titles = (at: string) => {
  const db = new DatabaseSync(join(at, 'writersnook.db'), { readOnly: true })
  const rows = projectStore(db).list().map((project) => project.title)
  db.close()
  return rows
}

test('ayar dosyası: yoksa null, bozuksa hata', () => {
  const file = join(dir, 'ayar', 'location.json')
  expect(readSettings(file)).toBeNull()
  const settings = { data: join(dir, 'Yazılar İ'), backups: null }
  writeSettings(file, settings)
  expect(readSettings(file)).toEqual(settings)
  for (const bad of ['', '{', 'null', '{"data":"goreli","backups":null}', `{"data":${JSON.stringify(dir)}}`]) {
    writeFileSync(file, bad)
    expect(() => readSettings(file)).toThrow('could not be read')
  }
})

test('dolu klasörde ve disk kökünde kendi alt klasörümüz kullanılır', () => {
  const empty = join(dir, 'bos')
  mkdirSync(empty)
  expect(libraryFolder(empty)).toBe(empty)
  expect(libraryFolder(dir)).toBe(join(dir, 'WritersNook Library'))
  expect(backupFolder(dir)).toBe(join(dir, 'WritersNook Backups'))
  const root = parse(dir).root
  expect(libraryFolder(root)).toBe(join(root, 'WritersNook Library'))
  const { at, db } = library('kitaplik', 'Şato')
  db.close()
  expect(libraryFolder(at)).toBe(at)
  // Yedekler yazıların klasörüne karışmaz, eski yedek klasörü yeniden seçilebilir.
  expect(backupFolder(at)).toBe(join(at, 'WritersNook Backups'))
  expect(backupFolder(join(at, 'backups'))).toBe(join(at, 'backups'))
})

test('uygun olmayan klasörler', () => {
  const app = join(dir, 'app')
  expect(() => checkFolder(join(app, 'yazilar'), app)).toThrow('installed in')
  expect(existsSync(app)).toBe(false)
  expect(() => checkFolder('\\\\sunucu\\pay', null)).toThrow('Network')
  writeFileSync(join(dir, 'dosya'), '')
  expect(() => checkFolder(join(dir, 'dosya', 'alt'), null)).toThrow('cannot write')
  checkFolder(join(dir, 'yeni'), app)
  expect(readdirSync(join(dir, 'yeni'))).toEqual([])
  expect(isInside(join(dir, 'application'), app)).toBe(false)
  expect([isSynced('C:\\Users\\a\\OneDrive\\Yazı'), isSynced('E:\\Dropbox'), isSynced('E:\\Yazılar')]).toEqual([true, true, false])
})

test('taşıma her şeyi kopyalar, eskisi açıkken de ve ona dokunmadan', async () => {
  const { at, db } = library('eski', 'Şato')
  const target = join(dir, 'yeni')
  // Yarım kalmış bir kopyanın üstüne
  mkdirSync(join(target, 'images'), { recursive: true })
  writeFileSync(join(target, 'images', IMAGE), 'gö')
  writeFileSync(join(target, 'writersnook.db.tmp'), 'yarım')
  await copyLibrary(at, target)
  expect(titles(target)).toEqual(['Şato'])
  expect(readdirSync(target).sort()).toEqual(['backups', 'images', 'writersnook.db'])
  expect(readdirSync(join(target, 'images'))).toEqual([IMAGE])
  expect(readFileSync(join(target, 'images', IMAGE), 'utf8')).toBe('görsel')
  expect(listBackups([join(target, 'backups')])).toHaveLength(1)
  projectStore(db).create({ title: 'Eskide devam', description: '' })
  expect(titles(at)).toEqual(['Şato', 'Eskide devam'])
  await expect(copyLibrary(at, target)).rejects.toThrow('already')
  expect(titles(target)).toEqual(['Şato'])
  db.close()
})

test('bozuk kaynak kopyalanmış sayılmaz', async () => {
  mkdirSync(join(dir, 'eski'))
  writeFileSync(join(dir, 'eski', 'writersnook.db'), 'bozuk '.repeat(1000))
  await expect(copyLibrary(join(dir, 'eski'), join(dir, 'yeni'))).rejects.toThrow()
  expect(existsSync(join(dir, 'yeni', 'writersnook.db'))).toBe(false)
  writeFileSync(join(dir, 'yeni', 'writersnook.db-wal'), 'artık')
  const { at, db } = library('saglam', 'Şato')
  db.close()
  await expect(copyLibrary(at, join(dir, 'yeni'))).rejects.toThrow('already has WritersNook files')
})

test('yedekten görselleriyle yeni kitaplık', async () => {
  const { at, db } = library('eski', 'Şato')
  db.close()
  const backups = join(dir, 'yedek')
  mkdirSync(join(backups, 'images'), { recursive: true })
  writeFileSync(join(backups, 'images', IMAGE), 'görsel')
  writeFileSync(join(backups, 'gunluk-2026-01-01.db'), readFileSync(join(at, 'backups', 'gunluk-2026-01-01.db')))
  await libraryFromBackup(backups, 'gunluk-2026-01-01.db', join(dir, 'yeni'))
  expect(titles(join(dir, 'yeni'))).toEqual(['Şato'])
  expect(existsSync(join(dir, 'yeni', 'images', IMAGE))).toBe(true)
  await expect(libraryFromBackup(backups, 'gunluk-2026-01-01.db', at)).rejects.toThrow('already')
})
