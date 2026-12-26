import { Extension, type Editor } from '@tiptap/core'
import type { Node } from '@tiptap/pm/model'
import { Plugin, PluginKey } from '@tiptap/pm/state'
import { Decoration, DecorationSet } from '@tiptap/pm/view'
import { findMatches, type Match } from '../../../shared/text'

interface FindState {
  query: string
  matches: Match[]
  index: number
  decorations: DecorationSet
}

const key = new PluginKey<FindState>('find')
const NONE: FindState = { query: '', matches: [], index: 0, decorations: DecorationSet.empty }

function matchesIn(doc: Node, query: string): Match[] {
  const matches: Match[] = []
  doc.descendants((node, pos) => {
    if (!node.isTextblock) return true
    const text = node.textBetween(0, node.content.size, undefined, '\n')
    for (const { from, to } of findMatches(text, query)) matches.push({ from: pos + 1 + from, to: pos + 1 + to })
    return false
  })
  return matches
}

function build(doc: Node, query: string, matches: Match[], wanted: number): FindState {
  const index = Math.min(wanted, Math.max(0, matches.length - 1))
  const decorations = DecorationSet.create(
    doc,
    matches.map(({ from, to }, i) => Decoration.inline(from, to, { class: i === index ? 'found found-current' : 'found' }))
  )
  return { query, matches, index, decorations }
}

/** Açık sayfada aranan sözcüğün geçtiği yerleri işaretler. Metni değiştirmez. */
export const Find = Extension.create({
  name: 'find',
  addProseMirrorPlugins: () => [
    new Plugin<FindState>({
      key,
      state: {
        init: () => NONE,
        apply(tr, value) {
          const next = tr.getMeta(key) as { query: string; index: number } | undefined
          if (!next && !(tr.docChanged && value.query)) return value
          const query = next?.query ?? value.query
          if (!query) return NONE
          const matches = !tr.docChanged && query === value.query ? value.matches : matchesIn(tr.doc, query)
          // -1: imleçten sonraki ilk eşleşme
          const first = matches.findIndex(({ from }) => from >= tr.selection.from)
          return build(tr.doc, query, matches, next ? (next.index < 0 ? Math.max(0, first) : next.index) : value.index)
        }
      },
      props: { decorations: (state) => key.getState(state)?.decorations }
    })
  ]
})

export const findState = (editor: Editor): FindState => key.getState(editor.state) ?? NONE

export function find(editor: Editor, query: string, index = -1): void {
  editor.view.dispatch(editor.state.tr.setMeta(key, { query, index }))
  editor.view.dom.querySelector('.found-current')?.scrollIntoView({ block: 'center' })
}

export function step(editor: Editor, by: 1 | -1): void {
  const { query, matches, index } = findState(editor)
  if (matches.length) find(editor, query, (index + by + matches.length) % matches.length)
}

/** Aramayı kapatır, imleci bulunan yere koyar. */
export function closeFind(editor: Editor): void {
  const { matches, index } = findState(editor)
  const match = matches[index]
  if (match) editor.commands.setTextSelection(match)
  find(editor, '')
  editor.view.focus()
}
