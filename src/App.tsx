import { useCallback, useEffect, useRef, useState } from 'react'
import { usePersistent } from './hooks'
import { audio } from './lib/audio'
import { Segmented } from './components/ui'
import { VestaMode } from './modes/vesta/VestaMode'
import { TrainMode } from './modes/train/TrainMode'

type Mode = 'vesta' | 'train'

const params = new URLSearchParams(location.search)
const flag = (k: string) => (params.has(k) ? params.get(k) !== '0' && params.get(k) !== 'false' : undefined)

const IDLE_MS = 3500

export default function App() {
  const [mode, setMode] = usePersistent<Mode>('app.mode', 'vesta')
  const [muted, setMuted] = usePersistent('app.muted', false)
  const [volume, setVolume] = usePersistent('app.volume', 0.6)
  const [demo, setDemo] = usePersistent('app.demo', false)
  const [demoSec, setDemoSec] = usePersistent('app.demoSec', 20)
  const [drawer, setDrawer] = useState(false)
  const [idle, setIdle] = useState(false)
  const [unlocked, setUnlocked] = useState(false)
  const [fullscreen, setFullscreen] = useState(false)
  const toolbarHover = useRef(false)

  // URL overrides for kiosk boot: ?mode=train&demo=1&interval=30&muted=1
  useEffect(() => {
    const m = params.get('mode')
    if (m === 'vesta' || m === 'train') setMode(m)
    const d = flag('demo')
    if (d !== undefined) setDemo(d)
    const mu = flag('muted')
    if (mu !== undefined) setMuted(mu)
    const iv = Number(params.get('interval'))
    if (iv >= 5) setDemoSec(iv)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // audio wiring
  useEffect(() => audio.setProfile(mode), [mode])
  useEffect(() => audio.setMuted(muted), [muted])
  useEffect(() => audio.setVolume(volume), [volume])
  useEffect(() => {
    const unlock = () => {
      audio.unlock()
      setUnlocked(true)
    }
    const evs = ['pointerdown', 'keydown', 'touchstart'] as const
    evs.forEach((e) => window.addEventListener(e, unlock, { passive: true }))
    return () => evs.forEach((e) => window.removeEventListener(e, unlock))
  }, [])

  // auto-hide chrome + cursor when idle (wall display)
  useEffect(() => {
    let t: number
    const wake = () => {
      setIdle(false)
      clearTimeout(t)
      t = window.setTimeout(() => !toolbarHover.current && setIdle(true), IDLE_MS)
    }
    wake()
    const evs = ['pointermove', 'pointerdown', 'keydown'] as const
    evs.forEach((e) => window.addEventListener(e, wake))
    return () => {
      clearTimeout(t)
      evs.forEach((e) => window.removeEventListener(e, wake))
    }
  }, [])
  const chromeHidden = idle && !drawer

  // fullscreen
  useEffect(() => {
    const on = () => setFullscreen(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', on)
    return () => document.removeEventListener('fullscreenchange', on)
  }, [])
  const toggleFullscreen = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen()
    else void document.documentElement.requestFullscreen?.().catch(() => {})
  }, [])

  // keep the screen awake while in fullscreen or demo
  useEffect(() => {
    if (!(fullscreen || demo) || !('wakeLock' in navigator)) return
    let lock: WakeLockSentinel | null = null
    let cancelled = false
    const acquire = async () => {
      try {
        lock = await navigator.wakeLock.request('screen')
        if (cancelled) void lock.release()
      } catch {
        /* denied or unsupported */
      }
    }
    const onVis = () => document.visibilityState === 'visible' && void acquire()
    void acquire()
    document.addEventListener('visibilitychange', onVis)
    return () => {
      cancelled = true
      document.removeEventListener('visibilitychange', onVis)
      void lock?.release()
    }
  }, [fullscreen, demo])

  // keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target instanceof Element ? e.target : null
      if (el?.closest('input, textarea, select') || e.metaKey || e.ctrlKey || e.altKey) return
      const k = e.key.toLowerCase()
      if (k === 'f') toggleFullscreen()
      else if (k === 'm') setMuted((m) => !m)
      else if (k === 'd') setDemo((d) => !d)
      else if (k === 'c') setDrawer((d) => !d)
      else if (k === '1') setMode('vesta')
      else if (k === '2') setMode('train')
      else if (k === 'escape') setDrawer(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [toggleFullscreen, setMuted, setDemo, setMode])

  const modeProps = { drawerOpen: drawer, onCloseDrawer: () => setDrawer(false), demo, demoMs: demoSec * 1000 }

  return (
    <div className={`relative h-full w-full ${chromeHidden ? 'hide-cursor' : ''}`}>
      {mode === 'vesta' ? <VestaMode key="vesta" {...modeProps} /> : <TrainMode key="train" {...modeProps} />}

      {/* toolbar */}
      <div
        onPointerEnter={() => (toolbarHover.current = true)}
        onPointerLeave={() => (toolbarHover.current = false)}
        className={`toolbar-fade absolute top-3 left-1/2 z-30 transition-[left] ${drawer ? 'max-lg:hidden lg:left-[calc(50%-210px)]' : ''} flex -translate-x-1/2 flex-wrap items-center justify-center gap-2 rounded-xl border border-white/10 bg-zinc-900/95 px-3 py-2 shadow-xl ${
          chromeHidden ? 'toolbar-hidden' : ''
        }`}
      >
        <Segmented
          value={mode}
          onChange={setMode}
          options={[
            { value: 'vesta', label: 'Vestaboard', title: 'Home / office hub (1)' },
            { value: 'train', label: 'Train station', title: 'Public concourse (2)' },
          ]}
        />
        <div className="mx-1 h-6 w-px bg-white/10" />
        <button
          onClick={() => setDemo(!demo)}
          title="Auto-cycle (D)"
          className={`rounded-md px-3 py-1 text-sm ${demo ? 'bg-emerald-500 text-black' : 'bg-white/8 hover:bg-white/15'}`}
        >
          {demo ? '● Demo' : '○ Demo'}
        </button>
        {demo && (
          <select
            value={demoSec}
            onChange={(e) => setDemoSec(Number(e.target.value))}
            className="rounded-md bg-white/8 px-1.5 py-1 text-sm"
            title="Cycle interval"
          >
            {[8, 15, 20, 30, 60, 120, 300].map((s) => (
              <option key={s} value={s} className="bg-zinc-900">
                {s < 60 ? `${s}s` : `${s / 60}m`}
              </option>
            ))}
          </select>
        )}
        <div className="mx-1 h-6 w-px bg-white/10" />
        <button
          onClick={() => setMuted(!muted)}
          title="Mute (M)"
          className={`rounded-md px-3 py-1 text-sm ${muted ? 'bg-red-500/80 text-white' : 'bg-white/8 hover:bg-white/15'}`}
        >
          {muted ? '🔇 Muted' : '🔊 Sound'}
        </button>
        <input
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={volume}
          onChange={(e) => setVolume(Number(e.target.value))}
          className="w-24"
          aria-label="Volume"
          disabled={muted}
        />
        <div className="mx-1 h-6 w-px bg-white/10" />
        <button onClick={toggleFullscreen} title="Fullscreen (F)" className="rounded-md bg-white/8 px-3 py-1 text-sm hover:bg-white/15">
          {fullscreen ? 'Exit full' : 'Fullscreen'}
        </button>
        <button
          onClick={() => setDrawer(!drawer)}
          title="Controls (C)"
          className={`rounded-md px-3 py-1 text-sm ${drawer ? 'bg-amber-400 text-black' : 'bg-white/8 hover:bg-white/15'}`}
        >
          Controls
        </button>
      </div>

      {!unlocked && !muted && (
        <div className="pointer-events-none absolute bottom-4 left-1/2 z-30 -translate-x-1/2 rounded-full bg-black/70 px-4 py-1.5 text-xs text-zinc-300">
          Click or press any key to enable sound
        </div>
      )}
    </div>
  )
}
