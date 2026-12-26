import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, expect, test } from 'vitest'
import { chapterStore } from '../../src/main/db/chapters'
import { dailyBackup } from '../../src/main/db/daily-backup'
import { openDatabase } from '../../src/main/db/database'
import { entryStore } from '../../src/main/db/entries'
import { projectStore } from '../../src/main/db/projects'
import { storyStore } from '../../src/main/db/stories'
import { trashStore } from '../../src/main/db/trash'
import { imageType, isImageName } from '../../src/main/image-type'
import { countWords, plainText } from '../../src/shared/text'
import type { DocNode } from '../../src/shared/types'

let dir: string
let file: string
let db: DatabaseSync

const doc = (...texts: string[]): DocNode => ({
  type: 'doc',
  content: texts.map((text) => ({ type: 'paragraph', content: [{ type: 'text', text }] }))
})

function setup() {
  const project = projectStore(db).create({ title: 'Dünya', description: '' })
  const story = storyStore(db).create(project.id, { title: 'Roman', description: '' })
  return { project, story, chapters: chapterStore(db), stories: storyStore(db), trash: trashStore(db) }
}

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'writersnook-'))
  file = join(dir, 'test.db')
  db = openDatabase(file)
})
afterEach(() => {
  db.close()
  rmSync(dir, { recursive: true, force: true })
})

test('bölüm içeriği aynen geri okunur, kelimeler sayılır', () => {
  const { project, story, chapters, stories } = setup()
  const { id } = chapters.create(story.id)
  const content = doc('Ankara’da kar yağıyordu.', '— Gel, dedi.')
  expect(chapters.save(id, { title: 'Kış', content }).wordCount).toBe(5)
  expect(chapters.get(id)).toMatchObject({ title: 'Kış', content })
  expect(stories.list(project.id)[0]).toMatchObject({ chapterCount: 1, wordCount: 5 })
})

test('geçersiz içerik eski yazının üzerine yazılmaz', () => {
  const { story, chapters } = setup()
  const { id } = chapters.create(story.id)
  chapters.save(id, { title: 'A', content: doc('değerli') })
  expect(() => chapters.save(id, { title: 'A', content: null as unknown as DocNode })).toThrow('kaydedilmedi')
  expect(chapters.get(id).content).toEqual(doc('değerli'))
})

test('sıralama değişir, eksik veya yabancı listeyle değişmez', () => {
  const { story, chapters } = setup()
  const [a, b, c] = [1, 2, 3].map(() => chapters.create(story.id).id) as [string, string, string]
  chapters.reorder(story.id, [c, a, b])
  expect(chapters.list(story.id).map((x) => x.id)).toEqual([c, a, b])
  expect(() => chapters.reorder(story.id, [a, b])).toThrow()
  expect(() => chapters.reorder(story.id, [a, a, b])).toThrow()
  expect(chapters.list(story.id).map((x) => x.id)).toEqual([c, a, b])
})

test('silinen bölüm sona döner; silinen hikaye içeriğiyle geri gelir', () => {
  const { project, story, chapters, stories, trash } = setup()
  const a = chapters.create(story.id).id
  const b = chapters.create(story.id).id
  chapters.remove(a)
  expect(() => chapters.save(a, { title: '', content: doc('x') })).toThrow('bulunamadı')
  expect(trash.list()).toMatchObject([{ kind: 'chapter', id: a, parent: 'Roman' }])

  stories.remove(story.id)
  expect(trash.list()).toMatchObject([{ kind: 'story', id: story.id, parent: 'Dünya' }])
  trash.restore('story', story.id)
  trash.restore('chapter', a)
  expect(chapters.list(story.id).map((x) => x.id)).toEqual([b, a])
  expect(stories.list(project.id)).toHaveLength(1)
  expect(trash.list()).toEqual([])
  expect(() => trash.restore('chapter', a)).toThrow()
})

