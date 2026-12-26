import type { ChapterStatus } from '../../shared/types'

export const UNTITLED_CHAPTER = 'Adsız bölüm'

export const statusLabels: Record<ChapterStatus, string> = {
  draft: 'Taslak',
  revising: 'Düzeltiliyor',
  done: 'Bitti'
}

export const words = (count: number): string => `${count.toLocaleString('tr')} kelime`

const WORDS_PER_MINUTE = 200

export function readingTime(count: number): string {
  if (count < WORDS_PER_MINUTE) return '1 dakikadan kısa okuma'
  const minutes = Math.round(count / WORDS_PER_MINUTE)
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  const parts = [hours && `${hours} saat`, rest && `${rest} dakika`].filter(Boolean)
  return `yaklaşık ${parts.join(' ')} okuma`
}

const NUMERALS: [number, string][] = [
  [1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'],
  [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']
]

export function roman(value: number): string {
  let rest = value
  let result = ''
  for (const [size, numeral] of NUMERALS) {
    while (rest >= size) {
      result += numeral
      rest -= size
    }
  }
  return result
}
