import type { DocNode } from '../../shared/types'
import type { ExportDoc } from './source'

type Style = 'bold' | 'italic' | 'strike' | 'underline'
const STYLES: Style[] = ['bold', 'italic', 'strike', 'underline']
const TAGS: Record<Style, string> = { bold: 'strong', italic: 'em', strike: 'del', underline: 'u' }
const SIGNS: Record<string, string> = { bold: '**', italic: '*', strike: '~~' }

interface Char {
  text: string
  styles: Style[]
}

const escape = (text: string) => text.replace(/[\\`*_[\]<>~|$]/g, '\\$&').replace(/&(?=#?\w+;)/g, '\\&')

/** Satır başında liste, başlık veya çizgi sayılacak işaretler */
const escapeStart = (line: string) =>
  line.replace(/^(#{1,6}(?=\s|$)|[-+=])/, '\\$1').replace(/^(\d{1,9})([.)])(?=\s|$)/, '$1\\$2')

const isSpace = (char: string | undefined) => char === undefined || /\s/.test(char)
const isSign = (char: string | undefined) => char !== undefined && /[\p{P}\p{S}]/u.test(char)

/** Biçimin başındaki ve sonundaki boşluk dışarı alınır: "**kalın **" Markdown'da kalın sayılmaz. */
function trimStyles(chars: Char[]): void {
  for (const style of STYLES) {
    const has = (i: number) => chars[i]?.styles.includes(style)
    const drop = (i: number) => (chars[i]!.styles = chars[i]!.styles.filter((other) => other !== style))
    for (let i = 0; i < chars.length; i++) if (has(i) && isSpace(chars[i]!.text) && !has(i - 1)) drop(i)
    for (let i = chars.length - 1; i >= 0; i--) if (has(i) && isSpace(chars[i]!.text) && !has(i + 1)) drop(i)
  }
}

/**
 * Tek biçimli parçada * işaretleri, iç içe geçen veya işaretlerin tanınmayacağı yerlerde HTML etiketi kullanılır.
 * Markdown'da ikisi de geçerlidir.
 */
function inline(nodes: DocNode[] = []): string {
  const chars = nodes.flatMap((node): Char[] => {
    if (node.type === 'hardBreak') return [{ text: '\n', styles: [] }]
    if (node.type !== 'text') throw new Error(`Content that cannot be exported: ${node.type}`)
    const styles = STYLES.filter((style) => node.marks?.some((mark) => mark.type === style))
    return [...(node.text ?? '')].map((text) => ({ text: text === '\n' ? ' ' : text, styles }))
  })
  while (chars.length && isSpace(chars[0]!.text)) chars.shift()
  while (chars.length && isSpace(chars[chars.length - 1]!.text)) chars.pop()
  trimStyles(chars)

  let result = ''
  for (let i = 0; i < chars.length; ) {
    let end = i + 1
    const marked = chars[i]!.styles.length > 0
    while (end < chars.length && chars[end]!.styles.length > 0 === marked) end++
    const part = chars.slice(i, end)
    const plain = escape(part.map(({ text }) => text).join(''))
    if (!marked) result += plain
    else {
      const { styles } = part[0]!
      const uniform = part.every((char) => char.styles.join() === styles.join())
      const [first, last] = [part[0]!.text, part[part.length - 1]!.text]
      const opens = !isSign(first) || isSpace(chars[i - 1]?.text) || isSign(chars[i - 1]?.text)
      const closes = !isSign(last) || isSpace(chars[end]?.text) || isSign(chars[end]?.text)
      if (uniform && opens && closes && !styles.includes('underline')) {
        const signs = styles.map((style) => SIGNS[style])
        result += signs.join('') + plain + signs.reverse().join('')
      } else result += tagged(part)
    }
    i = end
  }
  return result
    .split('\n')
    .map((line) => escapeStart(line.trim()))
    .join('\\\n')
}

function tagged(chars: Char[]): string {
  const open: Style[] = []
  let result = ''
  const close = (count: number) => {
    while (open.length > count) result += `</${TAGS[open.pop()!]}>`
  }
  for (let i = 0; i < chars.length; ) {
    const { styles } = chars[i]!
    let text = ''
    // "&amp;" gibi diziler tanınsın diye aynı biçimdeki harfler birlikte kaçırılır.
    for (; i < chars.length && chars[i]!.styles.join() === styles.join(); i++) text += chars[i]!.text
    const keep = open.findIndex((style) => !styles.includes(style))
    if (keep >= 0) close(keep)
    for (const style of styles) {
      if (open.includes(style)) continue
      open.push(style)
      result += `<${TAGS[style]}>`
    }
    result += escape(text)
  }
  close(0)
  return result
}

const indent = (text: string, first: string, rest: string) =>
  text.split('\n').map((line, i) => (i === 0 ? first + line : line && rest + line)).join('\n')

const LISTS = ['bulletList', 'orderedList']

/** `shift`: metin içindeki başlıklar bölüm adının altında kalsın diye kaç düzey ineceği */
function blocks(nodes: DocNode[] = [], shift: number): string[] {
  // Art arda gelen aynı tür iki liste, işareti değişmezse tek liste sayılır.
  let other = false
  return nodes.flatMap((node, index) => {
    const previous = nodes[index - 1]?.type
    other = previous === node.type && !other
    const attrs = (node['attrs'] ?? {}) as { level?: number; start?: number }
    switch (node.type) {
      case 'paragraph': return inline(node.content) || []
      case 'heading': {
        const text = inline(node.content).replace(/\\\n/g, ' ')
        return text ? `${'#'.repeat((attrs.level === 3 ? 3 : 2) + shift)} ${text}` : []
      }
      case 'blockquote': {
        const text = blocks(node.content, shift).join('\n\n')
        return text ? text.split('\n').map((line) => `> ${line}`.trimEnd()).join('\n') : []
      }
      case 'horizontalRule': return '---'
      case 'bulletList':
      case 'orderedList': {
        const items = (node.content ?? []).map((item) => ({ parts: blocks(item.content, shift), nodes: item.content ?? [] }))
        const loose = items.some((item) => item.nodes.slice(1).some((child) =>
          !LISTS.includes(child.type) || (child.type === 'orderedList' && (child['attrs'] as { start?: number } | undefined)?.start !== undefined && (child['attrs'] as { start?: number }).start !== 1)
        ))
        const start = Number(attrs.start) || 1
        return items
          .map(({ parts }, i) => {
            const sign = node.type === 'bulletList' ? (other ? '* ' : '- ') : `${start + i}${other ? ')' : '.'} `
            return indent(parts.join(loose ? '\n\n' : '\n'), sign, ' '.repeat(sign.length)).trimEnd()
          })
          .join(loose ? '\n\n' : '\n')
      }
      default: throw new Error(`Content that cannot be exported: ${node.type}`)
    }
  })
}

/** `pictures[i]`, i. bölümün görselinin dosyaya göre yeridir. */
export function toMarkdown(doc: ExportDoc, pictures: (string | null)[]): string {
  const shift = doc.cover ? 1 : 0
  const text = (value: string, ...marks: string[]) => inline([{ type: 'text', text: value, marks: marks.map((type) => ({ type })) }])
  const parts = doc.cover ? [`# ${text(doc.title)}`] : []
  doc.sections.forEach(({ numeral, title, tagline, content }, index) => {
    const name = [numeral, text(title)].filter(Boolean).join('. ')
    if (name) parts.push(`${'#'.repeat(1 + shift)} ${name}`)
    if (tagline) parts.push(text(tagline, 'italic'))
    const picture = pictures[index]
    if (picture) parts.push(`![](<${picture}>)`)
    parts.push(...blocks(content.content, shift))
  })
  return `${parts.join('\n\n')}\n`
}
