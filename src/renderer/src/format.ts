import type { ChapterStatus } from '../../shared/types'

export { roman } from '../../shared/text'

export const UNTITLED_CHAPTER = 'Untitled chapter'

export const statusLabels: Record<ChapterStatus, string> = {
  draft: 'Draft',
  revising: 'Revising',
  done: 'Done'
}

export const plural = (count: number, noun: string): string => `${count.toLocaleString('en')} ${noun}${count === 1 ? '' : 's'}`

export const words = (count: number): string => plural(count, 'word')

const WORDS_PER_MINUTE = 200

export function readingTime(count: number): string {
  if (count < WORDS_PER_MINUTE) return 'less than a minute to read'
  const minutes = Math.round(count / WORDS_PER_MINUTE)
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  const parts = [hours && `${hours} hr`, rest && `${rest} min`].filter(Boolean)
  return `about ${parts.join(' ')} to read`
}
