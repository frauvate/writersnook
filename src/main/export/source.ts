import type { DatabaseSync } from 'node:sqlite'
import { shapes, type Shape } from '../../shared/crop'
import { roman } from '../../shared/text'
import type { DocNode, ExportInput, Picture } from '../../shared/types'
import { chapterStore } from '../db/chapters'
import { entryStore } from '../db/entries'

export interface Section {
  numeral: string | null
  title: string
  tagline: string
  picture: { source: Picture; shape: Shape } | null
  content: DocNode
}

export interface ExportDoc {
  title: string
  /** Hikayenin tamamında ilk sayfa yalnızca adıdır. */
  cover: boolean
  sections: Section[]
}

/** Yazdırılacak belgeyi veritabanından toplar. Okunamayan bir bölüm atlanmaz, hata verir. */
export function collect(db: DatabaseSync, { source, chapterIds, pictures }: ExportInput): ExportDoc {
  const chapters = chapterStore(db)

  function chapterSection(id: string, number: number): Section {
    const { title, image, content } = chapters.get(id)
    return {
      numeral: roman(number),
      title,
      tagline: '',
      picture: pictures && image ? { source: image, shape: shapes.chapter } : null,
      content
    }
  }

  if (source.kind === 'entry') {
    const { title, tagline, image, kind, content } = entryStore(db).get(source.id)
    const picture = pictures && image ? { source: image, shape: shapes[kind] } : null
    return { title, cover: false, sections: [{ numeral: null, title, tagline, picture, content }] }
  }

  if (source.kind === 'chapter') {
    const { storyId, title } = chapters.get(source.id)
    const number = chapters.list(storyId).findIndex((chapter) => chapter.id === source.id) + 1
    return { title, cover: false, sections: [chapterSection(source.id, number)] }
  }

  const story = db.prepare('SELECT title FROM stories WHERE id = ? AND deleted_at IS NULL').get(source.id)
  if (!story) throw new Error('Story not found.')
  const wanted = new Set(chapterIds)
  const sections = chapters
    .list(source.id)
    .flatMap(({ id }, index) => (!chapterIds || wanted.has(id) ? [chapterSection(id, index + 1)] : []))
  if (sections.length === 0) throw new Error('There are no chapters to export.')
  return { title: story['title'] as string, cover: true, sections }
}
