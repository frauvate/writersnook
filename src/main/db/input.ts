import { DROP_CAP } from '../../shared/text'
import type { DocNode, EntryInput } from '../../shared/types'

export const EMPTY_DOC: DocNode = { type: 'doc', content: [{ type: 'paragraph' }] }

/** Yeni bölüm büyük baş harfle başlar. */
export const CHAPTER_DOC: DocNode = { type: 'doc', content: [{ type: 'paragraph', attrs: { [DROP_CAP]: true } }] }

export function cleanEntry(input: EntryInput): EntryInput {
  if (typeof input?.title !== 'string' || typeof input.description !== 'string') {
    throw new Error('Invalid details.')
  }
  const title = input.title.trim()
  if (!title) throw new Error('Please enter a name.')
  return { title, description: input.description.trim() }
}
