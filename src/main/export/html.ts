import { languageOf, plainText } from '../../shared/text'
import type { DocNode } from '../../shared/types'
import { dropCapParts } from './inline'
import type { ExportDoc } from './source'

const escape = (text: string) =>
  text.replace(/[&<>"]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[char]!)

const TAGS: Record<string, string> = { bold: 'strong', italic: 'em', underline: 'u', strike: 's' }

const inline = (nodes: DocNode[] = []): string =>
  nodes
    .map((node) => {
      if (node.type === 'hardBreak') return '<br>'
      const tags = (node.marks ?? []).flatMap((mark) => TAGS[mark.type] ?? [])
      return tags.map((tag) => `<${tag}>`).join('') + escape(node.text ?? '') + tags.reverse().map((tag) => `</${tag}>`).join('')
    })
    .join('')

function block(node: DocNode): string {
  const children = () => (node.content ?? []).map(block).join('')
  switch (node.type) {
    case 'paragraph': {
      const parts = dropCapParts(node)
      if (!parts) return `<p>${inline(node.content) || '<br>'}</p>`
      const mark = parts.mark.length ? `<span class="drop-cap-mark">${inline(parts.mark)}</span>` : ''
      return `<p data-drop-cap>${mark}<span class="drop-cap">${inline(parts.letter)}</span>${inline(parts.rest)}</p>`
    }
    case 'heading': {
      // h1 bölüm adıdır; metin içindeki başlıklar 2 ve 3. düzeydedir.
      const level = (node['attrs'] as { level?: number } | undefined)?.level === 3 ? 3 : 2
      return `<h${level}>${inline(node.content)}</h${level}>`
    }
    case 'blockquote': return `<blockquote>${children()}</blockquote>`
    case 'bulletList': return `<ul>${children()}</ul>`
    case 'orderedList': return `<ol start="${Number((node['attrs'] as { start?: number } | undefined)?.start) || 1}">${children()}</ol>`
    case 'listItem': return `<li>${children()}</li>`
    case 'horizontalRule': return '<hr>'
    case 'doc': return children()
    default: throw new Error(`Content that cannot be exported: ${node.type}`)
  }
}

/** print.html gövdesi. `pictures[i]`, i. bölümün görselinin data: adresidir. */
export function toHtml(doc: ExportDoc, pictures: (string | null)[]): string {
  const sections = doc.sections.map(({ numeral, title, tagline, picture, content }, index) => {
    const src = pictures[index]
    return `<section>${[
      src && `<img src="${src}" alt="" style="aspect-ratio: ${picture!.shape.ratio}"${picture!.shape.ratio < 1 ? ' class="tall"' : ''}>`,
      numeral && `<p class="numeral">${numeral.toLowerCase()}</p>`,
      title && `<h1>${escape(title)}</h1>`,
      tagline && `<p class="tagline">${escape(tagline)}</p>`,
      `<div class="text" lang="${languageOf(plainText(content))}">${block(content)}</div>`
    ].filter(Boolean).join('')}</section>`
  })
  return (doc.cover ? `<header>${escape(doc.title)}</header>` : '') + sections.join('')
}
