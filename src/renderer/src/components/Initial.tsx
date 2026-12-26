import { useEffect, useState } from 'react'
import { languageOf } from '../../../shared/text'

const FONT = "100px 'Monsieur La Doulaise', 'Italianno', cursive"

/** Fontta bulunmayan Türkçe harfler aynı fontun harfi ve işaretiyle kurulur. `at`: işaretin harf enindeki yeri. */
const COMPOSED: Record<string, { letter: string; mark: string; at: number; below?: boolean }> = {
  İ: { letter: 'I', mark: '˙', at: 0.78 },
  Ğ: { letter: 'G', mark: '˘', at: 0.62 },
  Ş: { letter: 'S', mark: '¸', at: 0.42, below: true }
}

interface Shape {
  box: string
  mark?: { x: number; y: number }
}

function ink(context: CanvasRenderingContext2D, text: string) {
  const { actualBoundingBoxLeft, actualBoundingBoxRight, actualBoundingBoxAscent, actualBoundingBoxDescent } = context.measureText(text)
  return { left: -actualBoundingBoxLeft, right: actualBoundingBoxRight, top: -actualBoundingBoxAscent, bottom: actualBoundingBoxDescent }
}

/** Bu fontun kuyrukları harf kutusundan taşar; ortalamak ve kesmemek için çizilen yerin gerçek sınırları ölçülür. */
function measure(letter: string, composed: (typeof COMPOSED)[string] | undefined): Shape {
  const context = document.createElement('canvas').getContext('2d')!
  context.font = FONT
  let { left, right, top, bottom } = ink(context, letter)
  let mark: Shape['mark']
  if (composed) {
    const sign = ink(context, composed.mark)
    mark = {
      x: left + (right - left) * composed.at - (sign.left + sign.right) / 2,
      y: composed.below ? bottom - 4 - sign.top : top - 5 - sign.bottom
    }
    top = Math.min(top, mark.y + sign.top)
    bottom = Math.max(bottom, mark.y + sign.bottom)
  }
  return { box: [left - 2, top - 2, right - left + 4, bottom - top + 4].join(' '), mark }
}

/** Görselsiz kitap kapağındaki tek harf */
export function Initial({ title, className }: { title: string; className: string }) {
  const first = [...title][0]?.toLocaleUpperCase(languageOf(title)) ?? ''
  const composed = COMPOSED[first]
  const letter = composed?.letter ?? first
  const [shape, setShape] = useState<Shape | null>(null)

  useEffect(() => {
    let stale = false
    const show = () => !stale && setShape(measure(letter, composed))
    // Font yüklenemezse yedek fontla ölçülür.
    document.fonts.load(FONT, letter).then(show, show)
    return () => void (stale = true)
  }, [letter, composed])

  return (
    <svg className={className} viewBox={shape?.box} aria-hidden="true">
      {shape && <text>{letter}</text>}
      {shape?.mark && <text {...shape.mark}>{composed!.mark}</text>}
    </svg>
  )
}
