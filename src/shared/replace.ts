import { languageOf, type Match } from './text'
import type { DocNode, ReplaceRules } from './types'

type Lookup = Pick<ReplaceRules, 'find' | 'matchCase'>

/** Harf ve üstündeki ayrı işaretler tek birimdir; "ö" iki türlü yazılmış olabilir. */
interface Letters {
  raw: string[]
  at: number[]
}

const plainChars = new Map<string, string>()
const lowered = new Map<string, { tr: string; en: string }>()

function plain(char: string): string {
  let value = plainChars.get(char)
  if (value === undefined) {
    value = char.normalize('NFC').replace(/[’‘]/, "'").replace('\u00a0', ' ')
    plainChars.set(char, value)
  }
  return value
}

function lettersOf(text: string): Letters {
  const raw: string[] = []
  const at: number[] = []
  for (const { 0: char, index } of text.matchAll(/\P{M}\p{M}*|\p{M}+/gu)) {
    raw.push(plain(char))
    at.push(index)
  }
  at.push(text.length)
  return { raw, at }
}

function lower(char: string) {
  let value = lowered.get(char)
  if (!value) lowered.set(char, (value = { tr: char.toLocaleLowerCase('tr'), en: char.toLocaleLowerCase('en') }))
  return value
}

/** "I" hem "ı" hem "i" ile eşleşir, ama "ı" ile "i" ayrı harflerdir. */
function same(a: string, b: string, matchCase: boolean): boolean {
  if (a === b) return true
  if (matchCase) return false
  const x = lower(a)
  const y = lower(b)
  return x.tr === y.tr || x.en === y.en
}

const startsAt = (text: string[], from: number, wanted: string[], matchCase: boolean): boolean =>
  from >= 0 && from + wanted.length <= text.length && wanted.every((char, i) => same(text[from + i]!, char, matchCase))

const isWord = (char: string | undefined): boolean => char !== undefined && /[\p{L}\p{N}]/u.test(char)

function positions(text: string[], { find, matchCase }: Lookup): number[] {
  const wanted = lettersOf(find).raw
  const found: number[] = []
  for (let i = 0; i + wanted.length <= text.length; ) {
    if (startsAt(text, i, wanted, matchCase)) {
      found.push(i)
      i += wanted.length
    } else i++
  }
  return found
}

/**
 * Değiştirilecek yerler. Aramadan (`findMatches`) farklı olarak "on" ile "ön" ayrı sözcüklerdir.
 * Bütün sözcük aranırken yeni metnin zaten yazılı olduğu yerler atlanır: "Itır" → "Itır Demir" ikinci kez uygulanmaz.
 */
export function findExact(text: string, rules: ReplaceRules): Match[] {
  if (!rules.find.trim()) return []
  const { raw, at } = lettersOf(text)
  const wanted = lettersOf(rules.find).raw
  const size = wanted.length
  const target = lettersOf(rules.replacement).raw
  const inside = rules.wholeWord ? positions(target, rules) : []
  return positions(raw, rules)
    .filter((i) => {
      if (!rules.wholeWord) return true
      if (isWord(wanted[0]) && isWord(raw[i - 1])) return false
      if (isWord(wanted[size - 1]) && isWord(raw[i + size])) return false
      return !inside.some((offset) => startsAt(raw, i - offset, target, true) && target.length > size)
    })
    .map((i) => ({ from: at[i]!, to: at[i + size]! }))
}

export const languageFor = (text: string, { find, replacement }: ReplaceRules): 'tr' | 'en' => languageOf(text + find + replacement)

const isUpper = (text: string) => text !== text.toLocaleLowerCase('tr') && text === text.toLocaleUpperCase('tr')
const lettersIn = (text: string) => text.match(/\p{L}/gu) ?? []

