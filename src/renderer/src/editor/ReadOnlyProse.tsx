import { EditorContent, useEditor } from '@tiptap/react'
import { languageOf } from '../../../shared/text'
import type { DocNode } from '../../../shared/types'
import { contentProblem, extensions } from './extensions'

interface Props {
  content: DocNode
  label: string
  /** Metindeki bir bağa tıklanınca */
  onLink?: (entryId: string) => void
}

/** Kaydedilmiş bir metni değiştirilemeden gösterir. Başka bir metin için `key` ile yeniden kurulmalı. */
export function ReadOnlyProse(props: Props) {
  const problem = contentProblem(props.content)
  if (problem) return <p className="error" role="alert">This text could not be shown: the app does not recognise its format. {problem}</p>
  return <Text {...props} />
}

function Text({ content, label, onLink }: Props) {
  const editor = useEditor({
    extensions,
    content,
    editable: false,
    editorProps: {
      attributes: ({ doc }) => ({ class: 'prose', role: 'document', 'aria-label': label, lang: languageOf(doc.textContent) })
    }
  })
  return (
    <EditorContent
      editor={editor}
      onClick={(event) => {
        const link = event.target instanceof Element ? event.target.closest('[data-entry-id]') : null
        const entryId = link?.getAttribute('data-entry-id')
        if (entryId) onLink?.(entryId)
      }}
    />
  )
}
