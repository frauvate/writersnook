import { Mark, mergeAttributes, type Editor, type Range } from '@tiptap/core'
import type { Node } from '@tiptap/pm/model'
import { Plugin, PluginKey } from '@tiptap/pm/state'
import { Decoration, DecorationSet } from '@tiptap/pm/view'
import { NOTE_MARK } from '../../../shared/text'

interface Shown {
  /** Bu sayfanın silinmemiş notları */
  known: ReadonlySet<string>
  active: string | null
}
interface NoteState extends Shown {
  /** Metindeki sırasıyla not kimlikleri */
  order: string[]
  decorations: DecorationSet
}

const key = new PluginKey<NoteState>('notes')

function build(doc: Node, { known, active }: Shown): NoteState {
  const order = new Set<string>()
  const decorations: Decoration[] = []
  doc.descendants((node, pos) => {
    for (const mark of node.marks) {
      const id = mark.type.name === NOTE_MARK ? (mark.attrs['noteId'] as string) : null
      if (!id || !known.has(id)) continue
      order.add(id)
      decorations.push(Decoration.inline(pos, pos + node.nodeSize, { class: id === active ? 'note-mark note-active' : 'note-mark' }))
    }
  })
  return { known, active, order: [...order], decorations: DecorationSet.create(doc, decorations) }
}

/**
 * Notun bağlandığı metin. İşaret tek başına görünmez: yalnızca bu sayfada duran notların yeri vurgulanır.
 * Böylece not silinip geri getirilince veya metin başka sayfaya kopyalanınca yazıya dokunmak gerekmez.
 */
export const NoteMark = Mark.create({
  name: NOTE_MARK,
  inclusive: false,
  // Aynı sözcükte birden çok not olabilir.
  excludes: '',
  addAttributes() {
    return {
      noteId: {
        default: null,
        parseHTML: (element) => element.getAttribute('data-note-id'),
        renderHTML: (attributes) => ({ 'data-note-id': attributes['noteId'] as string })
      }
    }
  },
  parseHTML: () => [{ tag: 'span[data-note-id]' }],
  renderHTML: ({ HTMLAttributes }) => ['span', mergeAttributes(HTMLAttributes), 0],
  addProseMirrorPlugins() {
    return [
      new Plugin<NoteState>({
        key,
        state: {
          init: (_config, { doc }) => build(doc, { known: new Set(), active: null }),
          apply(tr, value) {
            const shown = tr.getMeta(key) as Shown | undefined
            return shown || tr.docChanged ? build(tr.doc, shown ?? value) : value
          }
        },
        props: { decorations: (state) => key.getState(state)?.decorations }
      })
    ]
  }
})

export const showNotes = (editor: Editor, shown: Shown): void =>
  editor.view.dispatch(editor.state.tr.setMeta(key, shown).setMeta('addToHistory', false))

export const noteOrder = (editor: Editor): string[] => key.getState(editor.state)?.order ?? []

/** Not eklemek metni değiştirmez, bu yüzden Ctrl+Z ile geri alınanların arasına girmez. */
export function attachNote(editor: Editor, { from, to }: Range, noteId: string): void {
  const mark = editor.schema.marks[NOTE_MARK]!.create({ noteId })
  editor.view.dispatch(editor.state.tr.addMark(from, to, mark).setMeta('addToHistory', false))
}

export const noteElement = (editor: Editor, id: string): Element | null =>
  editor.view.dom.querySelector(`[data-note-id="${CSS.escape(id)}"]`)
