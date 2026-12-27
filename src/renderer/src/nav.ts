import type { EntryKind, Project, Story } from '../../shared/types'
import { kinds } from './entries'

/** Aramadan gelindiyse sayfada gösterilecek sözcük veya not */
export interface Focus {
  find?: string
  noteId?: string
}

/** Bir projenin içinde açık olan sayfa */
export type View =
  | { section: 'stories'; story?: Story; chapterId?: string; focus?: Focus }
  | { section: 'graph' }
  /** `from`: sayfa başka bir yerden açıldıysa geri dönülecek yer */
  | { section: EntryKind; entryId?: string; from?: View; focus?: Focus }

export type Place = { at: 'library' } | { at: 'trash' } | { at: 'backups' } | { at: 'storage' } | { at: 'project'; project: Project; view: View }

export const entryKinds: EntryKind[] = ['character', 'location', 'wiki']
export const sectionLabel = (section: View['section']): string =>
  section === 'stories' ? 'Stories' : section === 'graph' ? 'Graph' : kinds[section].plural
