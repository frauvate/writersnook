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
import { searchStore } from '../../src/main/db/search'
import { storyStore } from '../../src/main/db/stories'
import { trashStore } from '../../src/main/db/trash'
import { toHtml } from '../../src/main/export/html'
import { collect } from '../../src/main/export/source'
import { toWord } from '../../src/main/export/word'
import { findMatches } from '../../src/shared/text'
import type { DocNode } from '../../src/shared/types'

let dir: string
let db: DatabaseSync

const text = (value: string, ...marks: string[]): DocNode => ({ type: 'text', text: value, ...(marks.length && { marks: marks.map((type) => ({ type })) }) })
const p = (...content: DocNode[]): DocNode => ({ type: 'paragraph', content })
const doc = (...content: DocNode[]): DocNode => ({ type: 'doc', content })

function setup(name = 'Dünya') {
  const project = projectStore(db).create({ title: name, description: '' })
  const story = storyStore(db).create(project.id, { title: 'Kemik Bahçesi', description: 'Bir bekçinin sırrı' })
  const chapters = chapterStore(db)
  const write = (title: string, ...content: DocNode[]) => {
    const { id } = chapters.create(story.id)
    chapters.save(id, { title, content: doc(...content) })
    return id
  }
  return { project, story, chapters, write }
}

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'writersnook-'))
  db = openDatabase(join(dir, 'test.db'))
})
afterEach(() => {
  db.close()
  rmSync(dir, { recursive: true, force: true })
})

test('eşleşmeler Türkçe harflerle ve özgün metindeki yerleriyle bulunur', () => {
  const found = (source: string, query: string) => findMatches(source, query).map(({ from, to }) => source.slice(from, to))
  expect(found('Işık, IŞIK, ışığın, isik', 'ışık')).toEqual(['Işık', 'IŞIK', 'isik'])
  expect(found('İtir ıtır ITIR', 'ıtır')).toEqual(['İtir', 'ıtır', 'ITIR'])
  // Ayrışık yazılmış harf (o + iki nokta) da bütün olarak işaretlenir.
  expect(found('bir O\u0308mer daha', 'ömer')).toEqual(['O\u0308mer'])
  expect(found('😀 Itır’ın', "ıtır'ın")).toEqual(['Itır’ın'])
  expect(found('aaaa', 'aa')).toEqual(['aa', 'aa'])
  expect(findMatches('metin', '  ')).toEqual([])
})

test('arama her yere bakar, adı eşleşeni öne alır, silineni göstermez', () => {
  const { project, story, chapters, write } = setup()
  const other = setup('Öteki')
  other.write('Uzak', p(text('Burada da çan var.')))
  const chapter = write('Eşik', p(text('Kulede ÇAN sustu. '), text('Çan', 'bold'), text(' bir daha çalmadı.')))
  const entries = entryStore(db)
  const tower = entries.create(project.id, 'location').id
  entries.save(tower, { title: 'Çan Kulesi', tagline: 'Yüz yıldır kilitli', category: '', content: doc(p(text('Taş.'))) })
  const notes = noteStore(db)
  const note = notes.create({ kind: 'chapter', id: chapter }, 'ÇAN')
  notes.save(note.id, 'çanın sesini değiştir')
  const search = searchStore(db)

  const { hits, total } = search.query('çan', project.id)
  expect(total).toBe(3)
  expect(hits.map(({ kind, title, count }) => [kind, title, count])).toEqual([
    ['location', 'Çan Kulesi', 0], ['chapter', 'Eşik', 2], ['note', 'Eşik', 1]
  ])
  expect(hits[1]).toMatchObject({ before: 'Kulede ', match: 'ÇAN', storyId: story.id })
  expect(hits[2]).toMatchObject({ target: { kind: 'chapter', id: chapter } })
  expect(search.query('çan', null).total).toBe(4)
  expect(search.query('bekçi', project.id).hits[0]).toMatchObject({ kind: 'story', id: story.id })
  expect(search.query('ç', null).total).toBe(0)

  chapters.remove(chapter)
  expect(search.query('çan', project.id).hits.map((hit) => hit.kind)).toEqual(['location'])
})

