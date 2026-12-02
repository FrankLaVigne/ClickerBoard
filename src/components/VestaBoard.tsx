import { useMemo, useRef } from 'react'
import { useSize } from '../hooks'
import { VESTA, type Grid } from '../lib/charset'
import { FlapCell } from './FlapCell'
import { hash01 } from '../lib/hash'


const ASPECT = 1.32 // cell height / width
const GX = 0.12
const GY = 0.16
const PAD = 1.1

interface Props {
  grid: Grid
  frame: 'black' | 'white'
}

export function VestaBoard({ grid, frame }: Props) {
  const area = useRef<HTMLDivElement>(null)
  const { w, h } = useSize(area)
  const rows = grid.length
  const cols = grid[0].length

  const cw = Math.max(
    4,
    Math.min(w / (cols + (cols - 1) * GX + 2 * PAD), h / (rows * ASPECT + (rows - 1) * GY + 2 * PAD)),
  )
  const ch = cw * ASPECT

  const staggers = useMemo(
    () => grid.map((row, r) => row.map((_, c) => c * 22 + r * 38 + hash01(r, c) * 70)),
    // grid shape only
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [rows, cols],
  )

  return (
    <div ref={area} className="flex h-full w-full items-center justify-center">
      {w > 0 && (
        <div
          className={`vesta-frame theme-vesta-${frame}`}
          style={{
            padding: cw * PAD,
            ['--cw' as string]: `${cw}px`,
            ['--ch' as string]: `${ch}px`,
            borderRadius: cw * 0.5,
          }}
        >
          <div
            className="grid"
            style={{
              gridTemplateColumns: `repeat(${cols}, ${cw}px)`,
              columnGap: cw * GX,
              rowGap: cw * GY,
            }}
          >
            {grid.map((row, r) =>
              row.map((g, c) => (
                <FlapCell
                  key={`${r}-${c}`}
                  target={g}
                  wheel={VESTA}
                  speed={72}
                  pan={(c / (cols - 1)) * 2 - 1}
                  stagger={staggers[r][c]}
                />
              )),
            )}
          </div>
        </div>
      )}
    </div>
  )
}
