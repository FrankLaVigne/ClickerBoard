import { useEffect, useMemo, useRef, useState } from 'react'
import { useSize } from '../hooks'
import { TRAIN } from '../lib/charset'
import { rowGlyphs, SEGMENTS, STATUS_TINT, T_COLS, T_ROWS, type Departure } from '../modes/train/model'
import { FlapCell } from './FlapCell'
import { hash01 } from '../lib/hash'

const ASPECT = 1.45
const GX = 0.07 // gap between cells in a segment
const SG = 0.75 // gap between segments
const GY = 0.42 // row gap (holds the divider rail)
const PAD = 0.9
const HEAD = 3.4 // header height in cell widths
const LAMP = 1.1

function LiveClock() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(id)
  }, [])
  const p = (n: number) => String(n).padStart(2, '0')
  return (
    <span className="solari-clock">
      {p(now.getHours())}
      <span className="solari-colon">:</span>
      {p(now.getMinutes())}
      <span className="solari-sec">{p(now.getSeconds())}</span>
    </span>
  )
}

interface Props {
  rows: (Departure | undefined)[]
  title: string
}

export function SolariBoard({ rows, title }: Props) {
  const area = useRef<HTMLDivElement>(null)
  const { w, h } = useSize(area)

  const nSeg = SEGMENTS.length
  const unitsW = T_COLS + (T_COLS - nSeg) * GX + (nSeg - 1) * SG + SG + LAMP + 2 * PAD
  const unitsH = T_ROWS * ASPECT + (T_ROWS - 1) * GY + HEAD + 2 * PAD
  const cw = Math.max(4, Math.min(w / unitsW, h / unitsH))
  const ch = cw * ASPECT

  const staggers = useMemo(
    () =>
      Array.from({ length: T_ROWS }, (_, r) =>
        Array.from({ length: T_COLS }, (_, c) => r * 55 + c * 14 + hash01(r, c) * 90),
      ),
    [],
  )

  const glyphRows = rows.map(rowGlyphs)

  return (
    <div ref={area} className="flex h-full w-full items-center justify-center">
      {w > 0 && (
        <div
          className="solari-frame"
          style={{
            padding: cw * PAD,
            ['--cw' as string]: `${cw}px`,
            ['--ch' as string]: `${ch}px`,
            borderRadius: cw * 0.35,
          }}
        >
          {/* title bar */}
          <div className="solari-title" style={{ height: cw * HEAD * 0.55, fontSize: cw * 1.25 }}>
            <span>{title}</span>
            <LiveClock />
          </div>
          {/* column headers */}
          <div className="flex items-end" style={{ height: cw * HEAD * 0.45, columnGap: cw * SG }}>
            {SEGMENTS.map((s) => (
              <div
                key={s.key}
                className="solari-colhead"
                style={{ width: s.width * cw + (s.width - 1) * cw * GX, fontSize: cw * 0.62 }}
              >
                {s.label}
              </div>
            ))}
          </div>

          <div className="flex flex-col" style={{ rowGap: cw * GY }}>
            {glyphRows.map((glyphs, r) => {
              const dep = rows[r]
              const tint = dep ? STATUS_TINT[dep.status] : undefined
              const dim = dep?.status === 'DEPARTED' || dep?.status === 'CANCELLED'
              let col = 0
              return (
                <div key={r} className="solari-row flex items-center" style={{ columnGap: cw * SG }}>
                  {SEGMENTS.map((s) => {
                    const start = col
                    col += s.width
                    return (
                      <div key={s.key} className="solari-seg flex" style={{ columnGap: cw * GX }}>
                        {glyphs.slice(start, start + s.width).map((g, i) => {
                          const c = start + i
                          const cellTint =
                            s.key === 'status' ? tint : dim && s.key !== 'time' ? '#b9b6ad' : undefined
                          return (
                            <FlapCell
                              key={c}
                              target={g}
                              wheel={TRAIN}
                              speed={58}
                              pan={(c / (T_COLS - 1)) * 2 - 1}
                              stagger={staggers[r][c]}
                              tint={cellTint}
                            />
                          )
                        })}
                      </div>
                    )
                  })}
                  <div
                    className={`solari-lamp ${dep ? `lamp-${dep.status.replace(' ', '-').toLowerCase()}` : ''}`}
                    style={{ width: cw * LAMP * 0.6, height: cw * LAMP * 0.6 }}
                  />
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
