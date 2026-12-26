import { useId, type ReactNode } from 'react'
import type { EntrySummary } from '../../../shared/types'

/**
 * Görseli olmayan sayfanın çizimi. Mekan ve wikide kategori, karakterde ve öteki durumlarda kimlik belirler:
 * aynı sayfa her yerde aynı çizimle görünür. Renkler app.css içindeki `.art-` sınıflarından gelir.
 */
export function Placeholder({ entry }: { entry: Pick<EntrySummary, 'id' | 'kind' | 'category'> }) {
  const id = useId()
  const glow = `${id}glow`
  const sky = `${id}sky`
  const { width, height, light, art } = pick(entry)
  return (
    <svg className="placeholder" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <radialGradient id={glow}>
          <stop className="art-glow" offset="0" stopOpacity="0.95" />
          <stop className="art-glow" offset="0.45" stopOpacity="0.4" />
          <stop className="art-glow" offset="1" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={sky} x1="0" y1="0" x2="0" y2="1">
          <stop className="art-glow" offset="0.15" stopOpacity="0" />
          <stop className="art-glow" offset="0.85" stopOpacity="0.55" />
        </linearGradient>
      </defs>
      <rect className="art-dark" width={width} height={height} />
      {entry.kind === 'location' && <rect width={width} height={height} fill={`url(#${sky})`} />}
      <circle cx={light.x} cy={light.y} r={light.r} fill={`url(#${glow})`} />
      {art}
    </svg>
  )
}

interface Drawing {
  width: number
  height: number
  light: { x: number; y: number; r: number }
  art: ReactNode
}

function hash(text: string): number {
  let value = 7
  for (const char of text) value = (value * 31 + char.charCodeAt(0)) >>> 0
  return value
}

const PLACES: Record<string, string> = { Region: 'mountains', City: 'town', Building: 'castle', Room: 'room', Nature: 'forest' }
const TOPICS: Record<string, string> = { 'Magic system': 'sigil', Language: 'quill', Culture: 'lantern', History: 'hourglass' }

function pick({ id, kind, category }: Pick<EntrySummary, 'id' | 'kind' | 'category'>): Drawing {
  if (kind === 'character') {
    return { width: 300, height: 400, light: { x: 150, y: 165, r: 190 }, art: <Figure art={figures[hash(id) % figures.length]!} /> }
  }
  if (kind === 'location') {
    const outdoors = ['castle', 'mountains', 'forest', 'town']
    const scene = PLACES[category] ?? outdoors[hash(id) % outdoors.length]!
    return { width: 320, height: 180, light: scene === 'room' ? { x: 160, y: 74, r: 120 } : { x: 236, y: 52, r: 84 }, art: scenes[scene] }
  }
  return { width: 320, height: 240, light: { x: 160, y: 120, r: 150 }, art: <Emblem>{emblems[TOPICS[category] ?? 'book']}</Emblem> }
}

/* Karakter: sivri kemerli bir pencerenin önünde, arkasından ay vuran silüet */

const HEAD = 'M150 112 C172 112 185 130 184 156 C183 182 170 208 150 210 C130 208 117 182 116 156 C115 130 128 112 150 112 Z'
const SHOULDERS = 'M26 400 C30 326 66 300 116 284 C131 279 135 262 134 196 H166 C165 262 169 279 184 284 C234 300 270 326 274 400 Z'

