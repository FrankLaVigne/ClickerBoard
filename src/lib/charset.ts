/**
 * Character wheels. A split-flap module physically carries a fixed loop of
 * flaps; to reach a target it must flip through every flap in between, always
 * moving forward. A "glyph" is one flap: either a printable character or a
 * color-tile token.
 */

export type Glyph = string

export const COLOR_TILES = {
  '{red}': '#d9322b',
  '{orange}': '#f07a1a',
  '{yellow}': '#f5c518',
  '{green}': '#2f9e4f',
  '{blue}': '#1f6fd1',
  '{violet}': '#7b45c4',
  '{white}': '#f4f1ea',
  '{black}': '#0b0b0c',
} as const

export type ColorToken = keyof typeof COLOR_TILES
export const COLOR_TOKENS = Object.keys(COLOR_TILES) as ColorToken[]

export const isColor = (g: Glyph): g is ColorToken => g in COLOR_TILES

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('')
const DIGITS = '1234567890'.split('')
const VESTA_PUNCT = `!@#$()-+&=;:'"%,./?°`.split('')
const TRAIN_PUNCT = `.-:/'&()+`.split('')

export const VESTA_WHEEL: Glyph[] = [' ', ...LETTERS, ...DIGITS, ...VESTA_PUNCT, ...COLOR_TOKENS]
export const TRAIN_WHEEL: Glyph[] = [' ', ...LETTERS, ...DIGITS, ...TRAIN_PUNCT]

export interface Wheel {
  glyphs: Glyph[]
  index: Map<Glyph, number>
}

export function makeWheel(glyphs: Glyph[]): Wheel {
  return { glyphs, index: new Map(glyphs.map((g, i) => [g, i])) }
}

export const VESTA = makeWheel(VESTA_WHEEL)
export const TRAIN = makeWheel(TRAIN_WHEEL)

/** Map an arbitrary character onto something the wheel actually carries. */
export function normalize(ch: string, wheel: Wheel): Glyph {
  if (wheel.index.has(ch)) return ch
  const up = ch.toUpperCase()
  if (wheel.index.has(up)) return up
  const subs: Record<string, string> = {
    '’': "'", '‘': "'", '“': '"', '”': '"', '—': '-', '–': '-', '_': '-',
    '*': '+', '<': '(', '>': ')', '[': '(', ']': ')', '|': '/', '\\': '/',
  }
  const s = subs[ch]
  if (s && wheel.index.has(s)) return s
  return ' '
}

/**
 * Split text into glyphs, recognising `{red}`-style color tokens inline.
 */
export function tokenize(text: string, wheel: Wheel): Glyph[] {
  const out: Glyph[] = []
  const re = /\{(red|orange|yellow|green|blue|violet|white|black)\}/iy
  for (let i = 0; i < text.length; ) {
    if (text[i] === '{') {
      re.lastIndex = i
      const m = re.exec(text)
      if (m) {
        const tok = `{${m[1].toLowerCase()}}`
        out.push(wheel.index.has(tok) ? tok : ' ')
        i += m[0].length
        continue
      }
    }
    out.push(text[i] === '\n' ? '\n' : normalize(text[i], wheel))
    i++
  }
  return out
}

export type Grid = Glyph[][]

export const blankGrid = (rows: number, cols: number): Grid =>
  Array.from({ length: rows }, () => Array<Glyph>(cols).fill(' '))
