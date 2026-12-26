import type { EntryKind, Project, Story } from '../../shared/types'
import { kinds } from './entries'

/** Bir projenin içinde açık olan sayfa */
export type View =
  | { section: 'stories'; story?: Story; chapterId?: string }
  | { section: 'graph' }
  /** `from`: sayfa başka bir yerden açıldıysa geri dönülecek yer */
  | { section: EntryKind; entryId?: string; from?: View }

export type Place = { at: 'library' } | { at: 'trash' } | { at: 'project'; project: Project; view: View }

export const entryKinds: EntryKind[] = ['character', 'location', 'wiki']
export const sectionLabel = (section: View['section']): string =>
  section === 'stories' ? 'Hikayeler' : section === 'graph' ? 'Graf' : kinds[section].plural
