import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, expect, test } from 'vitest'
import { chapterStore } from '../../src/main/db/chapters'
import { openDatabase } from '../../src/main/db/database'
import { entryStore } from '../../src/main/db/entries'
import { noteStore } from '../../src/main/db/notes'
import { projectStore } from '../../src/main/db/projects'
import { replaceStore } from '../../src/main/db/replace'
import { storyStore } from '../../src/main/db/stories'
import { versionStore } from '../../src/main/db/versions'
import { contentProblem } from '../../src/renderer/src/editor/extensions'
import { findExact, renamedPart, replaceInDoc, replaceInText } from '../../src/shared/replace'
import type { DocNode, ReplaceInput, ReplacePreview, ReplaceRules } from '../../src/shared/types'

let dir: string
let db: DatabaseSync
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'writersnook-'))
  db = openDatabase(join(dir, 'test.db'))
})
afterEach(() => {
  db.close()
  rmSync(dir, { recursive: true, force: true })
})

const rules = (find: string, replacement: string, rest: Partial<ReplaceRules> = {}): ReplaceRules =>
  ({ find, replacement, matchCase: false, wholeWord: false, ...rest })
const all = () => true
const swap = (text: string, ...args: Parameters<typeof rules>) => replaceInText(text, rules(...args), all)
const text = (value: string, ...marks: DocNode['marks'] & object): DocNode => ({ type: 'text', text: value, ...(marks.length && { marks }) })
const p = (...content: DocNode[]): DocNode => ({ type: 'paragraph', content })
const doc = (...content: DocNode[]): DocNode => ({ type: 'doc', content })

test('harf farkı yok sayılır ama Türkçe harfler karışmaz', () => {
  expect(swap('on ön Ön', 'on', 'iki')).toBe('iki ön Ön')
  expect(swap('ışık isik IŞIK Işık', 'ışık', 'mum')).toBe('mum isik MUM Mum')
  expect(swap('ILIK ilik', 'ılık', 'iri')).toBe('İRİ ilik')
  expect(swap('Light LIGHT', 'light', 'dim')).toBe('Dim DIM')
  expect(swap('bir O\u0308mer daha', 'Ömer', 'Ali')).toBe('bir Ali daha')
  expect(swap('Deniz denize baktı', 'Deniz', 'Ada', { matchCase: true })).toBe('Ada denize baktı')
  expect(swap('Itır’ın', "Itır'ın", 'Ada’nın')).toBe('Ada’nın')
  expect(swap('aaa', 'a', '')).toBe('')
  expect(swap('$& metni', 'metni', '$1$&')).toBe('$& $1$&')
  expect(findExact('metin', rules('  ', 'x'))).toEqual([])
})

test('bütün sözcük: ek kesmeyle ayrılır, yeni ad ikinci kez uygulanmaz', () => {
  const whole = { wholeWord: true }
  expect(swap("Ali Aliye Ali'nin (Ali) Vali", 'Ali', 'Can', whole)).toBe("Can Aliye Can'nin (Can) Vali")
  expect(swap('Itır geldi. Itır Demir gitti.', 'Itır', 'Itır Demir', whole)).toBe('Itır Demir geldi. Itır Demir gitti.')
  expect(swap('Kör Itır, Itır', 'Itır', 'Kör Itır', whole)).toBe('Kör Itır, Kör Itır')
})

test('ad değişikliğinde aranacak kısım', () => {
  expect(renamedPart('Itır Demir', 'Aysel Demir', true)).toEqual({ find: 'Itır', replacement: 'Aysel' })
  expect(renamedPart('Itır Demir', 'Aysel Demir', false)).toEqual({ find: 'Itır Demir', replacement: 'Aysel Demir' })
  expect(renamedPart('Itır', 'Itır Demir', true)).toEqual({ find: 'Itır', replacement: 'Itır Demir' })
  expect(renamedPart('Itır  Demir', 'Itır', true)).toEqual({ find: 'Itır Demir', replacement: 'Itır' })
  expect(renamedPart('Kara Kule', 'Ak Hisar', true)).toEqual({ find: 'Kara Kule', replacement: 'Ak Hisar' })
})