test('günlük yedek günde bir alınır, eskiler temizlenir, diğer dosyalara dokunulmaz', () => {
  setup()
  const backups = join(dir, 'backups')
  mkdirSync(backups)
  writeFileSync(join(backups, 'v1-onemli.db'), 'x')
  writeFileSync(join(backups, 'gunluk-2026-01-03.db.tmp'), 'yarım')
  for (let day = 1; day <= 5; day++) dailyBackup(db, file, new Date(2026, 0, day), 3)
  dailyBackup(db, file, new Date(2026, 0, 5, 23), 3)
  expect(readdirSync(backups).sort()).toEqual([
    'gunluk-2026-01-03.db', 'gunluk-2026-01-04.db', 'gunluk-2026-01-05.db', 'v1-onemli.db'
  ])
  const copy = new DatabaseSync(join(backups, 'gunluk-2026-01-05.db'))
  expect(projectStore(copy).list()).toHaveLength(1)
  copy.close()
})

test('kelime sayımı', () => {
  expect(countWords("Ankara'da gide-gele 3 gün — işte…")).toBe(5)
  expect(countWords('  — … ')).toBe(0)
  expect(
    plainText({
      type: 'doc',
      content: [
        { type: 'blockquote', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'bir' }, { type: 'text', text: 'leşik' }] }] },
        { type: 'horizontalRule' },
        { type: 'paragraph', content: [{ type: 'text', text: 'iki' }, { type: 'hardBreak' }, { type: 'text', text: 'üç' }] }
      ]
    })
  ).toBe('birleşik\niki\nüç')
})

test('kayıtlar: içerik, Türkçe sıralama ve tür ayrımı', () => {
  const { project } = setup()
  const entries = entryStore(db)
  for (const title of ['Zeynep', 'Çınar', 'Cem', 'Işıl', 'İnci']) {
    const { id } = entries.create(project.id, 'character')
    entries.save(id, { title, tagline: 'rol', category: 'Ana karakter', content: doc('metin') })
  }
  entries.create(project.id, 'wiki')
  const list = entries.list(project.id, 'character')
  expect(list.map((e) => e.title)).toEqual(['Cem', 'Çınar', 'Işıl', 'İnci', 'Zeynep'])
  expect(entries.get(list[0]!.id)).toMatchObject({ tagline: 'rol', content: doc('metin') })
  expect(entries.list(project.id)).toHaveLength(6)
  expect(() => entries.save(list[0]!.id, { title: 'x' } as never)).toThrow('kaydedilmedi')
})

test('üst mekan: döngü, başka proje ve silinmiş üst', () => {
  const { project, trash } = setup()
  const entries = entryStore(db)
  const [city, house, room] = [1, 2, 3].map(() => entries.create(project.id, 'location').id) as [string, string, string]
  entries.setParent(house, city)
  entries.setParent(room, house)
  expect(() => entries.setParent(city, room)).toThrow('taşınamaz')
  expect(() => entries.setParent(city, city)).toThrow('taşınamaz')
  const other = projectStore(db).create({ title: 'Başka', description: '' })
  expect(() => entries.setParent(entries.create(other.id, 'location').id, city)).toThrow('seçilemez')

  entries.remove(house)
  expect(entries.get(room).parentId).toBeNull()
  expect(() => entries.setParent(city, room)).toThrow('taşınamaz')
  trash.restore('location', house)
  expect(entries.get(room).parentId).toBe(house)
})

test('hikaye bağları: silinen hikaye geri gelince bağ korunur', () => {
  const { project, story, stories, trash } = setup()
  const entries = entryStore(db)
  const second = stories.create(project.id, { title: 'İkinci', description: '' })
  const { id } = entries.create(project.id, 'character')
  expect(entries.setStories(id, [story.id, second.id]).storyIds).toHaveLength(2)
  stories.remove(story.id)
  expect(entries.setStories(id, []).storyIds).toEqual([])
  trash.restore('story', story.id)
  expect(entries.get(id).storyIds).toEqual([story.id])
  const other = projectStore(db).create({ title: 'Başka', description: '' })
  const foreign = stories.create(other.id, { title: 'Yabancı', description: '' })
  expect(() => entries.setStories(id, [foreign.id])).toThrow()
})

test('görsel türü içerikten anlaşılır, dosya adı dışarı çıkamaz', () => {
  expect(imageType(Buffer.from('89504e470d0a1a0a00000000', 'hex'))).toBe('png')
  expect(imageType(Buffer.from('<svg onload=x>'))).toBeNull()
  expect(isImageName('../writersnook.db')).toBe(false)
  expect(isImageName('123e4567-e89b-12d3-a456-426614174000.png')).toBe(true)
})
