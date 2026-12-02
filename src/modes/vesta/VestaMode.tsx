import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { usePersistent, useInterval, useMinuteTick } from '../../hooks'
import { COLOR_TILES, COLOR_TOKENS, isColor, VESTA, type ColorToken, type Grid } from '../../lib/charset'
import { layoutText, type Align, type VAlign } from '../../lib/layout'
import { VestaBoard } from '../../components/VestaBoard'
import { Btn, Section, Segmented, Stage } from '../../components/ui'
import {
  checkerboard,
  clockGrid,
  CURATED,
  dayOfYear,
  heartGrid,
  quoteGrid,
  rainbowWave,
  V_COLS,
  V_ROWS,
  withBorder,
} from './presets'
import { browserLocation, fetchWeather, geocode, weatherErrorGrid, weatherGrid, type Place, type WeatherData } from './weather'

type Source = 'static' | 'clock' | 'weather'
type Brush = ColorToken | 'erase'

interface Props {
  drawerOpen: boolean
  onCloseDrawer: () => void
  demo: boolean
  demoMs: number
}

const welcome = () =>
  withBorder(
    layoutText('HELLO\nFROM THE WALL', V_ROWS, V_COLS, { align: 'center', valign: 'middle', wrap: true }, VESTA),
    '{violet}',
  )

