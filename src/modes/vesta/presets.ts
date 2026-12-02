import { blankGrid, VESTA, type ColorToken, type Grid } from '../../lib/charset'
import { layoutText, putCentered } from '../../lib/layout'

export const V_ROWS = 6
export const V_COLS = 22

const centered = (text: string) =>
  layoutText(text, V_ROWS, V_COLS, { align: 'center', valign: 'middle', wrap: true }, VESTA)

// ------------------------------------------------------------------ quotes

export const QUOTES: { text: string; by: string }[] = [
  { text: 'Simplicity is the ultimate sophistication', by: 'Leonardo da Vinci' },
  { text: 'Well done is better than well said', by: 'Benjamin Franklin' },
  { text: 'The best way out is always through', by: 'Robert Frost' },
  { text: 'Whatever you are, be a good one', by: 'Abraham Lincoln' },
  { text: 'Dwell on the beauty of life', by: 'Marcus Aurelius' },
  { text: 'Nothing will work unless you do', by: 'Maya Angelou' },
  { text: 'Turn your wounds into wisdom', by: 'Oprah Winfrey' },
  { text: 'Stay hungry. Stay foolish.', by: 'Stewart Brand' },
  { text: 'Act as if what you do makes a difference. It does.', by: 'William James' },
  { text: 'Little by little, one travels far', by: 'J.R.R. Tolkien' },
  { text: 'It always seems impossible until it is done', by: 'Nelson Mandela' },
  { text: 'Done is better than perfect', by: 'Sheryl Sandberg' },
]

export function dayOfYear(d = new Date()) {
  const start = new Date(d.getFullYear(), 0, 0)
  return Math.floor((d.getTime() - start.getTime()) / 86400000)
}

export function quoteGrid(index = dayOfYear()): Grid {
  const q = QUOTES[((index % QUOTES.length) + QUOTES.length) % QUOTES.length]
  const g = layoutText(`"${q.text}"`, V_ROWS - 1, V_COLS, { align: 'center', valign: 'middle', wrap: true }, VESTA)
  const out = [...g, Array(V_COLS).fill(' ')]
  const by = `- ${q.by}`
  // attribution right-aligned on the last row
  const len = by.length
  by.toUpperCase()
    .split('')
    .forEach((ch, i) => {
      const c = V_COLS - len + i
      if (c >= 0) out[V_ROWS - 1][c] = VESTA.index.has(ch) ? ch : ' '
    })
  return out
}

// ------------------------------------------------------------------ clock

const DAYS = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY']
const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC']

export function clockGrid(d = new Date(), h24 = false): Grid {
  const g = blankGrid(V_ROWS, V_COLS)
  let h = d.getHours()
  const m = String(d.getMinutes()).padStart(2, '0')
  let time: string
  if (h24) time = `${String(h).padStart(2, '0')}:${m}`
  else {
    const ampm = h >= 12 ? 'PM' : 'AM'
    h = h % 12 || 12
    time = `${h}:${m} ${ampm}`
  }
  putCentered(g, 2, time, VESTA)
  putCentered(g, 3, `${DAYS[d.getDay()]} ${MONTHS[d.getMonth()]} ${d.getDate()}`, VESTA)
  return g
}

// ------------------------------------------------------------------ pixel art

const RAINBOW: ColorToken[] = ['{red}', '{orange}', '{yellow}', '{green}', '{blue}', '{violet}']

export function rainbowWave(phase = 0): Grid {
  return Array.from({ length: V_ROWS }, (_, r) =>
    Array.from({ length: V_COLS }, (_, c) => {
      const wave = Math.round(Math.sin((c + phase) / 3) * 1.5)
      return RAINBOW[(((r + wave + phase) % 6) + 6) % 6]
    }),
  )
}

export function checkerboard(a: ColorToken = '{white}', b: ColorToken = '{black}', offset = 0): Grid {
  return Array.from({ length: V_ROWS }, (_, r) =>
    Array.from({ length: V_COLS }, (_, c) => ((r + c + offset) % 2 ? b : a)),
  )
}

const HEART = ['.XX.XX.', 'XXXXXXX', 'XXXXXXX', '.XXXXX.', '..XXX..', '...X...']

export function heartGrid(color: ColorToken = '{red}', label = ''): Grid {
  const g = blankGrid(V_ROWS, V_COLS)
  const left = label ? 2 : Math.floor((V_COLS - 7) / 2)
  HEART.forEach((row, r) =>
    row.split('').forEach((ch, c) => {
      if (ch === 'X') g[r][left + c] = color
    }),
  )
  if (label) {
    const txt = layoutText(label, V_ROWS, 12, { align: 'center', valign: 'middle', wrap: true }, VESTA)
    txt.forEach((row, r) => row.forEach((ch, c) => (g[r][10 + c] = ch)))
  }
  return g
}

export function withBorder(grid: Grid, color: ColorToken): Grid {
  return grid.map((row, r) =>
    row.map((g, c) => (r === 0 || r === V_ROWS - 1 || c === 0 || c === V_COLS - 1 ? color : g)),
  )
}

// ------------------------------------------------------------------ curated

export const CURATED: (() => Grid)[] = [
  () => withBorder(centered('GOOD MORNING\nMAKE TODAY COUNT'), '{orange}'),
  () => quoteGrid(),
  () => rainbowWave(0),
  () => clockGrid(),
  () => heartGrid('{red}', 'YOU ARE DOING GREAT'),
  () => centered('COFFEE IS BREWING\n{yellow}{yellow}{yellow}'),
  () => checkerboard('{blue}', '{white}'),
  () => quoteGrid(dayOfYear() + 3),
  () => withBorder(centered('SHIP IT'), '{green}'),
  () => rainbowWave(3),
]
