import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, expect, test } from 'vitest'
import { chapterStore } from '../../src/main/db/chapters'
import { openDatabase } from '../../src/main/db/database'
import { entryStore } from '../../src/main/db/entries'
import { migrations } from '../../src/main/db/migrations'
import { projectStore } from '../../src/main/db/projects'
import { storyStore } from '../../src/main/db/stories'
import { versionStore } from '../../src/main/db/versions'
import type { DocNode } from '../../src/shared/types'

let dir: string
let db: DatabaseSync

const doc = (text: string, entryId?: string): DocNode => ({
  type: 'doc',
  content: [{
    type: 'paragraph',
    content: [{ type: 'text', text, ...(entryId && { marks: [{ type: 'entryLink', attrs: { entryId } }] }) }]
  }]
})
const long = (count: number) => Array.from({ length: count }, (_, i) => `söz${i}`).join(' ')

function setup(database = db) {
  const project = projectStore(database).create({ title: 'Dünya', description: '' })
  const story = storyStore(database).create(project.id, { title: 'Roman', description: '' })
  const chapters = chapterStore(database)
  const { id } = chapters.create(story.id)
  const save = (text: string, title = 'Eşik') => chapters.save(id, { title, content: doc(text) })
  return { project, chapters, id, save, versions: versionStore(database) }
}
/** Son sürümün üzerinden bu kadar dakika geçmiş gibi yapar. */
const wait = (minutes: number) =>
  db.prepare('UPDATE chapter_versions SET taken_at = ?').run(new Date(Date.now() - minutes * 60_000).toISOString())
const ago = (hours: number) => new Date(Date.now() - hours * 3_600_000).toISOString()

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'writersnook-'))
  db = openDatabase(join(dir, 'test.db'))
})
afterEach(() => {
  db.close()
  rmSync(dir, { recursive: true, force: true })
})

test('eski metin en çok on dakikada bir saklanır', () => {
  const { id, save, versions } = setup()
  save('bir')
  expect(versions.list(id)).toEqual([])
  save('bir iki')
  save('bir iki üç')
  expect(versions.list(id)).toMatchObject([{ title: 'Eşik', wordCount: 1 }])
  wait(11)
  save('bir iki üç')
  expect(versions.list(id)).toHaveLength(1)
  save('bir iki üç dört')
  expect(versions.list(id).map((version) => version.wordCount)).toEqual([3, 1])
  expect(versions.get(versions.list(id)[0]!.id).content).toEqual(doc('bir iki üç'))
})

test('büyük bir parça silinince beklemeden saklanır', () => {
  const { id, save, versions } = setup()
  save('bir')
  save(long(80))
  expect(versions.list(id)).toHaveLength(1)
  save('')
  expect(versions.list(id).map((version) => version.wordCount)).toEqual([80, 1])
})

test('geri getirince şu anki metin saklanır, başlık ve bağlar da döner', () => {
  const { project, chapters, id, save, versions } = setup()
  const entries = entryStore(db)
  const entry = entries.create(project.id, 'character')
  chapters.save(id, { title: 'İlk', content: doc('Itır geldi', entry.id) })
  save('bambaşka', 'Son')
  expect(entries.mentions(entry.id).chapters).toEqual([])
  const [first] = versions.list(id)
  versions.restore(first!.id)
  expect(chapters.get(id)).toMatchObject({ title: 'İlk', wordCount: 2, content: doc('Itır geldi', entry.id) })
  expect(entries.mentions(entry.id).chapters).toMatchObject([{ id }])
  expect(versions.list(id).map((version) => version.title)).toEqual(['Son', 'İlk'])
  // Silinmiş bölüme yazılmaz.
  chapters.remove(id)
  expect(() => versions.restore(first!.id)).toThrow('Chapter not found')
  expect(() => versions.restore('yok')).toThrow('Version not found')
})

test('bir haftadan eski günlerin son sürümü kalır, büyük silmelerden öncekiler hep durur', () => {
  const { id, save, versions } = setup()
  const add = (name: string, hours: number, kept = 0) =>
    db.prepare(
      `INSERT INTO chapter_versions (id, chapter_id, title, content, word_count, saved_at, taken_at, kept)
       VALUES (?, ?, '', '{"type":"doc"}', 1, ?, ?, ?)`
    ).run(name, id, ago(hours), ago(hours), kept)
  // Gün ortası: saat farkı günü değiştirmesin.
  const noon = 24 * 10 + new Date().getHours() - 12
  add('sabah', noon + 2)
  add('silmeden-önce', noon + 1, 1)
  add('öğle', noon)
  add('dün-a', 26)
  add('dün-b', 25)
  save('bir')
  save('bir iki')
  expect(versions.list(id).slice(1).map((version) => version.id)).toEqual(['dün-b', 'dün-a', 'öğle', 'silmeden-önce'])
})

test('eski veritabanındaki yazı güncellemeden sonra durur ve ilk değişiklikte saklanır', () => {
  const file = join(dir, 'eski.db')
  const old = openDatabase(file, migrations.slice(0, 8))
  const project = projectStore(old).create({ title: 'Dünya', description: '' })
  const story = storyStore(old).create(project.id, { title: 'Roman', description: '' })
  const { id } = chapterStore(old).create(story.id)
  old.prepare('UPDATE chapters SET content = ?, word_count = 2 WHERE id = ?').run(JSON.stringify(doc('eski yazı')), id)
  old.close()

  const updated = openDatabase(file)
  expect(chapterStore(updated).get(id).content).toEqual(doc('eski yazı'))
  chapterStore(updated).save(id, { title: '', content: doc('yeni') })
  const versions = versionStore(updated)
  expect(versions.get(versions.list(id)[0]!.id).content).toEqual(doc('eski yazı'))
  updated.close()
})