test('belgede biçim, bağ ve öbür düğümler korunur', () => {
  const link = { type: 'entryLink', attrs: { entryId: 'x' } }
  const source = doc(
    { type: 'paragraph', attrs: { dropCap: true }, content: [text('It', { type: 'bold' }), text('ır geldi. '), text('Itır', link), text("'ın sesi."), { type: 'hardBreak' }, text('Itır')] },
    { type: 'horizontalRule' },
    { type: 'bulletList', content: [{ type: 'listItem', content: [p(text('Itır'))] }] },
    p()
  )
  const result = replaceInDoc(source, rules('Itır', 'Ada'), all)
  expect(result).toEqual(doc(
    { type: 'paragraph', attrs: { dropCap: true }, content: [text('Ada', { type: 'bold' }), text(' geldi. '), text('Ada', link), text("'ın sesi."), { type: 'hardBreak' }, text('Ada')] },
    { type: 'horizontalRule' },
    { type: 'bulletList', content: [{ type: 'listItem', content: [p(text('Ada'))] }] },
    p()
  ))
  expect(contentProblem(result)).toBeNull()
  // Boş metin düğümü geçersizdir, kalmamalı.
  const emptied = replaceInDoc(doc(p(text('Itır'))), rules('Itır', ''), all)
  expect(emptied).toEqual(doc({ type: 'paragraph' }))
  expect(contentProblem(emptied)).toBeNull()
  // Yalnızca seçilen
  let i = 0
  expect(replaceInDoc(doc(p(text('a b a')), p(text('a'))), rules('a', 'x'), () => i++ === 1)).toEqual(doc(p(text('a b x')), p(text('a'))))
})

function world() {
  const project = projectStore(db).create({ title: 'Dünya', description: '' })
  const story = storyStore(db).create(project.id, { title: 'Itır’ın Yolu', description: 'Itır yola çıkar.' })
  const chapters = chapterStore(db)
  const entries = entryStore(db)
  const notes = noteStore(db)
  const itir = entries.create(project.id, 'character').id
  entries.save(itir, { title: 'Ada', tagline: '', category: 'x', content: doc(p(text('Itır bekçidir.'))) })
  const chapter = chapters.create(story.id).id
  const content = doc(p(text('Itır', { type: 'entryLink', attrs: { entryId: itir } }), text("'ın elleri. Sonra Itır sustu.")))
  chapters.save(chapter, { title: 'Eşik', content })
  const note = notes.create({ kind: 'chapter', id: chapter }, 'Itır sustu').id
  notes.save(note, 'Itır neden sustu?')
  let backups = 0
  const replace = replaceStore(db, () => void backups++)
  const input: ReplaceInput = { projectId: project.id, page: null, ...rules('Itır', 'Ada', { matchCase: true, wholeWord: true }) }
  const choose = (preview: ReplacePreview) =>
    preview.pages.map(({ kind, id, matches }) => ({ kind, id, count: matches.length, indexes: matches.map((_, i) => i) }))
  return { project, story, chapters, entries, notes, itir, chapter, content, note, replace, input, choose, backups: () => backups }
}