test('notlar sayfasına bağlıdır, silinen not çöp kutusundan döner', () => {
  const { project, story, write } = setup()
  const chapter = write('Eşik', p(text('metin')))
  const entry = entryStore(db).create(project.id, 'character').id
  const notes = noteStore(db)
  const targets = [{ kind: 'chapter', id: chapter }, { kind: 'entry', id: entry }, { kind: 'story', id: story.id }] as const
  const ids = targets.map((target, index) => {
    const { id } = notes.create(target, '')
    notes.save(id, `not ${index}`)
    return id
  })
  expect(targets.map((target) => notes.list(target).map((note) => note.body))).toEqual([['not 0'], ['not 1'], ['not 2']])
  expect(() => notes.create({ kind: 'chapter', id: 'yok' }, '')).toThrow('not found')
  expect(() => notes.save('yok', 'x')).toThrow('not found')

  ids.forEach((id) => notes.remove(id))
  notes.remove(notes.create(targets[0], '').id)
  const trash = trashStore(db)
  expect(trash.list().map((item) => item.title).sort()).toEqual(['not 0', 'not 1', 'not 2'])
  trash.restore('note', ids[1]!)
  expect(notes.list(targets[1])).toMatchObject([{ body: 'not 1' }])
})

const cap = (...content: DocNode[]): DocNode => ({ type: 'paragraph', attrs: { dropCap: true }, content })

test('dışa aktarma: seçilen bölümler, biçim ve büyük baş harf', async () => {
  const { story, write } = setup()
  write('Bir', cap(text('— Ki', 'italic'), text('m var <orada> & sen?')), { type: 'horizontalRule' }, p(text('Son.')))
  const second = write('İki', { type: 'bulletList', content: [{ type: 'listItem', content: [p(text('madde', 'bold'))] }] }, {
    type: 'blockquote', content: [p(text('alıntı'), { type: 'hardBreak' }, text('devamı'))]
  }, cap(), { type: 'heading', attrs: { level: 2 }, content: [text('Search')] })
  const input = { source: { kind: 'story', id: story.id }, format: 'pdf', pageSize: 'A5', pictures: true } as const

  const all = collect(db, input)
  const html = toHtml(all, [null, null])
  expect(html).toContain('<header>Kemik Bahçesi</header>')
  expect(html).toContain(
    '<span class="drop-cap-mark"><em>— </em></span><span class="drop-cap"><em>K</em></span><em>i</em>m var &lt;orada&gt; &amp; sen?</p>'
  )
  expect(html).toContain('<ul><li><p><strong>madde</strong></p></li></ul><blockquote><p>alıntı<br>devamı</p></blockquote><p><br></p><h2>Search</h2>')

  // Bölüm numarası seçimdeki değil hikayedeki sırasıdır.
  expect(collect(db, { ...input, chapterIds: [second] }).sections.map(({ numeral, title }) => [numeral, title])).toEqual([['II', 'İki']])
  expect(collect(db, { ...input, source: { kind: 'chapter', id: second } })).toMatchObject({ cover: false, sections: [{ numeral: 'II' }] })
  expect(() => collect(db, { ...input, chapterIds: [] })).toThrow('no chapters')
  expect((await toWord(all, 'A5', [null, null])).subarray(0, 2).toString()).toBe('PK')

  const strange = { ...all, sections: [{ ...all.sections[0]!, content: doc({ type: 'bilinmeyen' }) }] }
  expect(() => toHtml(strange, [null])).toThrow('bilinmeyen')
  await expect(toWord(strange, 'A4', [null])).rejects.toThrow('bilinmeyen')
})

test('uzun kitaplarda arama hızlıdır', () => {
  const { project, write } = setup()
  const long = 'Şatonun ışıkları birer birer sönerken Itır avluda bekledi. '.repeat(500)
  for (let i = 0; i < 60; i++) write(`Chapter ${i}`, p(text(long)))
  const start = performance.now()
  expect(searchStore(db).query('ıtır avluda', project.id).total).toBe(60)
  expect(performance.now() - start).toBeLessThan(1500)
})