/** Büyük/küçük harf aranmadıysa yeni metin, yerine geçtiği sözcüğün harf düzenine uyar. */
export function replacementFor(matched: string, { find, replacement, matchCase }: ReplaceRules, language: 'tr' | 'en'): string {
  const [first] = lettersIn(matched)
  const [asked] = lettersIn(find)
  if (matchCase || !first || !asked) return replacement
  if (lettersIn(matched).length > 1 && isUpper(matched) && !isUpper(find)) return replacement.toLocaleUpperCase(language)
  if (isUpper(first) === isUpper(asked)) return replacement
  return replacement.replace(/^\P{L}*\p{L}/u, (start) =>
    isUpper(first) ? start.toLocaleUpperCase(language) : start.toLocaleLowerCase(language)
  )
}

/** Her eşleşme için sırayla çağrılır; false dönerse o yer olduğu gibi kalır. */
export type Take = () => boolean

export function replaceInText(text: string, rules: ReplaceRules, take: Take): string {
  let result = ''
  let last = 0
  for (const { from, to } of findExact(text, rules)) {
    if (!take()) continue
    result += text.slice(last, from) + replacementFor(text.slice(from, to), rules, languageFor(text, rules))
    last = to
  }
  return result + text.slice(last)
}

const isInline = (node: DocNode) => node.type === 'text' || node.type === 'hardBreak'
const inlineText = (nodes: DocNode[]) => nodes.map((node) => (node.type === 'hardBreak' ? '\n' : (node.text ?? ''))).join('')

/** Metin blokları, `replaceInDoc` ile aynı sırada */
export function textBlocks(node: DocNode): string[] {
  const children = node.content ?? []
  return children.some(isInline) ? [inlineText(children)] : children.flatMap(textBlocks)
}

/** Yeni metin, yerine geçtiği yazının ilk harfinin biçimini ve bağını alır. Başka hiçbir düğüme dokunulmaz. */
export function replaceInDoc(node: DocNode, rules: ReplaceRules, take: Take): DocNode {
  const children = node.content
  if (!children) return node
  if (!children.some(isInline)) return { ...node, content: children.map((child) => replaceInDoc(child, rules, take)) }

  const text = inlineText(children)
  const chosen = findExact(text, rules).filter(() => take())
  if (chosen.length === 0) return node
  const language = languageFor(text, rules)
  const result: DocNode[] = []
  const push = (source: DocNode, value: string) => {
    if (!value) return
    const last = result[result.length - 1]
    if (last?.type === 'text' && JSON.stringify(last.marks ?? []) === JSON.stringify(source.marks ?? [])) {
      result[result.length - 1] = { ...last, text: last.text! + value }
    } else result.push({ ...source, text: value })
  }
  let start = 0
  for (const child of children) {
    if (child.type !== 'text') {
      result.push(child)
      start += 1
      continue
    }
    const value = child.text ?? ''
    const end = start + value.length
    let at = start
    for (const { from, to } of chosen) {
      if (to <= start || from >= end) continue
      push(child, text.slice(at, Math.max(at, from)))
      if (from >= start) push(child, replacementFor(text.slice(from, to), rules, language))
      at = Math.min(to, end)
    }
    push(child, text.slice(at, end))
    start = end
  }
  const { content: _, ...rest } = node
  return result.length ? { ...rest, content: result } : rest as DocNode
}

/** Ad değişince metinde aranacak sözcükler. Karakterde yalnızca değişen kısım: "Itır Demir" → "Aysel Demir" için "Itır" → "Aysel". */
export function renamedPart(from: string, to: string, partial: boolean): { find: string; replacement: string } {
  const a = from.trim().split(/\s+/)
  const b = to.trim().split(/\s+/)
  const whole = { find: a.join(' '), replacement: b.join(' ') }
  if (!partial) return whole
  while (a.length > 1 && b.length > 1 && a[0] === b[0]) { a.shift(); b.shift() }
  while (a.length > 1 && b.length > 1 && a.at(-1) === b.at(-1)) { a.pop(); b.pop() }
  // Yalnızca sözcük eklendi veya çıktıysa adın tamamı aranır.
  return b.includes(a.join(' ')) || a.includes(b.join(' ')) ? whole : { find: a.join(' '), replacement: b.join(' ') }
}
