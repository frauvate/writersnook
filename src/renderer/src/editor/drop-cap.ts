import { Extension, type Editor } from '@tiptap/core'
import type { Node } from '@tiptap/pm/model'
import { Plugin, TextSelection } from '@tiptap/pm/state'
import { Decoration, DecorationSet, type EditorView } from '@tiptap/pm/view'
import { DROP_CAP } from '../../../shared/text'

/** Paragrafın ilk harfinin yeri. `mark`: önündeki tırnak veya konuşma çizgisinin uzunluğu. */
function firstLetter(paragraph: Node): { mark: number; end: number } | null {
  const text = paragraph.textBetween(0, paragraph.content.size, undefined, '\n')
  const match = /^([^\p{L}\p{N}\n]{0,4})[\p{L}\p{N}]\p{M}*/u.exec(text)
  return match && { mark: match[1]!.length, end: match[0].length }
}

/** Büyük baş harf yalnızca en üst düzeydeki paragraflarda olur; alıntı ve listelerde olmaz. */
function paragraphAt(doc: Node, pos: number): { node: Node; pos: number } | null {
  const $pos = doc.resolve(pos)
  return $pos.depth === 1 && $pos.parent.type.name === 'paragraph' ? { node: $pos.parent, pos: $pos.before(1) } : null
}

function toggle(view: EditorView, { node, pos }: { node: Node; pos: number }): void {
  view.dispatch(view.state.tr.setNodeAttribute(pos, DROP_CAP, !node.attrs[DROP_CAP]))
}

export function toggleDropCap(editor: Editor): void {
  const paragraph = paragraphAt(editor.state.doc, editor.state.selection.from)
  if (paragraph) toggle(editor.view, paragraph)
  editor.view.focus()
}

export const hasDropCap = (editor: Editor): boolean =>
  !!paragraphAt(editor.state.doc, editor.state.selection.from)?.node.attrs[DROP_CAP]

/**
 * Paragrafın büyük baş harfle başlaması. Harf metinden ayrılmaz, yalnızca öyle gösterilir:
 * arama, kelime sayısı ve @ bağları etkilenmez.
 */
export const DropCap = Extension.create({
  name: DROP_CAP,
  addGlobalAttributes: () => [
    {
      types: ['paragraph'],
      attributes: {
        [DROP_CAP]: {
          default: false,
          // Enter ile açılan yeni paragraf sıradan başlar.
          keepOnSplit: false,
          parseHTML: (element) => element.hasAttribute('data-drop-cap'),
          renderHTML: (attributes) => (attributes[DROP_CAP] ? { 'data-drop-cap': '' } : {})
        }
      }
    }
  ],
  addProseMirrorPlugins() {
    return [
      new Plugin({
        props: {
          decorations({ doc }) {
            const letters: Decoration[] = []
            doc.forEach((node, pos) => {
              const letter = node.attrs[DROP_CAP] && firstLetter(node)
              if (!letter) return
              const start = pos + 1 + letter.mark
              if (letter.mark) letters.push(Decoration.inline(pos + 1, start, { class: 'drop-cap-mark' }))
              letters.push(Decoration.inline(start, pos + 1 + letter.end, { class: 'drop-cap' }))
            })
            return DecorationSet.create(doc, letters)
          },
          /** İlk harfe çift tıklamak açar veya kapatır. Başka yerde sözcük seçimi olağan çalışır. */
          handleDoubleClick(view, pos, event) {
            const paragraph = paragraphAt(view.state.doc, pos)
            const letter = paragraph && firstLetter(paragraph.node)
            if (!paragraph || !letter) return false
            const from = view.coordsAtPos(paragraph.pos + 1, 1)
            const to = view.coordsAtPos(paragraph.pos + 1 + letter.end, -1)
            const inside =
              event.clientX >= from.left - 2 && event.clientX <= to.right + 1 &&
              event.clientY >= from.top && event.clientY <= to.bottom
            if (!inside) return false
            toggle(view, paragraph)
            // Harf seçili kalırsa basılan ilk tuş onu silerdi.
            view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, paragraph.pos + 1)))
            return true
          }
        }
      })
    ]
  }
})
