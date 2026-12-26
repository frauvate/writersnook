import type {
  Chapter, ChapterDraft, ChapterStatus, ChapterSummary, Entry, EntryDraft, EntryInput, EntryKind,
  EntrySummary, Project, Story, TrashItem, TrashKind
} from './types'

/** Main process'teki veri işlemleri. Arayüz bunların Promise'li halini görür (Api). */
export interface Stores {
  projects: {
    list(): Project[]
    create(input: EntryInput): Project
    update(id: string, input: EntryInput): Project
    remove(id: string): null
  }
  stories: {
    list(projectId: string): Story[]
    create(projectId: string, input: EntryInput): Story
    update(id: string, input: EntryInput): Story
    remove(id: string): null
  }
  chapters: {
    list(storyId: string): ChapterSummary[]
    get(id: string): Chapter
    create(storyId: string): ChapterSummary
    save(id: string, draft: ChapterDraft): ChapterSummary
    setStatus(id: string, status: ChapterStatus): ChapterSummary
    reorder(storyId: string, ids: string[]): null
    remove(id: string): null
  }
  entries: {
    /** Tür verilmezse projedeki bütün kayıtlar gelir. */
    list(projectId: string, kind?: EntryKind): EntrySummary[]
    get(id: string): Entry
    create(projectId: string, kind: EntryKind): EntrySummary
    save(id: string, draft: EntryDraft): EntrySummary
    setParent(id: string, parentId: string | null): EntrySummary
    setStories(id: string, storyIds: string[]): EntrySummary
    remove(id: string): null
  }
  images: {
    /** Dosya seçtirir ve kopyalar. Vazgeçilirse null döner. */
    choose(entryId: string): Promise<EntrySummary | null>
    clear(entryId: string): EntrySummary
  }
  trash: {
    list(): TrashItem[]
    restore(kind: TrashKind, id: string): null
  }
}

/** Köprüden geçmesine izin verilen işlemler. Burada olmayan bir şey arayüzden çağrılamaz. */
export const methods = {
  projects: ['list', 'create', 'update', 'remove'],
  stories: ['list', 'create', 'update', 'remove'],
  chapters: ['list', 'get', 'create', 'save', 'setStatus', 'reorder', 'remove'],
  entries: ['list', 'get', 'create', 'save', 'setParent', 'setStories', 'remove'],
  images: ['choose', 'clear'],
  trash: ['list', 'restore']
} as const satisfies { [N in keyof Stores]: readonly (keyof Stores[N])[] }

/** Hatalar da veri olarak döner; böylece mesaj arayüze bozulmadan ulaşır. */
export type Result<T> = { ok: true; value: T } | { ok: false; error: string }

export type Api = {
  [N in keyof Stores]: {
    [M in keyof Stores[N]]: Stores[N][M] extends (...args: infer A) => infer R
      ? (...args: A) => Promise<Result<Awaited<R>>>
      : never
  }
}

export const IMAGE_SCHEME = 'nook-image'

export interface Bridge extends Api {
  /** Pencere kapanmadan önce bekleyen kayıtları tamamlamak için çağrılır. */
  onBeforeClose(flush: () => Promise<void>): void
}
