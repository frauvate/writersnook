import type { DocNode, EntryInput } from '../../shared/types'

export const EMPTY_DOC: DocNode = { type: 'doc', content: [{ type: 'paragraph' }] }

export function cleanEntry(input: EntryInput): EntryInput {
  if (typeof input?.title !== 'string' || typeof input.description !== 'string') {
    throw new Error('Geçersiz bilgi.')
  }
  const title = input.title.trim()
  if (!title) throw new Error('Bir ad yazmalısın.')
  return { title, description: input.description.trim() }
}
