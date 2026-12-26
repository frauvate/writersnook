import { DROP_CAP, firstLetter, plainText } from '../../shared/text'
import type { DocNode } from '../../shared/types'

/** Satır içi düğümleri verilen konumdan ikiye ayırır; kalın ve italik iki yanda da korunur. */
function splitAt(nodes: DocNode[], at: number): [DocNode[], DocNode[]] {
  const left: DocNode[] = []
  const right: DocNode[] = []
  let rest = at
  for (const node of nodes) {
    const size = node.text?.length ?? 1
    if (rest >= size) left.push(node)
    else if (rest <= 0) right.push(node)
    else {
      left.push({ ...node, text: node.text!.slice(0, rest) })
      right.push({ ...node, text: node.text!.slice(rest) })
    }
    rest -= size
  }
  return [left, right]
}

/** Büyük baş harfli paragrafın parçaları: baştaki işaret, harf ve kalanı. Harf yoksa null. */
export function dropCapParts(paragraph: DocNode): { mark: DocNode[]; letter: DocNode[]; rest: DocNode[] } | null {
  const attrs = paragraph['attrs'] as Record<string, unknown> | undefined
  const letter = attrs?.[DROP_CAP] ? firstLetter(plainText(paragraph)) : null
  if (!letter) return null
  const [start, rest] = splitAt(paragraph.content ?? [], letter.end)
  const [mark, initial] = splitAt(start, letter.mark)
  return { mark, letter: initial, rest }
}
