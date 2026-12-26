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

export function linkedEntryIds(node: DocNode, found = new Set<string>()): Set<string> {
  for (const mark of node.marks ?? []) {
    const id = mark.type === ENTRY_LINK ? mark.attrs?.['entryId'] : null
    if (typeof id === 'string') found.add(id)
  }
  node.content?.forEach((child) => linkedEntryIds(child, found))
  return found
}

/** Arama için: büyük/küçük harf ve Türkçe işaret farkını yok sayar ("omer", "Ömer"i bulur). */
export function fold(text: string): string {
  return text.toLocaleLowerCase('tr').normalize('NFD').replace(/\p{M}/gu, '').replace(/ı/g, 'i')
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
