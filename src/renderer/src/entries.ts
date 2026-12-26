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
    singular: 'Karakter',
    plural: 'Karakterler',
    untitled: 'Adsız karakter',
    create: 'Yeni karakter',
    createFirst: 'İlk karakterini oluştur',
    remove: 'Karakteri sil',
    empty: 'Karakterler bu projenin bütün hikayelerinde ortaktır. Birini bir kez yaz, istediğin hikayeye bağla.',
    tagline: 'Rolü, örneğin şatonun son bekçisi',
    category: 'Önem',
    categories: ['Ana karakter', 'Yan karakter', 'Karşıt karakter'],
    parent: null
  },
  location: {
    singular: 'Mekan',
    plural: 'Mekanlar',
    untitled: 'Adsız mekan',
    create: 'Yeni mekan',
    createFirst: 'İlk mekanını oluştur',
    remove: 'Mekanı sil',
    empty: 'Şehirler, evler, odalar. Bir mekanı başka bir mekanın içine yerleştirebilirsin.',
    tagline: 'Atmosferini bir cümleyle anlat',
    category: 'Tür',
    categories: ['Bölge', 'Şehir', 'Yapı', 'Oda', 'Doğa'],
    parent: 'İçinde bulunduğu yer'
  },
  wiki: {
    singular: 'Wiki',
    plural: 'Wiki',
    untitled: 'Adsız sayfa',
    create: 'Yeni sayfa',
    createFirst: 'İlk sayfanı oluştur',
    remove: 'Sayfayı sil',
    empty: 'Dünyanın kuralları burada durur: büyü sistemi, dil, kültür, tarih ve kendi ekleyeceğin kategoriler.',
    tagline: 'Kısa açıklama',
    category: 'Kategori',
    categories: ['Büyü sistemi', 'Dil', 'Kültür', 'Tarih'],
    parent: 'Üst sayfa'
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
