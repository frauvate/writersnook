import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, expect, test } from 'vitest'
import { openDatabase } from '../../src/main/db/database'
import { entryStore } from '../../src/main/db/entries'
import { languageOf } from '../../src/shared/text'
import { migrations } from '../../src/main/db/migrations'
import { projectStore } from '../../src/main/db/projects'

let dir: string
let file: string

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'writersnook-'))
  file = join(dir, 'test.db')
})
afterEach(() => rmSync(dir, { recursive: true, force: true }))

test('proje kapanıp açılınca durur', () => {
  let db = openDatabase(file)
  const created = projectStore(db).create({ title: '  Kızıl Işık ', description: 'ğüşiöç' })
  db.close()

  db = openDatabase(file)
  expect(projectStore(db).list()).toEqual([created])
  expect(created.title).toBe('Kızıl Işık')
  db.close()
})

test('düzenleme ve silme', () => {
  const db = openDatabase(file)
  const store = projectStore(db)
  const { id } = store.create({ title: 'Eski', description: '' })
  expect(store.update(id, { title: 'Yeni', description: 'x' }).title).toBe('Yeni')
  store.remove(id)
  expect(store.list()).toEqual([])
  expect(() => store.update(id, { title: 'A', description: '' })).toThrow('Project not found')
  expect(() => store.remove(id)).toThrow('Project not found')
  expect(db.prepare('SELECT title FROM projects').get()).toEqual({ title: 'Yeni' })
  db.close()
})

test('adsız proje kabul edilmez', () => {
  const db = openDatabase(file)
  expect(() => projectStore(db).create({ title: '  ', description: '' })).toThrow('Please enter a name')
  db.close()
})

test('bozuk dosya hata verir ve değiştirilmez', () => {
  writeFileSync(file, 'bu bir veritabanı değil '.repeat(100))
  const before = readFileSync(file)
  expect(() => openDatabase(file)).toThrow()
  expect(readFileSync(file)).toEqual(before)
})

test('daha yeni sürümün veritabanı açılmaz', () => {
  openDatabase(file, [...migrations, 'CREATE TABLE future (id TEXT) STRICT;']).close()
  expect(() => openDatabase(file)).toThrow('newer version')
})

test('şema güncellemesinden önce yedek alınır, hatalı güncelleme geri alınır', () => {
  let db = openDatabase(file)
  projectStore(db).create({ title: 'Değerli', description: '' })
  db.close()

  const broken = 'CREATE TABLE half (id TEXT) STRICT; BOZUK SQL;'
  expect(() => openDatabase(file, [...migrations, broken])).toThrow()

  const backups = readdirSync(join(dir, 'backups'))
  expect(backups).toHaveLength(1)
  const copy = new DatabaseSync(join(dir, 'backups', backups[0]!))
  expect(projectStore(copy).list()[0]?.title).toBe('Değerli')
  copy.close()

  db = openDatabase(file)
  expect(projectStore(db).list()[0]?.title).toBe('Değerli')
  expect(db.prepare("SELECT 1 FROM sqlite_master WHERE name = 'half'").get()).toBeUndefined()
  db.close()
})

test('İngilizceye geçiş yalnızca hazır kategorileri çevirir', () => {
  const file = join(dir, 'eski.db')
  const old = openDatabase(file, migrations.slice(0, 7))
  const { id } = projectStore(old).create({ title: 'Şato', description: '' })
  const entries = entryStore(old)
  const add = (kind: 'character' | 'wiki', category: string) => {
    const entry = entries.create(id, kind)
    old.prepare('UPDATE entries SET category = ? WHERE id = ?').run(category, entry.id)
    return entry.id
  }
  const ids = [add('character', 'Ana karakter'), add('wiki', 'Dil'), add('character', 'Dil'), add('wiki', 'Lanetler')]
  old.close()

  const updated = openDatabase(file)
  expect(ids.map((entry) => entryStore(updated).get(entry).category)).toEqual(['Main character', 'Language', 'Dil', 'Lanetler'])
  updated.close()
})

test('metnin dili Türkçe harflerden anlaşılır', () => {
  expect(languageOf('The light is dim, naïve façade')).toBe('en')
  expect(languageOf('Işıklar söndü')).toBe('tr')
})
