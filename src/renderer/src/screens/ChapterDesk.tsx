import { useCallback } from 'react'
import type { ChapterSummary, Story } from '../../../shared/types'
import { api, errorMessage, unwrap, useLoad } from '../api'
import { Icon } from '../components/Icon'
import { LoadError } from '../components/LoadError'
import { ChapterEditor } from '../editor/ChapterEditor'
import { contentProblem } from '../editor/extensions'
import { roman, UNTITLED_CHAPTER } from '../format'

interface Props {
  story: Story
  chapterId: string
  onChapter: (id: string | null) => void
}

export function ChapterDesk({ story, chapterId, onChapter }: Props) {
  const list = useLoad(useCallback(() => api.chapters.list(story.id), [story.id]))
  const opened = useLoad(useCallback(() => api.chapters.get(chapterId), [chapterId]))
  const chapter = opened.data?.id === chapterId ? opened.data : null
  const problem = chapter && contentProblem(chapter.content)
  const error = opened.error ?? list.error

  const { setData } = list
  const onSummary = useCallback(
    (summary: ChapterSummary) =>
      setData((all) => all?.map((item) => (item.id === summary.id ? summary : item)) ?? null),
    [setData]
  )

  async function create() {
    try {
      const created = await unwrap(api.chapters.create(story.id))
      await list.reload()
      onChapter(created.id)
    } catch (cause) {
      list.setError(errorMessage(cause))
    }
  }

  return (
    <div className="shell">
      <aside className="sidebar">
        <button className="link" onClick={() => onChapter(null)}><Icon name="back" />Bölümler</button>
        <p className="sidebar-title">{story.title}</p>
        <nav aria-label="Bölümler">
          {list.data?.map((item, index) => (
            <button
              key={item.id}
              className="nav-item nav-chapter"
              aria-current={item.id === chapterId ? 'page' : undefined}
              onClick={() => item.id !== chapterId && onChapter(item.id)}
            >
              <span className="nav-numeral" aria-hidden="true">{roman(index + 1)}</span>
              <span>{item.title || UNTITLED_CHAPTER}</span>
            </button>
          ))}
        </nav>
        <button className="link" onClick={create}>Yeni bölüm</button>
      </aside>

      {error ? (
        <main className="workspace">
          <LoadError
            message={error}
            onRetry={() => {
              void opened.reload()
              void list.reload()
            }}
          />
        </main>
      ) : problem ? (
        <main className="workspace">
          <h1>Bu bölüm açılamadı</h1>
          <p>Yazın veritabanında duruyor ve değiştirilmedi, ama uygulama biçimini tanımıyor.</p>
          <p className="muted">{problem}</p>
        </main>
      ) : chapter && list.data ? (
        <ChapterEditor
          key={chapter.id}
          chapter={chapter}
          numeral={roman(list.data.findIndex((item) => item.id === chapter.id) + 1)}
          onSummary={onSummary}
        />
      ) : (
        <main className="workspace" aria-busy="true" />
      )}
    </div>
  )
}