test('proje genelinde değiştirir, bağları korur ve geri alır', () => {
  const { project, story, chapters, entries, notes, itir, chapter, content, replace, input, choose, backups } = world()
  const other = projectStore(db).create({ title: 'Öteki', description: '' })
  const far = storyStore(db).create(other.id, { title: 'Itır', description: '' })

  const preview = replace.preview(input)
  expect(preview.pages.map(({ kind, matches }) => [kind, matches.length])).toEqual([['character', 1], ['story', 2], ['chapter', 2], ['note', 1]])
  expect(preview).toMatchObject({ total: 6, endings: 2 })
  expect(preview.pages[2]!.matches[1]).toEqual({ before: "Itır'ın elleri. Sonra ", match: 'Itır', result: 'Ada', after: ' sustu.' })
  expect(backups()).toBe(0)

  expect(replace.apply(input, choose(preview))).toEqual({ matches: 6, pages: 4 })
  expect(backups()).toBe(1)
  expect(replace.preview(input).total).toBe(0)
  expect(chapters.get(chapter)).toMatchObject({ title: 'Eşik' })
  expect(entries.mentions(itir).chapters).toMatchObject([{ id: chapter }])
  expect(entries.get(itir)).toMatchObject({ category: 'x', excerpt: 'Ada bekçidir.' })
  expect(notes.list({ kind: 'chapter', id: chapter })).toMatchObject([{ quote: 'Ada sustu', body: 'Ada neden sustu?' }])
  expect(storyStore(db).list(project.id)[0]).toMatchObject({ title: 'Ada’ın Yolu', description: 'Ada yola çıkar.' })
  expect(storyStore(db).list(other.id)[0]!.title).toBe('Itır')
  const versions = versionStore(db)
  expect(versions.get(versions.list(chapter)[0]!.id).content).toEqual(content)

  replace.undo()
  expect(chapters.get(chapter).content).toEqual(content)
  expect(notes.list({ kind: 'chapter', id: chapter })).toMatchObject([{ quote: 'Itır sustu', body: 'Itır neden sustu?' }])
  expect(storyStore(db).list(project.id)[0]!.title).toBe(story.title)
  expect(replace.preview(input).total).toBe(6)
  expect(() => replace.undo()).toThrow('nothing to undo')
  expect(far.title).toBe('Itır')
})

test('yalnızca seçilenler ve yalnızca açık sayfa', () => {
  const { chapters, chapter, replace, input } = world()
  const here = { ...input, page: { kind: 'chapter' as const, id: chapter } }
  expect(replace.preview(here).pages.map((page) => page.kind)).toEqual(['chapter', 'note'])
  replace.apply(here, [{ kind: 'chapter', id: chapter, count: 2, indexes: [1] }])
  expect(chapters.get(chapter).content.content![0]!.content!.map((node) => node.text)).toEqual(['Itır', "'ın elleri. Sonra Ada sustu."])
})

test('metin değiştiyse veya bir sayfa yazılamazsa hiçbir şey değişmez', () => {
  const { chapters, entries, itir, chapter, replace, input, choose, story, project } = world()
  const choices = choose(replace.preview(input))
  chapters.save(chapter, { title: 'Eşik', content: doc(p(text('Itır'))) })
  expect(() => replace.apply(input, choices)).toThrow('has changed')
  expect(entries.get(itir).excerpt).toBe('Itır bekçidir.')
  const empty = { ...input, find: 'Itır’ın Yolu', replacement: '' }
  expect(() => replace.apply(empty, choose(replace.preview(empty)))).toThrow('without a name')
  expect(storyStore(db).list(project.id)[0]!.title).toBe(story.title)
  expect(() => replace.apply(input, [])).toThrow('Nothing is selected')

  // Geri almadan önce yazılan yeni metnin üzerine gidilmez.
  replace.apply(input, choose(replace.preview(input)))
  chapters.save(chapter, { title: 'Eşik', content: doc(p(text('yepyeni'))) })
  expect(() => replace.undo()).toThrow('has changed')
  expect(entries.get(itir).excerpt).toBe('Ada bekçidir.')
})

test('yedek alınamazsa değiştirilmez', () => {
  const { input, choose, chapters, chapter, content } = world()
  const broken = replaceStore(db, () => { throw new Error('disk dolu') })
  expect(() => broken.apply(input, choose(broken.preview(input)))).toThrow('disk dolu')
  expect(chapters.get(chapter).content).toEqual(content)
})
