import type { EntryKind, EntrySummary } from '../../shared/types'

interface KindText {
  singular: string
  plural: string
  untitled: string
  create: string
  createFirst: string
  remove: string
  empty: string
  tagline: string
  category: string
  categories: string[]
  parent: string | null
}

/** Üç kayıt türünün arayüzdeki bütün farkları burada. */
export const kinds: Record<EntryKind, KindText> = {
  character: {
    singular: 'Character',
    plural: 'Characters',
    untitled: 'Untitled character',
    create: 'New character',
    createFirst: 'Create your first character',
    remove: 'Delete character',
    empty: 'Characters are shared by every story in this project. Write one once and link it to any story you like.',
    tagline: 'Their role, e.g. last keeper of the castle',
    category: 'Importance',
    categories: ['Main character', 'Side character', 'Antagonist'],
    parent: null
  },
  location: {
    singular: 'Place',
    plural: 'Places',
    untitled: 'Untitled place',
    create: 'New place',
    createFirst: 'Create your first place',
    remove: 'Delete place',
    empty: 'Cities, houses, rooms. A place can sit inside another place.',
    tagline: 'Describe its atmosphere in one sentence',
    category: 'Type',
    categories: ['Region', 'City', 'Building', 'Room', 'Nature'],
    parent: 'Located in'
  },
  wiki: {
    singular: 'Wiki',
    plural: 'Wiki',
    untitled: 'Untitled page',
    create: 'New page',
    createFirst: 'Create your first page',
    remove: 'Delete page',
    empty: 'The rules of your world live here: magic system, language, culture, history and any category you add.',
    tagline: 'Short description',
    category: 'Category',
    categories: ['Magic system', 'Language', 'Culture', 'History'],
    parent: 'Parent page'
  }
}

export const titleOf = (entry: Pick<EntrySummary, 'title' | 'kind'>): string =>
  entry.title || kinds[entry.kind].untitled

/** Kategoriye göre gruplar: önce hazır kategoriler, sonra kullanıcınınkiler, en sonda kategorisizler. */
export function groupByCategory(kind: EntryKind, entries: EntrySummary[]): [string, EntrySummary[]][] {
  const groups = new Map<string, EntrySummary[]>()
  for (const entry of entries) groups.set(entry.category, [...(groups.get(entry.category) ?? []), entry])
  const order = kinds[kind].categories
  const rank = (category: string) =>
    category === '' ? Infinity : order.includes(category) ? order.indexOf(category) : order.length
  return [...groups].sort(([a], [b]) => {
    const [x, y] = [rank(a), rank(b)]
    return x === y ? a.localeCompare(b, 'tr') : x - y
  })
}

/** Bir kaydın üst sayfası olamayacaklar: kendisi ve altındakiler. */
export function withDescendants(id: string, entries: EntrySummary[]): Set<string> {
  const found = new Set([id])
  for (const current of found) {
    for (const entry of entries) if (entry.parentId === current) found.add(entry.id)
  }
  return found
}