const figures: { shape: string; lines: string; jewel?: [number, number] }[] = [
  {
    // Kısa saç, kalkık yakalı palto
    shape: `${HEAD} ${SHOULDERS} M113 162 C102 118 126 92 158 95 C186 96 198 122 188 162 C186 144 178 134 166 130 C148 138 128 134 121 138 C116 146 115 152 113 162 Z M96 296 L118 216 L150 286 L182 216 L204 296 L150 340 Z`,
    lines: 'M118 218 C124 250 136 272 150 288 C164 272 176 250 182 218 M150 290 V400 M150 290 L112 352 L126 360 L116 400 M150 290 L188 352 L174 360 L184 400',
    jewel: [150, 296]
  },
  {
    // Omuzlara inen uzun saç
    shape: `${HEAD} ${SHOULDERS} M150 88 C186 86 206 116 201 164 C199 208 216 238 212 292 C214 318 204 332 194 338 L106 338 C96 332 86 318 88 292 C84 238 101 208 99 164 C94 116 114 86 150 88 Z`,
    lines: 'M150 90 C130 100 116 120 114 152 M150 90 C170 100 184 120 186 152 M100 232 C98 262 92 280 96 312 M200 232 C202 262 208 280 204 312 M122 300 C136 322 164 322 178 300',
    jewel: [150, 324]
  },
  {
    // Kukuletalı pelerin
    shape: 'M150 70 C104 84 88 132 92 186 C88 236 70 262 48 288 C32 320 26 356 24 400 H276 C274 356 268 320 252 288 C230 262 212 236 208 186 C212 132 196 84 150 70 Z',
    lines: 'M150 104 C122 116 112 154 118 194 C124 222 140 240 150 252 C160 240 176 222 182 194 C188 154 178 116 150 104 Z M150 260 C140 300 132 350 128 400 M150 260 C160 300 168 350 172 400 M92 250 C78 290 66 340 64 400 M208 250 C222 290 234 340 236 400',
    jewel: [150, 258]
  },
  {
    // Topuz ve kırmalı yaka
    shape: `${HEAD} ${SHOULDERS} M150 60 C170 60 180 74 177 92 C194 104 198 130 188 164 C184 142 172 128 150 126 C128 128 116 142 112 164 C102 130 106 104 123 92 C120 74 130 60 150 60 Z M84 266 L98 246 L110 260 L122 240 L136 256 L150 238 L164 256 L178 240 L190 260 L202 246 L216 266 C204 296 178 306 150 306 C122 306 96 296 84 266 Z`,
    lines: 'M126 92 C138 100 162 100 174 92 M98 248 L116 294 M122 242 L134 300 M150 240 V304 M178 242 L166 300 M202 248 L184 294 M150 316 V400 M118 326 C126 352 128 376 126 400 M182 326 C174 352 172 376 174 400',
    jewel: [150, 314]
  }
]

function Figure({ art: { shape, lines, jewel } }: { art: (typeof figures)[number] }) {
  return (
    <>
      <circle className="art-moon" cx="150" cy="150" r="94" />
      <path className="art-line art-faint" d="M34 400 V176 C34 98 92 48 150 14 C208 48 266 98 266 176 V400 M46 400 V180 C46 106 98 62 150 30 C202 62 254 106 254 180 V400" />
      {/* Kenar ışığı: aynı biçim, ışığın geldiği yana iki birim kaymış */}
      <path className="art-rim" d={shape} transform="translate(-2.5 -1.5)" />
      <path className="art-dark" d={shape} />
      <path className="art-line" d={lines} />
      {jewel && <path className="art-lit" d={`M${jewel[0]} ${jewel[1] - 7} l5 7 l-5 7 l-5 -7 Z`} />}
    </>
  )
}

/* Mekan: aynı gökyüzü altında beş manzara */

const Sky = () => (
  <>
    <circle className="art-moon-bright" cx="236" cy="52" r="21" />
    <path className="art-star" d="M40 30h.01M72 58h.01M104 22h.01M136 46h.01M168 26h.01M192 62h.01M284 26h.01M300 70h.01M20 72h.01M118 74h.01M270 88h.01" />
  </>
)

const windows = (points: [number, number][]) => points.map(([x, y]) => `M${x} ${y + 7} v-4 q1.75 -3.5 3.5 0 v4 Z`).join(' ')
const pine = (x: number, base: number, h: number) => {
  const w = h * 0.2
  return `M${x} ${base - h} L${x + w * 0.5} ${base - h * 0.66} L${x + w * 0.28} ${base - h * 0.66} L${x + w * 0.8} ${base - h * 0.36} L${x + w * 0.45} ${base - h * 0.36} L${x + w} ${base} H${x - w} L${x - w * 0.45} ${base - h * 0.36} L${x - w * 0.8} ${base - h * 0.36} L${x - w * 0.28} ${base - h * 0.66} L${x - w * 0.5} ${base - h * 0.66} Z`
}
const row = (points: [number, number][], base: number) => points.map(([x, h]) => pine(x, base, h)).join(' ')

