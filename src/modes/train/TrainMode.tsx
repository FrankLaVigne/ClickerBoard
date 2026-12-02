import { useEffect, useRef, useState } from 'react'
import { usePersistent, useInterval } from '../../hooks'
import { audio } from '../../lib/audio'
import { SolariBoard } from '../../components/SolariBoard'
import { Btn, Section, Stage } from '../../components/ui'
import {
  addMin,
  randomDeparture,
  sampleSchedule,
  sortDepartures,
  STATUS_TINT,
  STATUSES,
  T_ROWS,
  type Departure,
  type Status,
} from './model'
import { rushEvent, simulateStep } from './simulate'

interface Props {
  drawerOpen: boolean
  onCloseDrawer: () => void
  demo: boolean
  demoMs: number
}

const input =
  'rounded border border-white/10 bg-black/40 px-2 py-1 text-sm uppercase outline-none focus:border-amber-400/60'

export function TrainMode({ drawerOpen, onCloseDrawer, demo, demoMs }: Props) {
  const [schedule, setSchedule] = usePersistent<Departure[]>('train.schedule', () => sampleSchedule())
  const [title, setTitle] = usePersistent('train.title', 'DEPARTURES')
  const [hum, setHum] = usePersistent('train.hum', false)
  const [rushLeft, setRushLeft] = useState(0)
  const timers = useRef<number[]>([])

  useEffect(() => {
    audio.setHum(hum)
  }, [hum])
  useEffect(
    () => () => {
      audio.setHum(false)
      timers.current.forEach(clearTimeout)
    },
    [],
  )

  const sorted = sortDepartures(schedule)
  const rows: (Departure | undefined)[] = Array.from({ length: T_ROWS }, (_, i) => sorted[i])

  const update = (id: string, p: Partial<Departure>) =>
    setSchedule((s) => s.map((d) => (d.id === id ? { ...d, ...p } : d)))
  const remove = (id: string) => setSchedule((s) => s.filter((d) => d.id !== id))
  const add = () =>
    setSchedule((s) => {
      const last = sortDepartures(s).at(-1)
      const t = last ? addMin(last.time, 10) : addMin(`${new Date().getHours()}:${new Date().getMinutes()}`, 10)
      return [...s, randomDeparture(t, new Set(s.map((d) => d.train)))]
    })

  const rushHour = () => {
    const n = 16
    let at = 0
    setRushLeft(n)
    for (let i = 0; i < n; i++) {
      // bursts: some events land almost together so the board ripples
      at += i % 4 === 0 ? 900 + Math.random() * 600 : 120 + Math.random() * 380
      timers.current.push(
        window.setTimeout(() => {
          setSchedule((s) => rushEvent(s))
          setRushLeft((x) => x - 1)
        }, at),
      )
    }
  }

  useInterval(() => setSchedule((s) => simulateStep(s)), demo ? demoMs : null)

  const controls = (
    <>
      <Section title="Station">
        <div className="flex flex-wrap gap-2">
          <Btn active onClick={rushHour} disabled={rushLeft > 0}>
            {rushLeft > 0 ? `Rush hour… ${rushLeft}` : 'Simulate rush hour'}
          </Btn>
          <Btn active={hum} onClick={() => setHum(!hum)}>
            Concourse ambience {hum ? 'on' : 'off'}
          </Btn>
          <Btn onClick={() => setSchedule(sampleSchedule())}>Reset schedule</Btn>
        </div>
        <label className="mt-3 flex items-center gap-2 text-xs text-zinc-400">
          Board title
          <input value={title} maxLength={24} onChange={(e) => setTitle(e.target.value.toUpperCase())} className={`${input} flex-1`} />
        </label>
      </Section>

      <Section
        title={`Departures (${schedule.length})`}
        right={
          <Btn onClick={add} className="!py-1 text-xs">
            + Add
          </Btn>
        }
      >
        {schedule.length > T_ROWS && (
          <p className="mb-2 text-xs text-zinc-500">Board shows the next {T_ROWS} by time.</p>
        )}
        <div className="space-y-3">
          {sorted.map((d, i) => (
            <div
              key={d.id}
              className={`rounded-lg border p-2.5 ${i < T_ROWS ? 'border-white/10 bg-white/[0.03]' : 'border-dashed border-white/10 opacity-60'}`}
            >
              <div className="flex items-center gap-1.5">
                <input
                  type="time"
                  value={d.time}
                  onChange={(e) => e.target.value && update(d.id, { time: e.target.value })}
                  className={`${input} w-[7.25rem] normal-case`}
                />
                <input
                  value={d.train}
                  maxLength={4}
                  onChange={(e) => update(d.id, { train: e.target.value.toUpperCase() })}
                  className={`${input} w-14`}
                  title="Train"
                />
                <input
                  value={d.dest}
                  maxLength={12}
                  onChange={(e) => update(d.id, { dest: e.target.value.toUpperCase() })}
                  className={`${input} min-w-0 flex-1`}
                  title="Destination"
                />
                <input
                  value={d.track}
                  maxLength={2}
                  onChange={(e) => update(d.id, { track: e.target.value.toUpperCase() })}
                  className={`${input} w-10 text-center`}
                  title="Track"
                />
                <button onClick={() => remove(d.id)} className="px-1 text-lg text-zinc-500 hover:text-red-400" title="Remove">
                  ×
                </button>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-1">
                {STATUSES.map((s: Status) => (
                  <button
                    key={s}
                    onClick={() => update(d.id, { status: s, delay: s === 'DELAYED' ? d.delay || 10 : 0 })}
                    className={`rounded px-2 py-0.5 text-[11px] font-semibold tracking-wide transition ${
                      d.status === s ? 'bg-white/90 text-black' : 'bg-white/5 hover:bg-white/10'
                    }`}
                    style={d.status === s ? undefined : { color: STATUS_TINT[s] ?? '#d4d4d8' }}
                  >
                    {s}
                  </button>
                ))}
                {d.status === 'DELAYED' && (
                  <label className="ml-1 flex items-center gap-1 text-[11px] text-amber-300">
                    +
                    <input
                      type="number"
                      min={0}
                      max={999}
                      step={5}
                      value={d.delay}
                      onChange={(e) => update(d.id, { delay: Math.max(0, Number(e.target.value) || 0) })}
                      className={`${input} w-14 !py-0`}
                    />
                    min
                  </label>
                )}
              </div>
            </div>
          ))}
        </div>
      </Section>
    </>
  )

  return <Stage board={<SolariBoard rows={rows} title={title} />} controls={controls} open={drawerOpen} onClose={onCloseDrawer} />
}
