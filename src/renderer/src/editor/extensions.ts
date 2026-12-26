import { getSchema } from '@tiptap/core'
import { Placeholder } from '@tiptap/extensions'
import StarterKit from '@tiptap/starter-kit'
import type { DocNode } from '../../../shared/types'
import { DropCap } from './drop-cap'
import { NoteMark } from '../notes/note-mark'
import { EntryLink } from './entry-link'
import { Find } from './find'

export const extensions = [
  StarterKit.configure({
    heading: { levels: [2, 3] },
    code: false,
    codeBlock: false,
    link: false
  }),
  EntryLink,
  DropCap,
  NoteMark,
  Find,
  Placeholder.configure({ placeholder: 'Start writing' })
]

const schema = getSchema(extensions)

/** TipTap tanımadığı içeriği sessizce atar. Bunu açmadan önce fark edip yazıyı koruruz. */
export function contentProblem(content: DocNode): string | null {
  try {
    schema.nodeFromJSON(content).check()
    return null
  } catch (error) {
    return error instanceof Error ? error.message : String(error)
  }
}
