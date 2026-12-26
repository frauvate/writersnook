export interface EntryInput {
  title: string
  description: string
}

export interface Project extends EntryInput {
  id: string
  createdAt: string
  updatedAt: string
}

export interface Story extends EntryInput {
  id: string
  projectId: string
  createdAt: string
  updatedAt: string
  chapterCount: number
  wordCount: number
}

export type ChapterStatus = 'draft' | 'revising' | 'done'

export interface ChapterSummary {
  id: string
  storyId: string
  title: string
  status: ChapterStatus
  wordCount: number
}

/** TipTap/ProseMirror belgesi. */
export interface DocNode {
  type: string
  text?: string
  content?: DocNode[]
  [key: string]: unknown
}

export interface Chapter extends ChapterSummary {
  content: DocNode
}

export interface ChapterDraft {
  title: string
  content: DocNode
}

export type EntryKind = 'character' | 'location' | 'wiki'

/** Karakter, mekan ve wiki sayfası aynı yapıdadır. */
export interface EntrySummary {
  id: string
  projectId: string
  kind: EntryKind
  title: string
  /** Karakterde rol, mekanda atmosfer cümlesi, wikide kısa açıklama */
  tagline: string
  category: string
  /** Silinmiş üst sayfa null görünür */
  parentId: string | null
  /** Görsel klasöründeki dosya adı */
  image: string | null
  storyIds: string[]
}

export interface Entry extends EntrySummary {
  content: DocNode
}

export interface EntryDraft {
  title: string
  tagline: string
  category: string
  content: DocNode
}

export type TrashKind = 'project' | 'story' | 'chapter' | EntryKind

export interface TrashItem {
  kind: TrashKind
  id: string
  title: string
  /** Öğenin içinde bulunduğu proje veya hikaye */
  parent: string | null
  deletedAt: string
}
