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

/** "Ankara'da" ve "gide-gele" tek kelimedir; tire ve noktalama sayılmaz. */
export function countWords(text: string): number {
  return text.match(/[\p{L}\p{M}\p{N}]+(?:['’-][\p{L}\p{M}\p{N}]+)*/gu)?.length ?? 0
}
