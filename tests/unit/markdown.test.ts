import { expect, test } from 'vitest'
import { toMarkdown } from '../../src/main/export/markdown'
import type { DocNode } from '../../src/shared/types'

const text = (value: string, ...marks: string[]): DocNode => ({ type: 'text', text: value, ...(marks.length && { marks: marks.map((type) => ({ type })) }) })
const p = (...content: DocNode[]): DocNode => ({ type: 'paragraph', content })
const item = (...content: DocNode[]): DocNode => ({ type: 'listItem', content })
const list = (type: 'bulletList' | 'orderedList', ...content: DocNode[]): DocNode => ({ type, content })
const section = (...content: DocNode[]) => ({ numeral: null, title: '', tagline: '', picture: null, content: { type: 'doc', content } })
const body = (...content: DocNode[]) => toMarkdown({ title: '', cover: false, sections: [section(...content)] }, [null]).trimEnd()

test('hikaye: başlıklar, bölüm adları ve görsel', () => {
  const doc = {
    title: 'Kemik *Bahçesi*',
    cover: true,
    sections: [
      { ...section(p(text('Bir.')), { type: 'heading', attrs: { level: 2 }, content: [text('Ara')] }), numeral: 'I', title: 'Eşik' },
      { ...section(p(text('İki.'))), numeral: 'II' }
    ]
  }
  expect(toMarkdown(doc, ['Kemik Bahçesi-images/1.jpg', null])).toBe(
    '# Kemik \\*Bahçesi\\*\n\n## I. Eşik\n\n![](<Kemik Bahçesi-images/1.jpg>)\n\nBir.\n\n### Ara\n\n## II\n\nİki.\n'
  )
})

test('biçimler işaretlerin tanınacağı yerde işaretle, öbürlerinde etiketle yazılır', () => {
  expect(body(p(text('Çok '), text('kalın ', 'bold'), text('söz')))).toBe('Çok **kalın** söz')
  expect(body(p(text('a', 'bold', 'italic'), text(' ve '), text('b', 'strike')))).toBe('***a*** ve ~~b~~')
  expect(body(p(text('dış ', 'bold'), text('iç', 'bold', 'italic'), text(' dış', 'bold')))).toBe('<strong>dış <em>iç</em> dış</strong>')
  expect(body(p(text('a', 'bold'), text('b', 'bold', 'italic'), text('c', 'italic')))).toBe('<strong>a<em>b</em></strong><em>c</em>')
  expect(body(p(text('“Gel”', 'italic'), text('dedi')))).toBe('<em>“Gel”</em>dedi')
  expect(body(p(text('altı', 'underline')))).toBe('<u>altı</u>')
  expect(body(p(text('&lt; & <', 'underline')))).toBe('<u>\\&lt; & \\<</u>')
  expect(body(p(text(' ', 'bold')))).toBe('')
})

test('yazıdaki işaretler biçim sanılmaz', () => {
  expect(body(p(text('*yıldız* _alt_ <b> [x] `k` a\\b')))).toBe('\\*yıldız\\* \\_alt\\_ \\<b\\> \\[x\\] \\`k\\` a\\\\b')
  for (const [plain, safe] of [['# diyez', '\\# diyez'], ['- Gel', '\\- Gel'], ['1984. yıl', '1984\\. yıl'], ['— Gel', '— Gel'], ['---', '\\---'], ['#etiket', '#etiket']]) {
    expect(body(p(text(plain!)))).toBe(safe)
  }
  expect(body(p(text('üst'), { type: 'hardBreak' }, text('- alt'), { type: 'hardBreak' }))).toBe('üst\\\n\\- alt')
})

test('alıntı, çizgi ve listeler', () => {
  expect(body({ type: 'blockquote', content: [p(text('bir')), p(text('iki'))] }, { type: 'horizontalRule' })).toBe('> bir\n>\n> iki\n\n---')
  expect(body(list('bulletList', item(p(text('a')), list('orderedList', item(p(text('b'))), item(p(text('c'))))), item(p(text('d'))))))
    .toBe('- a\n  1. b\n  2. c\n- d')
  expect(body(list('orderedList', item(p(text('a')), p(text('b')))))).toBe('1. a\n\n   b')
  expect(body(list('bulletList', item(p(text('a')))), list('bulletList', item(p(text('b')))))).toBe('- a\n\n* b')
  expect(() => body({ type: 'bilinmeyen' })).toThrow('bilinmeyen')
  expect(() => body(p({ type: 'bilinmeyen' }))).toThrow('bilinmeyen')
})
