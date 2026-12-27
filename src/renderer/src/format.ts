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

const day = new Intl.DateTimeFormat('en', { dateStyle: 'long', timeZone: 'UTC' })
const moment = new Intl.DateTimeFormat('en', { dateStyle: 'long', timeStyle: 'short', hourCycle: 'h23' })
/** Günlük yedeklerin saati yoktur. */
export const dateOf = ({ date }: { date: string }): string => (date.length === 10 ? day : moment).format(new Date(date))

/** Birkaç ad, gerisi sayıyla */
export function listed(titles: string[]): string {
  if (titles.length === 0) return 'no projects'
  const shown = titles.slice(0, 3).map((title) => `“${title}”`).join(', ')
  return titles.length > 3 ? `${shown} and ${titles.length - 3} more` : shown
}
