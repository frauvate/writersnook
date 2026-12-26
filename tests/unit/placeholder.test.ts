import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test } from 'vitest'
import { Placeholder } from '../../src/renderer/src/components/Placeholder'
import { kinds } from '../../src/renderer/src/entries'
import type { EntryKind } from '../../src/shared/types'

const draw = (kind: EntryKind, id: string, category = '') =>
  renderToStaticMarkup(createElement(Placeholder, { entry: { id, kind, category } }))

test('hazır her mekan ve wiki kategorisinin kendi çizimi vardır', () => {
  for (const kind of ['location', 'wiki'] as const) {
    const { categories } = kinds[kind]
    expect(new Set(categories.map((category) => draw(kind, 'a', category))).size).toBe(categories.length)
  }
  expect(draw('wiki', 'a', 'Curses')).toBe(draw('wiki', 'b'))
})

test('kayıt her yerde aynı çizimle görünür, karakterler çeşitlenir', () => {
  expect(draw('character', 'a')).toBe(draw('character', 'a'))
  expect(new Set([...'abcdefgh'].map((id) => draw('character', id))).size).toBe(4)
})