const scenes: Record<string, ReactNode> = {
  castle: (
    <>
      <Sky />
      <path className="art-far" d="M0 132 C40 112 74 122 108 108 C150 92 190 118 230 112 C264 106 294 116 320 104 V180 H0 Z" />
      <path className="art-dark" d="M0 160 C36 150 62 142 84 138 V92 L92 70 L100 92 V108 H104 V104 H108 V108 H112 V104 H116 V108 H120 V62 L131 30 L142 62 V84 H146 V80 H150 V84 H154 V80 H158 V84 H162 V52 L170 28 L178 52 V104 H182 V100 H186 V104 H190 V100 H194 V104 H198 V86 L206 62 L214 86 V138 C250 142 288 152 320 158 V180 H0 Z" />
      <path className="art-lit" d={windows([[129, 70], [129, 90], [168.5, 62], [90, 100], [204, 96], [150, 104]])} />
      <path className="art-glowing" d="M142 138 V126 Q149 114 156 126 V138 Z" />
      <path className="art-line art-faint" d="M149 138 C146 150 158 156 150 180 M131 30 V22 l8 3 l-8 3 M170 28 V20 l8 3 l-8 3" />
    </>
  ),
  town: (
    <>
      <Sky />
      <path className="art-far" d="M0 124 L16 106 L32 124 V112 L48 94 L64 112 L78 98 L94 116 V104 L112 86 L130 104 L150 110 L166 92 L184 110 L206 96 L224 114 L246 98 L264 116 L286 100 L320 122 V180 H0 Z" />
      <path className="art-dark" d="M0 180 V136 L20 114 L32 126 V116 H38 V132 L42 136 V146 L64 122 L74 132 V122 H80 V138 L88 146 V116 H92 L104 58 L116 116 H120 V148 L142 124 L164 148 V138 L188 112 L198 122 V110 H205 V130 L212 138 V148 L232 128 L252 148 V134 L274 114 L284 124 V114 H290 V130 L296 136 V144 L320 128 V180 Z" />
      <path className="art-lit" d={windows([[18, 136], [18, 154], [62, 144], [70, 158], [102, 92], [102, 124], [138, 146], [146, 160], [184, 132], [192, 150], [230, 148], [272, 136], [280, 154], [306, 152]])} />
      <path className="art-line art-faint" d="M104 58 V44" />
    </>
  ),
  forest: (
    <>
      <Sky />
      <path className="art-far" d={`${row([[8, 62], [34, 78], [58, 66], [86, 84], [112, 70], [142, 60], [168, 72], [196, 64], [224, 56], [252, 74], [280, 66], [308, 80]], 146)} M0 140 H320 V180 H0 Z`} />
      <path className="art-dark" d={`${row([[2, 126], [30, 104], [56, 134], [88, 96], [246, 92], [272, 128], [300, 108], [322, 138]], 180)} M0 168 C60 158 110 164 160 168 C210 164 270 156 320 168 V180 H0 Z`} />
      <path className="art-mist" d="M96 152 C130 144 190 146 236 154 C190 160 130 160 96 152 Z M118 138 C150 132 196 134 222 140 C190 145 146 145 118 138 Z" />
      <path className="art-line art-faint" d="M150 180 C146 170 172 166 164 156 C160 150 168 146 166 142" />
    </>
  ),
  mountains: (
    <>
      <Sky />
      <path className="art-far" d="M0 128 L34 88 L52 104 L92 48 L118 84 L134 70 L176 122 L214 84 L248 116 L282 80 L320 118 V180 H0 Z" />
      <path className="art-line art-faint" d="M92 48 L84 74 L94 84 L82 108 M92 48 L104 80 L100 96 M34 88 L30 104 L38 114 M214 84 L208 100 L216 110 M282 80 L276 98 L286 108" />
      <path className="art-dark" d="M0 158 L42 124 L70 142 L128 98 L170 140 L206 120 L252 150 L288 130 L320 148 V180 H0 Z" />
      <path className="art-rim-line" d="M0 158 L42 124 L70 142 L128 98 L170 140 L206 120 L252 150 L288 130 L320 148" />
    </>
  ),
  room: (
    <>
      <path className="art-pane" d="M120 128 V66 C120 40 142 24 160 12 C178 24 200 40 200 66 V128 Z" />
      <circle className="art-moon-bright" cx="174" cy="58" r="13" />
      <path className="art-far" d="M120 128 V112 C140 100 152 112 168 104 C182 98 192 106 200 102 V128 Z" />
      <path className="art-line" d="M120 128 V66 C120 40 142 24 160 12 C178 24 200 40 200 66 V128 Z M160 12 V128 M120 70 H200 M120 98 H200 M120 66 C128 48 148 42 160 60 C172 42 192 48 200 66" />
      <path className="art-dark" d="M92 0 H122 C116 44 122 84 104 142 H84 Z M228 0 H198 C204 44 198 84 216 142 H236 Z" />
      <path className="art-line art-faint" d="M108 0 C106 50 108 92 96 142 M212 0 C214 50 212 92 224 142 M0 142 H320 M110 128 H210 L214 134 H106 Z" />
      <path className="art-mist" d="M124 142 H196 L232 180 H88 Z" />
      <path className="art-dark" d="M240 180 V126 H232 V120 H304 V126 H296 V180 Z M36 180 V96 C36 78 72 78 72 96 V136 H96 V180 H88 V148 H44 V180 Z" />
      <path className="art-line" d="M232 120 H304 M40 98 C42 84 66 84 68 98 V134 M72 136 H96" />
      <path className="art-dark art-edge" d="M262 120 V100 H270 V120 Z" />
      <path className="art-lit" d="M266 84 C272 92 270 98 266 98 C262 98 260 92 266 84 Z" />
    </>
  )
}

