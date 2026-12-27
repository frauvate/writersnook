/** Görselin gösterilecek alanı; her değer görselin enine veya boyuna oranıdır (0-1). */
export interface Crop {
  x: number
  y: number
  width: number
  height: number
}

/** `images` klasöründeki özgün dosya ve gösterilecek alanı. Kırpma yoksa ortası gösterilir. */
export interface Picture {
  name: string
  crop: Crop | null
}

export interface EntryInput {
  title: string
  description: string
}

export interface Project extends EntryInput {
  id: string
  /** Kitaplıktaki kapak görseli */
  image: Picture | null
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
  marks?: { type: string; attrs?: Record<string, unknown> }[]
  [key: string]: unknown
}

export interface Chapter extends ChapterSummary {
  /** Başlığın üstündeki görsel */
  image: Picture | null
  content: DocNode
}

export interface ChapterDraft {
  title: string
  content: DocNode
}

/** Bölümün eski bir hali */
export interface VersionSummary {
  id: string
  title: string
  wordCount: number
  /** Metnin bu haliyle son yazıldığı an */
  savedAt: string
}

export interface Version extends VersionSummary {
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
  /** Metnin başı, önizleme için */
  excerpt: string
  /** Silinmiş üst sayfa null görünür */
  parentId: string | null
  /** Görsel klasöründeki dosya adı */
  image: Picture | null
  /** Elle bağlanan hikayeler */
  storyIds: string[]
  /** Bölüm metninde geçtiği hikayeler */
  mentionedStoryIds: string[]
}

export interface Mentions {
  chapters: { id: string; title: string; storyId: string }[]
  entries: { id: string; title: string; kind: EntryKind }[]
}

/** Bir kaydın gözünden ilişki: `label`, karşıdaki kaydın bu kayda göre ne olduğudur. */
export interface Relation {
  id: string
  entry: { id: string; title: string; kind: EntryKind }
  label: string
}

export interface RelationInput {
  otherId: string
  /** Karşıdaki kayıt buna göre nedir */
  label: string
  /** Bu kayıt karşıdakine göre nedir. Boşsa `label` ile aynı. */
  reverseLabel: string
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

export type TrashKind = 'project' | 'story' | 'chapter' | 'note' | EntryKind

export interface TrashItem {
  kind: TrashKind
  id: string
  title: string
  /** Öğenin içinde bulunduğu proje veya hikaye */
  parent: string | null
  deletedAt: string
}

export interface GraphChapter {
  id: string
  title: string
  storyId: string
  storyTitle: string
  /** Hikayedeki sırası, 1'den başlar */
  number: number
}

/** Kayıtların kendisi dışında grafı çizmek için gerekenler. `source` ve `target` kimliktir. */
export interface GraphData {
  chapters: GraphChapter[]
  mentions: { source: string; target: string }[]
  /** `targetLabel`: target, source'a göre nedir */
  relations: { source: string; target: string; targetLabel: string; sourceLabel: string }[]
}

/** Not eklenebilen sayfalar */
export interface NoteTarget {
  kind: 'chapter' | 'entry' | 'story'
  id: string
}

export interface Note {
  id: string
  /** Notun bağlandığı yazı. Boşsa not bütün sayfaya aittir. */
  quote: string
  body: string
}

export type SearchKind = 'chapter' | 'story' | 'note' | EntryKind

export interface SearchHit {
  kind: SearchKind
  /** Bölümün, kaydın, hikayenin veya notun kimliği */
  id: string
  /** Açılacak sayfanın adı */
  title: string
  projectId: string
  projectTitle: string
  storyId: string | null
  storyTitle: string | null
  /** Notun ait olduğu sayfa */
  target: { kind: 'chapter' | 'story' | EntryKind; id: string } | null
  /** Sayfanın metninde kaç kez geçtiği. 0 ise yalnızca adında veya kısa tanımındadır. */
  count: number
  before: string
  match: string
  after: string
}

export interface SearchResult {
  hits: SearchHit[]
  /** Listelenenden fazlası olabilir. */
  total: number
}

/** Değiştirme kuralları (shared/replace.ts) */
export interface ReplaceRules {
  find: string
  replacement: string
  matchCase: boolean
  wholeWord: boolean
}

export interface ReplaceInput extends ReplaceRules {
  projectId: string
  /** Verilirse yalnızca bu sayfa ve notları */
  page: NoteTarget | null
}

export interface ReplacePage {
  kind: SearchKind
  id: string
  title: string
  storyTitle: string | null
  /** Notun ait olduğu sayfanın türü */
  targetKind: 'chapter' | 'story' | EntryKind | null
  /** `result`: eşleşmenin yerine yazılacak metin */
  matches: { before: string; match: string; result: string; after: string }[]
}

export interface ReplacePreview {
  /** Çok fazla eşleşme varsa boştur */
  pages: ReplacePage[]
  total: number
  /** Türkçe metinde kesme işaretiyle ek alanlar: ekler değiştirilmez */
  endings: number
}

export interface ReplaceChoice {
  kind: SearchKind
  id: string
  /** Önizlemedeki eşleşme sayısı; metin değiştiyse tutmaz */
  count: number
  /** Değiştirilecek eşleşmelerin sırası */
  indexes: number[]
}

export interface ReplaceResult {
  matches: number
  pages: number
}

export interface Backup {
  /** Yedek klasöründeki dosya adı */
  name: string
  kind: 'daily' | 'update' | 'replace' | 'restore'
  /** Günlük yedekte yalnızca gün (2026-12-27), öbürlerinde saat de var */
  date: string
  size: number
}

export interface LatestBackup {
  date: string
  projects: string[]
}

export interface StorageStatus {
  /** new: ilk açılış, missing: yazıların klasörü yerinde değil, broken: açılamıyor */
  state: 'ready' | 'new' | 'missing' | 'broken'
  error: string | null
  /** Yazıların klasörü; ilk açılışta önerilen yer, bilinmiyorsa null */
  data: string | null
  /** Ayrı yedek klasörü. null ise yazıların yanında. */
  backups: string | null
  /** Ayrı yedek klasörüne şu an ulaşılamıyor */
  backupsMissing: boolean
  /** Kaynak koddan çalıştırırken yazılmış kitaplıktaki projeler */
  earlier: string[] | null
  latest: LatestBackup | null
}

/** Kullanıcının seçtiği klasör, kullanılmadan önce */
export interface FolderChoice {
  path: string
  /** Klasörde zaten kitaplık varsa projeleri */
  projects: string[] | null
  synced: boolean
  /** Klasördeki en yeni yedek */
  latest: LatestBackup | null
}

export type StartFrom = 'existing' | 'empty' | 'earlier' | 'backup'

interface ProjectSize {
  stories: number
  chapters: number
  words: number
}

export interface BackupProject extends ProjectSize {
  id: string
  title: string
  /** Projenin şu anki hali. Silinmişse null. */
  now: ProjectSize | null
}

export type ExportFormat = 'docx' | 'pdf' | 'md'

export interface ExportInput {
  source: NoteTarget
  /** Hikayede dışa aktarılacak bölümler */
  chapterIds?: string[]
  format: ExportFormat
  pageSize: 'A4' | 'A5'
  pictures: boolean
}

export interface ExportResult {
  path: string
  /** Dosyası açılamadığı için konamayan görsel sayısı */
  missingPictures: number
}
