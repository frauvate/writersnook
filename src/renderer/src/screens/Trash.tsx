import type { EntryKind, TrashItem } from '../../../shared/types'
import { api, errorMessage, unwrap, useLoad } from '../api'
import { Icon } from '../components/Icon'
import { LoadError } from '../components/LoadError'
import { kinds } from '../entries'
import { UNTITLED_CHAPTER } from '../format'

const labels = {
  project: 'Proje', story: 'Hikaye', chapter: 'Bölüm',
  character: 'Karakter', location: 'Mekan', wiki: 'Wiki sayfası'
}
const nameOf = ({ kind, title }: TrashItem) =>
  title || (kind in kinds ? kinds[kind as EntryKind].untitled : UNTITLED_CHAPTER)
const date = new Intl.DateTimeFormat('tr', { dateStyle: 'long' })

export function Trash({ onBack }: { onBack: () => void }) {
  const { data: items, error, reload, setError } = useLoad(api.trash.list)

  async function restore(item: TrashItem) {
    try {
      await unwrap(api.trash.restore(item.kind, item.id))
      await reload()
    } catch (cause) {
      setError(errorMessage(cause))
    }
  }

  return (
    <main className="library">
      <button className="link" onClick={onBack}><Icon name="back" />Kitaplık</button>
      <h1>Çöp kutusu</h1>
      {error && <LoadError message={error} onRetry={reload} />}
      {items?.length === 0 && <p className="muted">Çöp kutusu boş.</p>}
      <ul className="contents">
        {items?.map((item) => (
          <li key={item.id} className="contents-row">
            <div className="contents-main">
              <span className="contents-title">{nameOf(item)}</span>
              <span className="muted">
                {labels[item.kind]}{item.parent && `, ${item.parent}`}. {date.format(new Date(item.deletedAt))} tarihinde silindi.
              </span>
            </div>
            <button
              className="button"
              aria-label={`Geri getir: ${nameOf(item)}`}
              onClick={() => restore(item)}
            >
              Geri getir
            </button>
          </li>
        ))}
      </ul>
    </main>
  )
}
