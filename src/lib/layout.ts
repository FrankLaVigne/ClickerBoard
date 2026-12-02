import { blankGrid, tokenize, type Glyph, type Grid, type Wheel } from './charset'

export type Align = 'left' | 'center' | 'right'
export type VAlign = 'top' | 'middle'

export interface LayoutOptions {
  align: Align
  valign: VAlign
  wrap: boolean
}

/** Greedy word wrap on glyph arrays; long words are hard-broken. */
function wrapLine(line: Glyph[], cols: number): Glyph[][] {
  const words: Glyph[][] = []
  let cur: Glyph[] = []
  for (const g of line) {
    if (g === ' ') {
      if (cur.length) words.push(cur)
      cur = []
    } else cur.push(g)
  }
  if (cur.length) words.push(cur)
  if (!words.length) return [[]]

  const out: Glyph[][] = []
  let row: Glyph[] = []
  for (let w of words) {
    while (w.length > cols) {
      if (row.length) {
        out.push(row)
        row = []
      }
      out.push(w.slice(0, cols))
      w = w.slice(cols)
    }
    const need = row.length ? row.length + 1 + w.length : w.length
    if (need > cols) {
      out.push(row)
      row = [...w]
    } else row = row.length ? [...row, ' ', ...w] : [...w]
  }
  if (row.length) out.push(row)
  return out
}

/** Lay text out onto a rows×cols grid. */
export function layoutText(text: string, rows: number, cols: number, opts: LayoutOptions, wheel: Wheel): Grid {
  const glyphs = tokenize(text, wheel)
  const paragraphs: Glyph[][] = [[]]
  for (const g of glyphs) {
    if (g === '\n') paragraphs.push([])
    else paragraphs[paragraphs.length - 1].push(g)
  }

  let lines: Glyph[][] = []
  for (const p of paragraphs) {
    if (opts.wrap) lines.push(...wrapLine(p, cols))
    else lines.push(p.slice(0, cols))
  }
  // drop trailing blank lines so vertical centering looks right
  while (lines.length > 1 && lines[lines.length - 1].every((g) => g === ' ')) lines.pop()
  lines = lines.slice(0, rows)

  const grid = blankGrid(rows, cols)
  const top = opts.valign === 'middle' ? Math.floor((rows - lines.length) / 2) : 0
  lines.forEach((line, i) => {
    const trimmed = opts.align === 'left' ? line : trimEnds(line)
    const left =
      opts.align === 'left' ? 0 : opts.align === 'right' ? cols - trimmed.length : Math.floor((cols - trimmed.length) / 2)
    trimmed.forEach((g, j) => {
      const c = left + j
      if (c >= 0 && c < cols) grid[top + i][c] = g
    })
  })
  return grid
}

function trimEnds(line: Glyph[]): Glyph[] {
  let a = 0
  let b = line.length
  while (a < b && line[a] === ' ') a++
  while (b > a && line[b - 1] === ' ') b--
  return line.slice(a, b)
}

/** Write a string into a grid row at a column (clipped, no wrap). */
export function put(grid: Grid, row: number, col: number, text: string, wheel: Wheel) {
  const gs = tokenize(text, wheel).filter((g) => g !== '\n')
  gs.forEach((g, i) => {
    const c = col + i
    if (row >= 0 && row < grid.length && c >= 0 && c < grid[row].length) grid[row][c] = g
  })
}

export function putCentered(grid: Grid, row: number, text: string, wheel: Wheel) {
  const len = tokenize(text, wheel).filter((g) => g !== '\n').length
  put(grid, row, Math.floor((grid[0].length - len) / 2), text, wheel)
}

export const cloneGrid = (g: Grid): Grid => g.map((r) => [...r])
