import type { DocNode } from './types'

/** Paragraf ve başlık gibi metin blokları satır sonuyla ayrılır. */
export function plainText(node: DocNode): string {
  const blocks: string[] = []
  function inline(n: DocNode): string {
    if (n.type === 'hardBreak') return '\n'
    return n.text ?? (n.content ?? []).map(inline).join('')
  }
  function walk(n: DocNode): void {
    const children = n.content ?? []
    if (children.some((c) => c.type === 'text' || c.type === 'hardBreak')) blocks.push(inline(n))
    else children.forEach(walk)
  }
  walk(node)
  return blocks.join('\n')
}

/** Metinde bağlanan kayıtların kimlikleri. İşaretin adı editördeki EntryLink ile aynıdır. */
export const ENTRY_LINK = 'entryLink'

/** Büyük baş harfle başlayan paragrafın özelliği */
export const DROP_CAP = 'dropCap'

/** Kenar notunun bağlandığı metin. İşaretin adı editördeki NoteMark ile aynıdır. */
export const NOTE_MARK = 'note'

/** Paragrafın ilk harfinin yeri. `mark`: önündeki tırnak veya konuşma çizgisinin uzunluğu. */
export function firstLetter(text: string): { mark: number; end: number } | null {
  const match = /^([^\p{L}\p{N}\n]{0,4})[\p{L}\p{N}]\p{M}*/u.exec(text)
  return match && { mark: match[1]!.length, end: match[0].length }
}

export function linkedEntryIds(node: DocNode, found = new Set<string>()): Set<string> {
  for (const mark of node.marks ?? []) {
    const id = mark.type === ENTRY_LINK ? mark.attrs?.['entryId'] : null
    if (typeof id === 'string') found.add(id)
  }
  node.content?.forEach((child) => linkedEntryIds(child, found))
  return found
}

/**
 * Yazının dili. Büyük harfe çevirme buna bağlıdır: "i" Türkçede "İ", İngilizcede "I" olur.
 * Arayüz İngilizcedir ama yazılan metin Türkçe de olabilir.
 */
export const languageOf = (text: string): 'tr' | 'en' => (/[ıİşŞğĞ]/.test(text) ? 'tr' : 'en')

/** Arama için: büyük/küçük harf ve Türkçe işaret farkını yok sayar ("omer", "Ömer"i bulur). */
export function fold(text: string): string {
  return text.toLocaleLowerCase('tr').normalize('NFD').replace(/\p{M}/gu, '').replace(/ı/g, 'i').replace(/[’‘]/g, "'")
}

const foldedChars = new Map<string, string>()

export interface Match {
  from: number
  to: number
}

/** Sorgunun metinde geçtiği yerler. Harf farkı fold() ile yok sayılır, konumlar özgün metne göredir. */
export function findMatches(text: string, query: string, limit = Infinity): Match[] {
  const wanted = fold(query.trim())
  if (!wanted) return []
  let folded = ''
  // Sadeleşen her harfin özgün metindeki yeri: "ö" iki işaretten oluşabilir, sadeleşince tek harf kalır.
  const origin: number[] = []
  let at = 0
  for (const char of text) {
    let plain = foldedChars.get(char)
    if (plain === undefined) foldedChars.set(char, (plain = fold(char)))
    for (let i = 0; i < plain.length; i++) origin.push(at)
    folded += plain
    at += char.length
  }
  origin.push(text.length)
  const matches: Match[] = []
  for (let i = folded.indexOf(wanted); i !== -1 && matches.length < limit; i = folded.indexOf(wanted, i + wanted.length)) {
    matches.push({ from: origin[i]!, to: origin[i + wanted.length]! })
  }
  return matches
}

/** Sorgu, adın başıyla veya içindeki bir sözcüğün başıyla eşleşmeli. Baştan eşleşenler önce gelir. */
export function matchTitles<T extends { title: string }>(items: T[], query: string, limit = 8): T[] {
  const wanted = fold(query.trim())
  const starts: T[] = []
  const inside: T[] = []
  for (const item of items) {
    const title = fold(item.title)
    if (title.startsWith(wanted)) starts.push(item)
    else if (title.split(/[^\p{L}\p{N}]+/u).some((word) => word.startsWith(wanted))) inside.push(item)
  }
  return [...starts, ...inside].slice(0, limit)
}

/** "Ankara'da" ve "gide-gele" tek kelimedir; tire ve noktalama sayılmaz. */
export function countWords(text: string): number {
  return text.match(/[\p{L}\p{M}\p{N}]+(?:['’-][\p{L}\p{M}\p{N}]+)*/gu)?.length ?? 0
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
