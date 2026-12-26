import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { Autosave, type SaveState } from '../../src/renderer/src/editor/autosave'
import { roman } from '../../src/renderer/src/format'

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

function make(save: (value: string) => Promise<void>) {
  const states: SaveState['kind'][] = []
  return { states, autosave: new Autosave<string>(save, (s) => states.push(s.kind), 800, 4000) }
}

test('durmadan yazmak kaydı ertelemez', async () => {
  const saved: string[] = []
  const { autosave } = make(async (v) => void saved.push(v))
  for (let i = 0; i < 20; i++) {
    autosave.change(String(i))
    await vi.advanceTimersByTimeAsync(100)
  }
  expect(saved).toEqual(['7', '15'])
  await autosave.flush()
  expect(saved.at(-1)).toBe('19')
})

test('kayıt sürerken yazılan da flush bitmeden kaydedilir, sıra korunur', async () => {
  const saved: string[] = []
  const { autosave, states } = make(async (v) => {
    await new Promise((r) => setTimeout(r, 50))
    saved.push(v)
  })
  autosave.change('a')
  const flushed = autosave.flush()
  autosave.change('b')
  await vi.advanceTimersByTimeAsync(200)
  await flushed
  expect(saved).toEqual(['a', 'b'])
  expect(states.at(-1)).toBe('saved')
})

test('hata olunca yazı elde kalır ve yeniden denenir', async () => {
  const saved: string[] = []
  let broken = true
  const { autosave, states } = make(async (v) => {
    if (broken) throw new Error('disk dolu')
    saved.push(v)
  })
  autosave.change('değerli')
  await expect(autosave.flush()).rejects.toThrow('disk dolu')
  expect(states.at(-1)).toBe('error')
  broken = false
  await vi.advanceTimersByTimeAsync(4000)
  expect(saved).toEqual(['değerli'])
  expect(states.at(-1)).toBe('saved')
})

test('Roma rakamları', () => {
  expect([1, 4, 9, 14, 40, 99].map(roman)).toEqual(['I', 'IV', 'IX', 'XIV', 'XL', 'XCIX'])
})
