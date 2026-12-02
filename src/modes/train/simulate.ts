import { addMin, randomDeparture, sortDepartures, type Departure } from './model'

const rand = (n: number) => Math.floor(Math.random() * n)
const pickWhere = (list: Departure[], pred: (d: Departure) => boolean) => {
  const c = list.filter(pred)
  return c.length ? c[rand(c.length)] : undefined
}
const patch = (list: Departure[], id: string, p: Partial<Departure>) =>
  list.map((d) => (d.id === id ? { ...d, ...p } : d))

const active = (d: Departure) => d.status === 'ON TIME' || d.status === 'DELAYED'

/** Remove the earliest finished train and append a fresh one at the end. */
function rollOver(list: Departure[]): Departure[] | null {
  const sorted = sortDepartures(list)
  const done = sorted.find((d) => d.status === 'DEPARTED' || d.status === 'CANCELLED')
  if (!done) return null
  const rest = list.filter((d) => d.id !== done.id)
  const last = sortDepartures(rest).at(-1)
  const time = addMin(last ? last.time : done.time, 5 + rand(3) * 5)
  const used = new Set(rest.map((d) => d.train))
  return [...rest, randomDeparture(time, used)]
}

/** One step of a calm, realistic station day (used by demo mode). */
export function simulateStep(list: Departure[]): Departure[] {
  const sorted = sortDepartures(list)
  const r = Math.random()

  if (r < 0.15) {
    const d = pickWhere(list, active)
    if (d) return patch(list, d.id, { status: 'DELAYED', delay: d.delay + 5 + rand(3) * 5 })
  } else if (r < 0.25) {
    const d = pickWhere(list, active)
    if (d) return patch(list, d.id, { track: String(1 + rand(14)) })
  }

  const rolled = rollOver(list)
  if (rolled && Math.random() < 0.6) return rolled

  const boarding = sorted.find((d) => d.status === 'BOARDING')
  if (boarding) return patch(list, boarding.id, { status: 'DEPARTED' })

  const next = sorted.find(active)
  if (next) return patch(list, next.id, { status: 'BOARDING' })

  return rolled ?? list
}

/** One chaotic rush-hour event. */
export function rushEvent(list: Departure[]): Departure[] {
  const r = Math.random()
  if (r < 0.28) {
    const d = pickWhere(list, active)
    if (d) return patch(list, d.id, { status: 'DELAYED', delay: d.delay + 5 + rand(5) * 5 })
  }
  if (r < 0.5) {
    const d = pickWhere(list, (x) => x.status !== 'DEPARTED' && x.status !== 'CANCELLED')
    if (d) return patch(list, d.id, { track: String(1 + rand(14)) })
  }
  if (r < 0.62) {
    const d = pickWhere(list, (x) => x.status === 'DELAYED' && x.delay > 20)
    if (d) return patch(list, d.id, { status: 'CANCELLED' })
  }
  if (r < 0.8) {
    const d = pickWhere(list, (x) => x.status === 'BOARDING')
    if (d) return patch(list, d.id, { status: 'DEPARTED' })
    const n = sortDepartures(list).find(active)
    if (n) return patch(list, n.id, { status: 'BOARDING' })
  }
  return rollOver(list) ?? simulateStep(list)
}