export function VestaMode({ drawerOpen, onCloseDrawer, demo, demoMs }: Props) {
  const [frame, setFrame] = usePersistent<'black' | 'white'>('vesta.frame', 'black')
  const [board, setBoard] = usePersistent<Grid>('vesta.board', welcome)
  const [source, setSource] = usePersistent<Source>('vesta.source', 'static')

  // composer
  const [text, setText] = usePersistent('vesta.text', 'HELLO FROM THE WALL')
  const [align, setAlign] = usePersistent<Align>('vesta.align', 'center')
  const [valign, setValign] = usePersistent<VAlign>('vesta.valign', 'middle')
  const [wrap, setWrap] = usePersistent('vesta.wrap', true)
  const [paint, setPaint] = usePersistent<Record<string, ColorToken>>('vesta.paint', {})
  const [brush, setBrush] = useState<Brush>('{red}')
  const [live, setLive] = useState(false)
  const painting = useRef<null | Brush>(null)

  // weather
  const [place, setPlace] = usePersistent<Place | null>('vesta.place', null)
  const [unit, setUnit] = usePersistent<'F' | 'C'>(
    'vesta.unit',
    () => (navigator.language === 'en-US' ? 'F' : 'C'),
  )
  const [city, setCity] = useState(place?.name && place.name !== 'HERE' ? place.name : '')
  const [weather, setWeather] = useState<WeatherData | null>(null)
  const [wxErr, setWxErr] = useState('')
  const [wxBusy, setWxBusy] = useState(false)

  const [quoteIdx, setQuoteIdx] = useState(dayOfYear())

  const draft = useMemo(() => {
    const g = layoutText(text, V_ROWS, V_COLS, { align, valign, wrap }, VESTA)
    for (const [k, v] of Object.entries(paint)) {
      const [r, c] = k.split(',').map(Number)
      if (g[r]?.[c] !== undefined) g[r][c] = v
    }
    return g
  }, [text, align, valign, wrap, paint])

  const show = useCallback(
    (g: Grid, src: Source = 'static') => {
      setSource(src)
      setBoard(g)
    },
    [setBoard, setSource],
  )

  // live composer → board
  useEffect(() => {
    if (!live) return
    const id = window.setTimeout(() => show(draft), 350)
    return () => window.clearTimeout(id)
  }, [live, draft, show])

  // clock source
  useEffect(() => {
    if (source === 'clock') setBoard(clockGrid())
  }, [source, setBoard])
  useMinuteTick(() => setBoard(clockGrid()), source === 'clock')

  // weather source
  const loadWeather = useCallback(
    async (p: Place | null = place) => {
      if (!p) return
      setWxBusy(true)
      setWxErr('')
      try {
        const w = await fetchWeather(p, unit)
        setWeather(w)
        return w
      } catch (e) {
        setWxErr((e as Error).message)
      } finally {
        setWxBusy(false)
      }
    },
    [place, unit],
  )
  useEffect(() => {
    if (source === 'weather') {
      if (weather) setBoard(weatherGrid(weather))
      else if (wxErr) setBoard(weatherErrorGrid(wxErr))
    }
  }, [source, weather, wxErr, setBoard])
  useEffect(() => {
    if (source === 'weather' && place) void loadWeather(place)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [source, place, unit])
  useInterval(() => void loadWeather(), source === 'weather' || demo ? 15 * 60 * 1000 : null)

  const locateMe = async () => {
    setWxErr('')
    try {
      const p = await browserLocation()
      setPlace({ ...p, name: city.trim() || 'LOCAL WEATHER' })
      setSource('weather')
    } catch (e) {
      setWxErr((e as Error).message)
    }
  }
  const lookupCity = async () => {
    if (!city.trim()) return
    setWxErr('')
    try {
      const p = await geocode(city.trim())
      setPlace(p)
      setSource('weather')
    } catch (e) {
      setWxErr((e as Error).message)
    }
  }

  // demo auto-cycle
  const demoIdx = useRef(0)
  const demoStep = useCallback(() => {
    const playlist: (() => Grid)[] = [...CURATED]
    if (weather) playlist.splice(4, 0, () => weatherGrid(weather))
    const i = demoIdx.current++ % playlist.length
    show(playlist[i]())
  }, [weather, show])
  useEffect(() => {
    if (demo) {
      if (place && !weather) void loadWeather()
      demoStep()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [demo])
  useInterval(demoStep, demo ? demoMs : null)

  // paint handlers
  const applyBrush = (r: number, c: number, b: Brush) => {
    setPaint((p) => {
      const k = `${r},${c}`
      if (b === 'erase') {
        if (!(k in p)) return p
        const { [k]: _, ...rest } = p
        void _
        return rest
      }
      if (p[k] === b) return p
      return { ...p, [k]: b }
    })
  }
  useEffect(() => {
    const up = () => (painting.current = null)
    window.addEventListener('pointerup', up)
    return () => window.removeEventListener('pointerup', up)
  }, [])

  const paintBorder = () => {
    if (brush === 'erase') return
    const p: Record<string, ColorToken> = { ...paint }
    for (let r = 0; r < V_ROWS; r++)
      for (let c = 0; c < V_COLS; c++)
        if (r === 0 || r === V_ROWS - 1 || c === 0 || c === V_COLS - 1) p[`${r},${c}`] = brush
    setPaint(p)
  }

  const controls = (
    <>
      <Section title="Composer" right={
        <label className="flex items-center gap-2 text-xs text-zinc-400">
          <input type="checkbox" checked={live} onChange={(e) => setLive(e.target.checked)} />
          Live to board
        </label>
      }>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={4}
          spellCheck={false}
          className="w-full resize-none rounded-md border border-white/10 bg-black/40 p-3 font-mono text-sm tracking-wide uppercase outline-none focus:border-amber-400/60"
          placeholder="Type a message… use {red} {blue} etc. for color tiles"
        />
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Segmented
            value={align}
            onChange={setAlign}
            options={[
              { value: 'left', label: '⇤', title: 'Align left' },
              { value: 'center', label: '↔', title: 'Center' },
              { value: 'right', label: '⇥', title: 'Align right' },
            ]}
          />
          <Segmented
            value={valign}
            onChange={setValign}
            options={[
              { value: 'top', label: 'Top' },
              { value: 'middle', label: 'Middle' },
            ]}
          />
          <Btn active={wrap} onClick={() => setWrap(!wrap)} title="Auto-wrap words">
            Wrap
          </Btn>
        </div>

        {/* paint palette */}
        <div className="mt-4 flex flex-wrap items-center gap-1.5">
          {COLOR_TOKENS.map((t) => (
            <button
              key={t}
              title={t.slice(1, -1)}
              onClick={() => setBrush(t)}
              className={`h-7 w-7 rounded border-2 transition ${brush === t ? 'scale-110 border-amber-300' : 'border-white/15'}`}
              style={{ background: COLOR_TILES[t] }}
            />
          ))}
          <button
            onClick={() => setBrush('erase')}
            title="Eraser"
            className={`h-7 rounded border-2 px-2 text-xs ${brush === 'erase' ? 'border-amber-300 bg-white/15' : 'border-white/15'}`}
          >
            Erase
          </button>
        </div>

        {/* live preview / paint canvas */}
        <div
          className="mt-3 grid touch-none gap-[2px] rounded-md bg-black p-1.5 select-none"
          style={{ gridTemplateColumns: `repeat(${V_COLS}, 1fr)` }}
          onPointerMove={(e) => {
            if (!painting.current) return
            // hit-test manually: touch pointers are captured by the first cell
            const el = document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null
            const rc = el?.dataset.rc
            if (rc) {
              const [r, c] = rc.split(',').map(Number)
              applyBrush(r, c, painting.current)
            }
          }}
        >
          {draft.map((row, r) =>
            row.map((g, c) => (
              <div
                key={`${r}-${c}`}
                onPointerDown={(e) => {
                  e.preventDefault()
                  painting.current = brush
                  applyBrush(r, c, brush)
                }}
                data-rc={`${r},${c}`}
                className="flex aspect-[3/4] cursor-crosshair items-center justify-center rounded-[2px] bg-zinc-800 text-[9px] leading-none font-bold text-zinc-100"
                style={isColor(g) ? { background: COLOR_TILES[g] } : undefined}
              >
                {isColor(g) || g === ' ' ? '' : g}
              </div>
            )),
          )}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <Btn active onClick={() => show(draft)}>
            Send to board
          </Btn>
          <Btn onClick={paintBorder} disabled={brush === 'erase'}>
            Paint border
          </Btn>
          <Btn onClick={() => setPaint({})}>Clear paint</Btn>
          <Btn onClick={() => setText('')}>Clear text</Btn>
        </div>
      </Section>

      <Section title="Presets">
        <div className="grid grid-cols-2 gap-2">
          <div className="col-span-2 flex gap-2">
            <Btn className="flex-1" active={false} onClick={() => show(quoteGrid(quoteIdx))}>
              Daily quote
            </Btn>
            <Btn
              title="Next quote"
              onClick={() => {
                const i = quoteIdx + 1
                setQuoteIdx(i)
                show(quoteGrid(i))
              }}
            >
              Next ›
            </Btn>
          </div>
          <Btn active={source === 'clock'} onClick={() => show(clockGrid(), 'clock')}>
            Minimal clock
          </Btn>
          <Btn
            active={source === 'weather'}
            onClick={() => (place ? setSource('weather') : void locateMe())}
          >
            Live weather
          </Btn>
          <Btn onClick={() => show(rainbowWave(Math.floor(Math.random() * 6)))}>Rainbow wave</Btn>
          <Btn onClick={() => show(checkerboard('{white}', '{black}', Math.round(Math.random())))}>Checkerboard</Btn>
          <Btn onClick={() => show(heartGrid('{red}'))}>Heart</Btn>
          <Btn onClick={() => show(Array.from({ length: V_ROWS }, () => Array(V_COLS).fill(' ')))}>Blank</Btn>
        </div>
      </Section>

      <Section title="Weather">
        <div className="flex gap-2">
          <input
            value={city}
            onChange={(e) => setCity(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && void lookupCity()}
            placeholder="City name"
            className="min-w-0 flex-1 rounded-md border border-white/10 bg-black/40 px-3 py-1.5 text-sm outline-none focus:border-amber-400/60"
          />
          <Btn onClick={() => void lookupCity()}>Set</Btn>
          <Btn onClick={() => void locateMe()} title="Use browser location">
            ⌖
          </Btn>
        </div>
        <div className="mt-2 flex items-center justify-between text-xs text-zinc-400">
          <span>
            {wxBusy ? 'Loading…' : wxErr ? <span className="text-red-400">{wxErr}</span> : place ? `Location: ${place.name}` : 'No location set'}
          </span>
          <Segmented value={unit} onChange={setUnit} options={[{ value: 'F', label: '°F' }, { value: 'C', label: '°C' }]} />
        </div>
      </Section>

      <Section title="Frame">
        <Segmented
          value={frame}
          onChange={setFrame}
          options={[
            { value: 'black', label: 'Matte black' },
            { value: 'white', label: 'White' },
          ]}
        />
      </Section>
    </>
  )

  return <Stage board={<VestaBoard grid={board} frame={frame} />} controls={controls} open={drawerOpen} onClose={onCloseDrawer} />
}