/* Wiki: ince halkalar içinde konunun simgesi */

const point = (angle: number, r: number) => {
  const a = ((angle - 90) * Math.PI) / 180
  return `${(160 + r * Math.cos(a)).toFixed(1)} ${(120 + r * Math.sin(a)).toFixed(1)}`
}
const star = (count: number, step: number, r: number) =>
  `M${Array.from({ length: count }, (_, i) => point((i * step * 360) / count, r)).join(' L')} Z`
const ticks = Array.from({ length: 48 }, (_, i) => `M${point(i * 7.5, 96)} L${point(i * 7.5, i % 4 ? 99 : 103)}`).join(' ')

function Emblem({ children }: { children: ReactNode }) {
  return (
    <>
      <circle className="art-line art-faint" cx="160" cy="120" r="92" />
      <path className="art-line art-faint" d={ticks} />
      {children}
    </>
  )
}

const emblems: Record<string, ReactNode> = {
  book: (
    <>
      <path className="art-dark art-edge" d="M160 92 C144 78 116 76 94 82 V152 C116 146 144 148 160 162 C176 148 204 146 226 152 V82 C204 76 176 78 160 92 Z" />
      <path className="art-line" d="M160 92 V162 M88 88 V160 C114 153 142 156 160 170 C178 156 206 153 232 160 V88" />
      <path className="art-line art-faint" d="M106 96 C122 93 138 96 148 103 M106 108 C122 105 138 108 148 115 M106 120 C122 117 138 120 148 127 M106 132 C122 129 138 132 148 139 M214 96 C198 93 182 96 172 103 M214 108 C198 105 182 108 172 115 M214 120 C198 117 182 120 172 127" />
      <path className="art-lit" d="M160 50 l4 11 l11 4 l-11 4 l-4 11 l-4 -11 l-11 -4 l11 -4 Z" />
    </>
  ),
  sigil: (
    <>
      <circle className="art-dark art-edge" cx="160" cy="120" r="70" />
      <circle className="art-line art-faint" cx="160" cy="120" r="62" />
      <path className="art-line" d={star(7, 3, 62)} />
      <circle className="art-dark art-edge" cx="160" cy="120" r="20" />
      <path className="art-lit" d="M160 104 C152 112 152 128 160 136 C168 128 168 112 160 104 Z" />
      <path className="art-line" d="M146 120 C152 110 168 110 174 120 C168 130 152 130 146 120 Z" />
    </>
  ),
  quill: (
    <>
      <path className="art-dark art-edge" d="M214 48 C176 52 142 82 128 136 L120 160 L132 148 C176 142 208 104 214 48 Z" />
      <path className="art-line" d="M206 58 C174 84 146 116 112 176" />
      <path className="art-line art-faint" d="M192 62 L188 78 M176 74 L174 92 M160 90 L160 108 M147 108 L149 124 M204 82 L188 80 M196 100 L174 94 M182 118 L160 110 M166 134 L148 126" />
      <path className="art-line" d="M112 176 C128 170 134 184 148 176 C160 168 166 184 180 176 C190 170 198 180 212 174" />
      <path className="art-lit" d="M112 170 l3 6 l-3 6 l-3 -6 Z" />
    </>
  ),
  lantern: (
    <>
      <path className="art-dark art-edge" d="M136 88 H184 L192 156 H128 Z M130 88 L160 62 L190 88 Z M124 156 H196 V166 H124 Z" />
      <path className="art-line" d="M160 62 V54 M152 48 a8 8 0 1 1 16 0 a8 8 0 1 1 -16 0 M148 88 L144 156 M172 88 L176 156 M160 88 V104" />
      <path className="art-lit" d="M160 104 C172 122 170 142 160 142 C150 142 148 122 160 104 Z" />
      <path className="art-line art-faint" d="M112 104 L100 100 M110 122 H96 M112 140 L100 145 M208 104 L220 100 M210 122 H224 M208 140 L220 145" />
    </>
  ),
  hourglass: (
    <>
      <path className="art-dark art-edge" d="M132 62 H188 C188 96 170 108 164 120 C170 132 188 144 188 178 H132 C132 144 150 132 156 120 C150 108 132 96 132 62 Z" />
      <path className="art-lit" d="M142 88 C150 92 170 92 178 88 C174 102 164 110 160 118 C156 110 146 102 142 88 Z M138 174 C142 158 154 154 160 146 C166 154 178 158 182 174 Z" />
      <path className="art-line" d="M122 56 H198 V62 H122 Z M122 178 H198 V184 H122 Z M127 62 V178 M193 62 V178 M160 118 V146" />
    </>
  )
}
