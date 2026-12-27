import type {
  Backup, BackupProject, Chapter, ChapterDraft, ChapterStatus, ChapterSummary, Entry, EntryDraft, EntryInput, EntryKind,
  EntrySummary, ExportInput, ExportResult, GraphData, Mentions, Note, NoteTarget, Picture, Project, Relation,
  FolderChoice, RelationInput, ReplaceChoice, ReplaceInput, ReplacePreview, ReplaceResult, SearchResult, StartFrom,
  StorageStatus, Story, TrashItem, TrashKind, Version, VersionSummary
} from './types'

/** Main process'teki veri işlemleri. Arayüz bunların Promise'li halini görür (Api). */
export interface Stores {
  projects: {
    list(): Project[]
    create(input: EntryInput): Project
    update(id: string, input: EntryInput): Project
    setImage(id: string, image: Picture | null): Project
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
    setImage(id: string, image: Picture | null): Picture | null
    reorder(storyId: string, ids: string[]): null
    remove(id: string): null
  }
  versions: {
    /** Yeniden eskiye */
    list(chapterId: string): VersionSummary[]
    get(id: string): Version
    /** Bölümü bu haline döndürür. Şu anki metin de sürüm olarak saklanır. */
    restore(id: string): null
  }
  entries: {
    /** Tür verilmezse projedeki bütün kayıtlar gelir. */
    list(projectId: string, kind?: EntryKind): EntrySummary[]
    get(id: string): Entry
    create(projectId: string, kind: EntryKind): EntrySummary
    save(id: string, draft: EntryDraft): EntrySummary
    /** Bu kayda bağlanan bölümler ve sayfalar */
    mentions(id: string): Mentions
    setParent(id: string, parentId: string | null): EntrySummary
    setStories(id: string, storyIds: string[]): EntrySummary
    setImage(id: string, image: Picture | null): EntrySummary
    remove(id: string): null
  }
  relations: {
    list(entryId: string): Relation[]
    create(entryId: string, input: RelationInput): Relation[]
    remove(id: string): null
    restore(id: string): null
  }
  notes: {
    list(target: NoteTarget): Note[]
    create(target: NoteTarget, quote: string): Note
    save(id: string, body: string): null
    remove(id: string): null
    restore(id: string): null
  }
  search: {
    /** Proje verilmezse bütün projelerde arar. */
    query(text: string, projectId: string | null): SearchResult
  }
  replace: {
    preview(input: ReplaceInput): ReplacePreview
    /** Önce yedek alır. Bölümlerin eski hali ayrıca sürüm geçmişinde kalır. */
    apply(input: ReplaceInput, choices: ReplaceChoice[]): ReplaceResult
    /** Son değiştirmeyi geri alır. */
    undo(): null
  }
  backups: {
    list(): Backup[]
    inspect(name: string): BackupProject[]
    /** Tek bir projeyi yedekteki haline döndürür. Önce yedek alınır. */
    restore(name: string, projectId: string): null
  }
  /** Yazıların ve yedeklerin yeri. Kitaplık açılamamışken de çalışan tek store budur. */
  storage: {
    status(): StorageStatus
    /** Klasör seçtirir ve denetler, henüz kullanmaz. Vazgeçilirse null döner. */
    pick(what: 'data' | 'backups'): Promise<FolderChoice | null>
    /** Kitaplığı açar veya kurar, sonra pencereyi yeniden yükler. Yollar `pick` ile seçilmiş olmalı. */
    start(input: { data: string; backups: string | null; from: StartFrom }): Promise<null>
    /** Yazıları yeni klasöre kopyalar ve oradan sürdürür. Klasörde kitaplık varsa onu açar. Eskisi yerinde kalır. */
    move(path: string): Promise<null>
    setBackups(path: string | null): Promise<null>
    /** Disk yeniden takıldıysa kitaplığı açar. */
    retry(): null
    reveal(what: 'data' | 'backups'): null
  }
  exporter: {
    /** Yer sordurur ve dosyayı yazar. Vazgeçilirse null döner. */
    run(input: ExportInput): Promise<ExportResult | null>
    /** Son yazılan dosyayı klasöründe gösterir. */
    reveal(): null
  }
  graph: {
    get(projectId: string): GraphData
  }
  images: {
    /** Dosya seçtirir, kopyalar ve kopyanın adını döndürür. Vazgeçilirse null döner. */
    pick(): Promise<string | null>
  }
  trash: {
    list(): TrashItem[]
    restore(kind: TrashKind, id: string): null
  }
  window: {
    /** Odak modu için */
    setFullScreen(on: boolean): null
  }
}

/** Köprüden geçmesine izin verilen işlemler. Burada olmayan bir şey arayüzden çağrılamaz. */
export const methods = {
  projects: ['list', 'create', 'update', 'setImage', 'remove'],
  stories: ['list', 'create', 'update', 'remove'],
  chapters: ['list', 'get', 'create', 'save', 'setStatus', 'setImage', 'reorder', 'remove'],
  versions: ['list', 'get', 'restore'],
  entries: ['list', 'get', 'create', 'save', 'mentions', 'setParent', 'setStories', 'setImage', 'remove'],
  relations: ['list', 'create', 'remove', 'restore'],
  notes: ['list', 'create', 'save', 'remove', 'restore'],
  search: ['query'],
  replace: ['preview', 'apply', 'undo'],
  backups: ['list', 'inspect', 'restore'],
  storage: ['status', 'pick', 'start', 'move', 'setBackups', 'retry', 'reveal'],
  exporter: ['run', 'reveal'],
  graph: ['get'],
  images: ['pick'],
  trash: ['list', 'restore'],
  window: ['setFullScreen']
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
