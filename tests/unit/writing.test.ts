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
import { graphStore } from '../../src/main/db/graph'
import { relationStore } from '../../src/main/db/relations'
import { storyStore } from '../../src/main/db/stories'
import { trashStore } from '../../src/main/db/trash'
import { imageType, isImageName } from '../../src/main/image-type'
import { fit, layout, zoomAt } from '../../src/renderer/src/graph/layout'
import { buildGraph, neighbours, visibleIds } from '../../src/renderer/src/graph/model'
import { readingTime } from '../../src/renderer/src/format'
import { defaultCrop, moveCrop, refitCrop, widestCrop, zoomCrop } from '../../src/shared/crop'
import { countWords, matchTitles, plainText } from '../../src/shared/text'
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
  expect(() => chapters.save(id, { title: 'A', content: null as unknown as DocNode })).toThrow('not saved')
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
  expect(() => chapters.save(a, { title: '', content: doc('x') })).toThrow('not found')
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
  for (let day = 1; day <= 5; day++) dailyBackup(db, backups, new Date(2026, 0, day), 3)
  dailyBackup(db, backups, new Date(2026, 0, 5, 23), 3)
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
    entries.save(id, { title, tagline: 'rol', category: 'Main character', content: doc('metin') })
  }
  entries.create(project.id, 'wiki')
  const list = entries.list(project.id, 'character')
  expect(list.map((e) => e.title)).toEqual(['Cem', 'Çınar', 'Işıl', 'İnci', 'Zeynep'])
  expect(entries.get(list[0]!.id)).toMatchObject({ tagline: 'rol', content: doc('metin') })
  expect(entries.list(project.id)).toHaveLength(6)
  expect(() => entries.save(list[0]!.id, { title: 'x' } as never)).toThrow('not saved')
})

