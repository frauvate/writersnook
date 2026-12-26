import type { ChapterStatus } from '../../shared/types'

export const UNTITLED_CHAPTER = 'Adsız bölüm'

export const statusLabels: Record<ChapterStatus, string> = {
  draft: 'Taslak',
  revising: 'Düzeltiliyor',
  done: 'Bitti'
}

export const words = (count: number): string => `${count.toLocaleString('tr')} kelime`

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
