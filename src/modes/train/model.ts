import { normalize, TRAIN, type Glyph } from '../../lib/charset'

export const T_ROWS = 8
export const T_COLS = 32

export const SEGMENTS = [
  { key: 'time', label: 'TIME', width: 5 },
  { key: 'train', label: 'TRAIN', width: 4 },
  { key: 'dest', label: 'DESTINATION', width: 12 },
  { key: 'track', label: 'TRACK', width: 2 },
  { key: 'status', label: 'STATUS', width: 9 },
] as const

export const STATUSES = ['ON TIME', 'BOARDING', 'DELAYED', 'CANCELLED', 'DEPARTED'] as const
export type Status = (typeof STATUSES)[number]

export interface Departure {
  id: string
  time: string // HH:MM
  train: string
  dest: string
  track: string
  status: Status
  delay: number // minutes, used when DELAYED
}

export const STATUS_TINT: Record<Status, string | undefined> = {
  'ON TIME': undefined,
  BOARDING: '#5fe08a',
  DELAYED: '#ffb22e',
  CANCELLED: '#ff4a3d',
  DEPARTED: '#8f8f8a',
}

export function statusText(d: Departure): string {
  if (d.status === 'DELAYED' && d.delay > 0) return `DLY ${d.delay}MIN`.slice(0, 9)
  return d.status
}

const toMin = (t: string) => {
  const [h, m] = t.split(':').map(Number)
  return (h || 0) * 60 + (m || 0)
}
export const fromMin = (m: number) => {
  const x = ((m % 1440) + 1440) % 1440
  return `${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`
}
export const addMin = (t: string, n: number) => fromMin(toMin(t) + n)

/** Board order: by scheduled time relative to "now", so after-midnight trains sort last. */
export function sortDepartures(list: Departure[], now = new Date()): Departure[] {
  const nowMin = now.getHours() * 60 + now.getMinutes()
  const rel = (d: Departure) => (toMin(d.time) - nowMin + 1440 + 120) % 1440 // allow 2h past
  return [...list].sort((a, b) => rel(a) - rel(b))
}

function field(text: string, width: number, align: 'left' | 'right' = 'left'): Glyph[] {
  const gs = text
    .toUpperCase()
    .split('')
    .map((ch) => normalize(ch, TRAIN))
    .slice(0, width)
  const pad = Array<Glyph>(width - gs.length).fill(' ')
  return align === 'left' ? [...gs, ...pad] : [...pad, ...gs]
}

/** Flatten one departure into 32 glyphs (segment gaps are visual only). */
export function rowGlyphs(d: Departure | undefined): Glyph[] {
  if (!d) return Array<Glyph>(T_COLS).fill(' ')
  return [
    ...field(d.time, 5),
    ...field(d.train, 4),
    ...field(d.dest, 12),
    ...field(d.track, 2, 'right'),
    ...field(statusText(d), 9),
  ]
}

// ---------------------------------------------------------------- sample data

export const DESTINATIONS = [
  'BOSTON', 'NEW YORK', 'PHILADELPHIA', 'BALTIMORE', 'WASHINGTON', 'RICHMOND', 'PITTSBURGH',
  'HARRISBURG', 'ALBANY', 'MONTREAL', 'CHICAGO', 'NEW HAVEN', 'PROVIDENCE', 'TRENTON',
  'WILMINGTON', 'NEWARK', 'STAMFORD', 'CHARLOTTE', 'ATLANTA', 'TORONTO', 'BUFFALO', 'SAVANNAH',
]

const pick = <T,>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)]
let seq = 0
export const newId = () => `${Date.now().toString(36)}${(seq++).toString(36)}`

export function randomDeparture(time: string, used = new Set<string>()): Departure {
  let train: string
  do train = String(100 + Math.floor(Math.random() * 2900))
  while (used.has(train))
  return {
    id: newId(),
    time,
    train,
    dest: pick(DESTINATIONS),
    track: String(1 + Math.floor(Math.random() * 14)),
    status: 'ON TIME',
    delay: 0,
  }
}

export function sampleSchedule(now = new Date()): Departure[] {
  const start = Math.ceil((now.getHours() * 60 + now.getMinutes() + 3) / 5) * 5
  const used = new Set<string>()
  const list: Departure[] = []
  let t = start
  for (let i = 0; i < T_ROWS; i++) {
    const d = randomDeparture(fromMin(t), used)
    used.add(d.train)
    list.push(d)
    t += 5 + Math.floor(Math.random() * 3) * 5
  }
  list[0].status = 'BOARDING'
  list[3].status = 'DELAYED'
  list[3].delay = 10
  return list
}

export const latestTime = (list: Departure[]) =>
  list.reduce((m, d) => Math.max(m, toMin(d.time)), 0)
