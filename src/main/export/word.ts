import {
  AlignmentType, Document, DropCapType, Footer, FrameAnchorType, FrameWrap, HeadingLevel, ImageRun, LevelFormat,
  LineRuleType, Packer, PageBreak, PageNumber, Paragraph, TextRun, type IParagraphOptions, type IRunOptions
} from 'docx'
import { languageOf, plainText } from '../../shared/text'
import type { DocNode } from '../../shared/types'
import { dropCapParts } from './inline'
import type { ExportDoc } from './source'

export interface Jpeg {
  data: Buffer
  width: number
  height: number
}

/** Ölçüler: sayfa ve kenar twip (1/1440 inç), yazı yarım punto. */
const SHEETS = {
  A4: { width: 11906, height: 16838, margin: 1417, size: 24, line: 340 },
  A5: { width: 8391, height: 11906, margin: 1020, size: 21, line: 290 }
}
const FONT = 'Times New Roman'
const INDENT = 400

type Context = { quote?: boolean; list?: { reference: 'bullets' | 'numbers'; level: number; instance: number } }

export async function toWord(doc: ExportDoc, pageSize: 'A4' | 'A5', pictures: (Jpeg | null)[]): Promise<Buffer> {
  const sheet = SHEETS[pageSize]
  const textWidth = ((sheet.width - 2 * sheet.margin) / 1440) * 96
  let lists = 0

  const runs = (nodes: DocNode[] = [], extra: IRunOptions = {}): TextRun[] =>
    nodes.map((node) => {
      if (node.type === 'hardBreak') return new TextRun({ break: 1 })
      const has = (type: string) => node.marks?.some((mark) => mark.type === type) || undefined
      const italic = has('italic')
      return new TextRun({
        text: node.text ?? '',
        bold: has('bold'),
        italics: italic,
        strike: has('strike'),
        underline: has('underline') && {},
        ...extra
      })
    })

  function blocks(nodes: DocNode[] = [], context: Context = {}): Paragraph[] {
    return nodes.flatMap((node, index): Paragraph[] => {
      const attrs = (node['attrs'] ?? {}) as Record<string, unknown>
      switch (node.type) {
        case 'paragraph': {
          const { list, quote } = context
          const parts = !list && !quote ? dropCapParts(node) : null
          const follows = nodes[index - 1]?.type === 'paragraph'
          const layout: IParagraphOptions = {
            alignment: AlignmentType.JUSTIFIED,
            // Maddenin ikinci paragrafında işaret yinelenmez.
            ...(list && index === 0 && { numbering: list }),
            ...(list && index > 0 && { indent: { left: 720 * (list.level + 1) } }),
            ...(quote && { indent: { left: 567, right: 567 }, spacing: { before: 120, after: 120 } }),
            ...(!list && !quote && !parts && follows && { indent: { firstLine: INDENT } })
          }
          if (!parts) return [new Paragraph({ ...layout, children: runs(node.content, quote ? { italics: true } : {}) })]
          // Word'de büyük baş harf, sonraki paragrafın kenarına oturan ayrı bir çerçevedir.
          const cap = new Paragraph({
            keepNext: true,
            spacing: { line: sheet.line * 2, lineRule: LineRuleType.EXACT },
            frame: {
              type: 'alignment',
              dropCap: DropCapType.DROP,
              lines: 2,
              wrap: FrameWrap.AROUND,
              anchor: { horizontal: FrameAnchorType.TEXT, vertical: FrameAnchorType.TEXT },
              space: { horizontal: 60, vertical: 0 }
            } as IParagraphOptions['frame'],
            children: [
              // Çizgi veya tırnak ilk satırın hizasında kalır.
              ...runs(parts.mark, { position: `${sheet.line / 20}pt` }),
              ...runs(parts.letter, { size: Math.round(sheet.size * 3) })
            ]
          })
          return [cap, new Paragraph({ ...layout, children: runs(parts.rest) })]
        }
        case 'heading':
          return [new Paragraph({
            heading: attrs['level'] === 3 ? HeadingLevel.HEADING_3 : HeadingLevel.HEADING_2,
            children: runs(node.content)
          })]
        case 'blockquote': return blocks(node.content, { ...context, quote: true })
        case 'bulletList':
        case 'orderedList': {
          const list = {
            reference: node.type === 'bulletList' ? ('bullets' as const) : ('numbers' as const),
            level: context.list ? context.list.level + 1 : 0,
            instance: ++lists
          }
          return (node.content ?? []).flatMap((item) => blocks(item.content, { ...context, list }))
        }
        case 'horizontalRule':
          return [new Paragraph({ text: '*   *   *', alignment: AlignmentType.CENTER, spacing: { before: 360, after: 360 } })]
        default: throw new Error(`Content that cannot be exported: ${node.type}`)
      }
    })
  }

  const centered = AlignmentType.CENTER
  const children = doc.sections.flatMap(({ numeral, title, tagline, content }, index) => {
    const image = pictures[index]
    const head: IParagraphOptions[] = []
    if (image) {
      const width = image.width < image.height ? textWidth * 0.42 : textWidth
      head.push({
        alignment: centered,
        spacing: { after: 360 },
        children: [new ImageRun({
          type: 'jpg', data: image.data, transformation: { width, height: (width * image.height) / image.width }
        })]
      })
    }
    if (numeral) head.push({ alignment: centered, keepNext: true, spacing: { after: 120 }, children: [new TextRun({ text: numeral, size: sheet.size + 8 })] })
    if (title) head.push({ heading: HeadingLevel.HEADING_1, alignment: centered, text: title })
    if (tagline) head.push({ alignment: centered, spacing: { after: 360 }, children: [new TextRun({ text: tagline, italics: true })] })
    return [
      ...head.map((options, i) => new Paragraph({ ...options, pageBreakBefore: i === 0 && index > 0 })),
      ...blocks(content.content)
    ]
  })
  const cover = doc.cover
    ? [
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: Math.round(sheet.height * 0.28), line: 240 },
          children: [new TextRun({ text: doc.title, size: 64 })]
        }),
        new Paragraph({ children: [new PageBreak()] })
      ]
    : []

  const heading = (size: number, before: number, after: number) => ({
    run: { font: FONT, size, bold: false, color: '000000' },
    paragraph: { spacing: { before, after, line: 264 }, keepNext: true }
  })
  const levels = (format: 'bullet' | 'number') =>
    Array.from({ length: 9 }, (_, level) => ({
      level,
      format: format === 'bullet' ? LevelFormat.BULLET : LevelFormat.DECIMAL,
      text: format === 'bullet' ? '•' : `%${level + 1}.`,
      alignment: AlignmentType.LEFT,
      style: { paragraph: { indent: { left: 720 * (level + 1), hanging: 360 } } }
    }))

  return Packer.toBuffer(
    new Document({
      title: doc.title,
      creator: 'WritersNook',
      styles: {
        default: {
          document: {
            run: { font: FONT, size: sheet.size, language: { value: doc.sections.some((section) => languageOf(plainText(section.content)) === 'tr') ? 'tr-TR' : 'en-US' } },
            paragraph: { spacing: { line: sheet.line, before: 0, after: 0 } }
          },
          heading1: heading(40, 0, 600),
          heading2: heading(sheet.size + 6, 480, 200),
          heading3: heading(sheet.size + 2, 360, 160)
        }
      },
      numbering: { config: [{ reference: 'bullets', levels: levels('bullet') }, { reference: 'numbers', levels: levels('number') }] },
      sections: [{
        properties: {
          titlePage: doc.cover,
          page: {
            size: { width: sheet.width, height: sheet.height },
            margin: { top: sheet.margin, bottom: sheet.margin, left: sheet.margin, right: sheet.margin }
          }
        },
        footers: {
          default: new Footer({
            children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ children: [PageNumber.CURRENT], size: 18 })] })]
          }),
          ...(doc.cover && { first: new Footer({ children: [new Paragraph('')] }) })
        },
        children: [...cover, ...children]
      }]
    })
  )
}