test('üst mekan: döngü, başka proje ve silinmiş üst', () => {
  const { project, trash } = setup()
  const entries = entryStore(db)
  const [city, house, room] = [1, 2, 3].map(() => entries.create(project.id, 'location').id) as [string, string, string]
  entries.setParent(house, city)
  entries.setParent(room, house)
  expect(() => entries.setParent(city, room)).toThrow('cannot be moved')
  expect(() => entries.setParent(city, city)).toThrow('cannot be moved')
  const other = projectStore(db).create({ title: 'Başka', description: '' })
  expect(() => entries.setParent(entries.create(other.id, 'location').id, city)).toThrow('cannot be used')

  entries.remove(house)
  expect(entries.get(room).parentId).toBeNull()
  expect(() => entries.setParent(city, room)).toThrow('cannot be moved')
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

const linked = (text: string, ...ids: string[]): DocNode => ({
  type: 'doc',
  content: [{
    type: 'paragraph',
    content: ids.map((entryId) => ({ type: 'text', text, marks: [{ type: 'italic' }, { type: 'entryLink', attrs: { entryId } }] }))
  }]
})

test('metindeki bağlar bulunur, güncellenir ve başka projeye sızmaz', () => {
  const { project, story, chapters, stories, trash } = setup()
  const entries = entryStore(db)
  const itir = entries.create(project.id, 'character').id
  const kule = entries.create(project.id, 'location').id
  const other = projectStore(db).create({ title: 'Başka', description: '' })
  const foreign = entries.create(other.id, 'character').id
  const { id } = chapters.create(story.id)

  chapters.save(id, { title: 'Bir', content: linked('Itır', itir, itir, foreign, 'yok') })
  expect(entries.mentions(itir).chapters).toEqual([{ id, title: 'Bir', storyId: story.id }])
  expect(entries.get(itir)).toMatchObject({ storyIds: [], mentionedStoryIds: [story.id] })
  expect(entries.mentions(foreign).chapters).toEqual([])

  entries.save(kule, { title: 'Kule', tagline: '', category: '', content: linked('Itır', itir, kule) })
  expect(entries.mentions(itir).entries).toEqual([{ id: kule, title: 'Kule', kind: 'location' }])
  expect(entries.mentions(kule).entries).toEqual([])

  stories.remove(story.id)
  expect(entries.mentions(itir).chapters).toEqual([])
  trash.restore('story', story.id)
  chapters.save(id, { title: 'Bir', content: doc('bağ yok') })
  expect(entries.mentions(itir).chapters).toEqual([])
  expect(entries.get(itir).mentionedStoryIds).toEqual([])
})

test('ilişkiler iki taraftan doğru okunur', () => {
  const { project } = setup()
  const entries = entryStore(db)
  const relations = relationStore(db)
  const make = (title: string, kind: 'character' | 'location' | 'wiki') => {
    const { id } = entries.create(project.id, kind)
    entries.save(id, { title, tagline: '', category: '', content: doc('x') })
    return id
  }
  const itir = make('Itır', 'character')
  const omer = make('Ömer', 'character')
  const kule = make('Kule', 'location')
  const wiki = make('Language', 'wiki')

  relations.create(itir, { otherId: omer, label: 'babası', reverseLabel: 'kızı' })
  relations.create(kule, { otherId: itir, label: 'yaşıyor', reverseLabel: '' })
  expect(relations.list(itir).map((r) => [r.entry.title, r.label])).toEqual([['Ömer', 'babası'], ['Kule', 'yaşıyor']])
  expect(relations.list(omer).map((r) => [r.entry.title, r.label])).toEqual([['Itır', 'kızı']])

  const { id } = relations.list(omer)[0]!
  relations.remove(id)
  expect(relations.list(itir)).toHaveLength(1)
  relations.restore(id)
  entries.remove(omer)
  expect(relations.list(itir)).toHaveLength(1)
  for (const [a, b] of [[itir, wiki], [itir, itir], [kule, make('City', 'location')]] as const) {
    expect(() => relations.create(a, { otherId: b, label: 'x', reverseLabel: '' })).toThrow()
  }
})

test('kayıt arama Türkçe harfleri ve sözcük başlarını bilir', () => {
  const items = ['Ömer Kalfa', 'Itır', 'İnci', 'Çan Kulesi', 'Kuzey Şatosu'].map((title) => ({ title }))
  const find = (query: string) => matchTitles(items, query).map((item) => item.title)
  expect(find('omer')).toEqual(['Ömer Kalfa'])
  expect(find('ıtı')).toEqual(['Itır'])
  expect(find('ITIR')).toEqual(['Itır'])
  expect(find('inci')).toEqual(['İnci'])
  expect(find('ku')).toEqual(['Kuzey Şatosu', 'Çan Kulesi'])
  expect(find('alfa')).toEqual([])
  expect(find('')).toHaveLength(5)
})

test('okuma süresi dakika ve saat olarak yazılır', () => {
  expect(readingTime(13)).toBe('less than a minute to read')
  expect(readingTime(200)).toBe('about 1 min to read')
  expect(readingTime(1500)).toBe('about 8 min to read')
  expect(readingTime(12000)).toBe('about 1 hr to read')
  expect(readingTime(15000)).toBe('about 1 hr 15 min to read')
})

test('görsel ve kırpma alanı saklanır, geçersizi reddedilir', () => {
  const projects = projectStore(db)
  const { id } = projects.create({ title: 'Kapaklı', description: '' })
  const name = '00000000-0000-4000-8000-000000000000.png'
  const crop = { x: 0.1, y: 0, width: 0.5, height: 1 }
  expect(projects.setImage(id, { name, crop }).image).toEqual({ name, crop })
  expect(projects.list().find((project) => project.id === id)).not.toHaveProperty('imageCrop')
  for (const bad of [{ name: '../../x.png', crop }, { name, crop: { ...crop, x: 0.6 } }, { name, crop: { ...crop, width: NaN } }]) {
    expect(() => projects.setImage(id, bad)).toThrow()
  }
  expect(projects.setImage(id, null).image).toBeNull()

  const entries = entryStore(db)
  const entry = entries.create(id, 'character')
  expect(entries.setImage(entry.id, { name, crop: null }).image).toEqual({ name, crop: null })
})

test('kırpma alanı oranı korur ve görselin dışına çıkmaz', () => {
  const [image, wanted] = [2, 3 / 4]
  const start = defaultCrop(image, wanted, 0.2)
  const ratioOf = (crop: { width: number; height: number }) => (crop.width * image) / crop.height
  expect(ratioOf(start)).toBeCloseTo(wanted)
  const near = zoomCrop(start, widestCrop(image, wanted), 3)
  expect(ratioOf(near)).toBeCloseTo(wanted)
  expect(near.x + near.width / 2).toBeCloseTo(0.5)
  const corner = moveCrop(near, 5, 5)
  expect(corner.x + corner.width).toBeCloseTo(1)
  expect(corner.y + corner.height).toBeCloseTo(1)
  const wide = zoomCrop(corner, widestCrop(image, wanted), 1)
  expect(wide.x + wide.width).toBeLessThanOrEqual(1.0001)
  expect(wide.y).toBe(0)
})

test('graf: bağlar birleşir, silinenler ve gizlenenler çıkar', () => {
  const { project, story, chapters, stories } = setup()
  const entries = entryStore(db)
  const make = (title: string, kind: 'character' | 'location') => {
    const { id } = entries.create(project.id, kind)
    entries.save(id, { title, tagline: '', category: '', content: doc('x') })
    return id
  }
  const [itir, omer, sato, kule] = [make('Itır', 'character'), make('Ömer', 'character'), make('Şato', 'location'), make('Kule', 'location')]
  relationStore(db).create(itir, { otherId: omer, label: 'ustası', reverseLabel: 'çırağı' })
  entries.save(omer, { title: 'Ömer', tagline: '', category: '', content: linked('Itır', itir) })
  entries.setParent(kule, sato)
  const chapter = chapters.create(story.id).id
  chapters.save(chapter, { title: 'Eşik', content: linked('Itır', itir) })

  const build = () => buildGraph(entries.list(project.id), graphStore(db).get(project.id))
  const graph = build()
  const everyone = visibleIds(graph.nodes, { hidden: new Set(), storyId: null })
  const seen = (id: string, visible = everyone) => neighbours(graph, id, visible).map(({ node, notes }) => [node.title, ...notes]).sort()
  // İlişki varken aynı ikilinin @ bağı ayrıca çizilmez.
  expect(graph.edges).toHaveLength(3)
  expect(seen(itir)).toEqual([['Eşik', 'Mentions this'], ['Ömer', 'ustası']])
  expect(seen(omer)).toEqual([['Itır', 'çırağı']])
  expect(seen(sato)).toEqual([['Kule', 'Place inside']])
  expect(seen(itir, visibleIds(graph.nodes, { hidden: new Set(['chapter']), storyId: null }))).toEqual([['Ömer', 'ustası']])
  expect([...visibleIds(graph.nodes, { hidden: new Set(), storyId: story.id })].sort()).toEqual([itir, chapter].sort())

  entries.remove(omer)
  stories.remove(story.id)
  expect(build().edges).toHaveLength(1)
  expect(build().nodes).toHaveLength(3)
})

test('graf yerleşimi kararlıdır, elle taşınana dokunmaz', () => {
  const nodes = Array.from({ length: 60 }, (_, i) => ({ id: `n${i}`, title: `n${i}`, kind: 'wiki' as const, entry: {} as never }))
  const edges = nodes.slice(1).map((node, i) => ({ a: `n${i % 7}`, b: node.id, kind: 'mention' as const, fromA: [], fromB: [] })).filter((e) => e.a !== e.b)
  const first = layout({ nodes, edges }, {})
  expect(layout({ nodes, edges }, {})).toEqual(first)
  expect(layout({ nodes, edges }, { n3: { x: 500, y: -40 } })['n3']).toEqual({ x: 500, y: -40 })
  const points = Object.values(first)
  expect(points.every(({ x, y }) => Number.isFinite(x) && Number.isFinite(y))).toBe(true)
  const camera = fit(points, 800, 600)
  for (const { x, y } of points) {
    expect(x * camera.scale + camera.x).toBeGreaterThan(0)
    expect(y * camera.scale + camera.y).toBeLessThan(600)
  }
  const near = zoomAt(camera, { x: 100, y: 100 }, 1.5)
  expect((100 - near.x) / near.scale).toBeCloseTo((100 - camera.x) / camera.scale)
})

test('ölçü değişince kayıtlı kırpma yeni orana uyar', () => {
  const old = { x: 0.2, y: 0.1, width: 0.6, height: 0.9 }
  const image = (4 / 3) * (0.9 / 0.6)
  const next = refitCrop(old, image, 16 / 9)
  expect((next.width * image) / next.height).toBeCloseTo(16 / 9)
  expect(next.x + next.width / 2).toBeCloseTo(0.5)
  expect(next.y + next.height).toBeLessThanOrEqual(1.0001)
  expect(refitCrop(next, image, 16 / 9)).toBe(next)
})

test('bölüm görseli metin kaydından etkilenmez, yeni bölüm büyük baş harfle başlar', () => {
  const { story, chapters } = setup()
  const { id } = chapters.create(story.id)
  expect(chapters.get(id).content.content?.[0]?.['attrs']).toEqual({ dropCap: true })
  const image = { name: '00000000-0000-4000-8000-000000000000.png', crop: null }
  chapters.setImage(id, image)
  chapters.save(id, { title: 'Bir', content: doc('metin') })
  expect(chapters.get(id).image).toEqual(image)
  chapters.setImage(id, null)
  expect(chapters.get(id).image).toBeNull()
})
