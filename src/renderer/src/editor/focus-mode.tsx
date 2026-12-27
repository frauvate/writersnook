import type { Editor } from '@tiptap/react'
import { useEffect, useLayoutEffect, useState } from 'react'
import { api } from '../api'
import type { OverlayStore } from './entry-link'

const AWAKE = 2000

/**
 * Yazıdan başka her şeyi gizler ve pencereyi tam ekran yapar. Gizleme app.css içinde, `data-focus-mode` ile.
 * Bölümden çıkınca kendiliğinden kapanır.
 */
export function useFocusMode(editor: Editor, overlay: OverlayStore) {
  const [on, setOn] = useState(false)

  useLayoutEffect(() => {
    if (!on) return
    document.body.dataset['focusMode'] = ''
    void api.window.setFullScreen(true)
    // Basılan düğme gizlendi, odak kaybolmasın.
    if (!document.activeElement?.closest('.page')) editor.view.focus()
    return () => {
      delete document.body.dataset['focusMode']
      void api.window.setFullScreen(false)
    }
  }, [on, editor])

  useEffect(() => {
    // Öbür kısayollardan önce çalışır.
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'F11') {
        event.preventDefault()
        if (!event.repeat && !document.querySelector('dialog[open]')) setOn((current) => !current)
      } else if (on && event.ctrlKey && !event.altKey && !event.shiftKey && ['1', '2', '3'].includes(event.key)) {
        // Gizli menüler görünmeden açılıp kapanmasın.
        event.preventDefault()
        event.stopPropagation()
      } else if (on && event.ctrlKey && event.shiftKey && event.key.toLowerCase() === 'm') {
        // Not yazmak için not sütunu görünmeli.
        setOn(false)
      } else if (on && event.key === 'Escape' && !event.isComposing) {
        // Escape önce açık pencereyi, listeyi, kartı veya aramayı kapatır.
        const busy = overlay.get() || document.querySelector('dialog[open]') || (event.target as Element).closest?.('.find')
        if (!busy) setOn(false)
      }
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [on, overlay])

  return { on, setOn }
}

/** Fare oynayınca görünür, yazarken kaybolur. */
export function FocusExit({ onExit }: { onExit: () => void }) {
  const [awake, setAwake] = useState(true)

  useEffect(() => {
    let timer = setTimeout(() => setAwake(false), AWAKE)
    let last: { x: number; y: number } | null = null
    function onMove({ clientX: x, clientY: y }: MouseEvent) {
      // Metin kayınca tarayıcı, fare durduğu halde olay üretir.
      const moved = last && (last.x !== x || last.y !== y)
      last = { x, y }
      if (!moved) return
      clearTimeout(timer)
      setAwake(true)
      timer = setTimeout(() => setAwake(false), AWAKE)
    }
    window.addEventListener('mousemove', onMove)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('mousemove', onMove)
    }
  }, [])

  return (
    <button className="link focus-exit" data-awake={awake || undefined} title="Esc or F11" onMouseDown={(e) => e.preventDefault()} onClick={onExit}>
      Exit focus mode
    </button>
  )
}
