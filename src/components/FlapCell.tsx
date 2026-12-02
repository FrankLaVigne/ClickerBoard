import { memo, useEffect, useLayoutEffect, useRef } from 'react'
import { audio } from '../lib/audio'
import { COLOR_TILES, isColor, type Glyph, type Wheel } from '../lib/charset'

interface Props {
  target: Glyph
  wheel: Wheel
  /** base milliseconds for one full flap rotation */
  speed: number
  /** horizontal position -1..1 for stereo panning */
  pan: number
  /** delay before this cell starts moving after its target changes */
  stagger: number
  tint?: string
}

const EASE_FALL = 'cubic-bezier(0.55, 0, 0.9, 0.5)'
const EASE_LAND = 'cubic-bezier(0.2, 0.7, 0.4, 1)'

function paintFace(face: HTMLElement, glyph: Glyph, tint: string | undefined) {
  if (isColor(glyph)) {
    face.style.backgroundColor = COLOR_TILES[glyph]
    face.textContent = ''
  } else {
    face.style.backgroundColor = ''
    face.textContent = glyph === ' ' ? '' : glyph
    face.style.color = tint ?? ''
  }
}

/**
 * One split-flap module. It steps forward around its wheel, one flap at a
 * time, until it shows `target`. Each step animates two leaves:
 *
 *   - the upper leaf (old glyph, top half) falls from 0° to -90°
 *   - the lower leaf (new glyph, bottom half) continues from 90° to 0°,
 *     overshooting slightly as it slaps against the stop
 *
 * Behind them the static halves show new-top over old-bottom, exactly what a
 * physical module reveals mid-flip; shades fake the light the leaf blocks.
 *
 * Stepping is done imperatively with the Web Animations API (transform and
 * opacity only), so hundreds of modules can flip at once without React
 * re-rendering on every step.
 */
export const FlapCell = memo(function FlapCell({ target, wheel, speed, pan, stagger, tint }: Props) {
  const root = useRef<HTMLDivElement>(null)
  const st = useRef({
    shown: 0,
    running: false,
    timer: 0,
    seed: 0,
    base: speed,
    target: 0,
    tint: tint as string | undefined,
  })

  // query child parts once
  const parts = useRef<{
    topFace: HTMLElement
    botFace: HTMLElement
    leafTop: HTMLElement
    leafBot: HTMLElement
    leafTopFace: HTMLElement
    leafBotFace: HTMLElement
    shadeTop: HTMLElement
    shadeBot: HTMLElement
  } | null>(null)

  useLayoutEffect(() => {
    const el = root.current!
    const q = (s: string) => el.querySelector<HTMLElement>(s)!
    parts.current = {
      topFace: q('.flap-top.flap-static .flap-face'),
      botFace: q('.flap-bottom.flap-static .flap-face'),
      leafTop: q('.flap-leaf-top'),
      leafBot: q('.flap-leaf-bottom'),
      leafTopFace: q('.flap-leaf-top .flap-face'),
      leafBotFace: q('.flap-leaf-bottom .flap-face'),
      shadeTop: q('.flap-shade-top'),
      shadeBot: q('.flap-shade-bottom'),
    }
    const s = st.current
    s.seed = Math.random()
    paintFace(parts.current.topFace, wheel.glyphs[s.shown], s.tint)
    paintFace(parts.current.botFace, wheel.glyphs[s.shown], s.tint)
    return () => {
      window.clearTimeout(s.timer)
      s.running = false
    }
  }, [wheel])

  useEffect(() => {
    const s = st.current
    // Each module runs at a slightly different speed, like real hardware.
    s.base = speed * (0.85 + s.seed * 0.3)
  }, [speed])

  // tint changes repaint immediately
  useEffect(() => {
    const s = st.current
    const p = parts.current
    s.tint = tint
    if (!p || s.running) return
    const g = wheel.glyphs[s.shown]
    paintFace(p.topFace, g, tint)
    paintFace(p.botFace, g, tint)
  }, [tint, wheel])

  useEffect(() => {
    const s = st.current
    const n = wheel.glyphs.length
    s.target = wheel.index.get(target) ?? 0
    if (s.running || s.shown === s.target) return
    s.running = true

    const step = () => {
      const p = parts.current
      if (!p) return
      if (s.shown === s.target) {
        s.running = false
        return
      }
      // Hidden tabs throttle timers to ~1 Hz; snap straight there.
      if (document.hidden) {
        s.shown = s.target
        const g = wheel.glyphs[s.shown]
        paintFace(p.topFace, g, s.tint)
        paintFace(p.botFace, g, s.tint)
        s.running = false
        return
      }
      const cur = wheel.glyphs[s.shown]
      const nextIdx = (s.shown + 1) % n
      const next = wheel.glyphs[nextIdx]
      const d = s.base * (0.92 + Math.random() * 0.16)
      const half = d / 2

      paintFace(p.topFace, next, s.tint)
      paintFace(p.leafTopFace, cur, s.tint)
      paintFace(p.leafBotFace, next, s.tint)
      p.leafTop.style.visibility = 'visible'
      p.leafBot.style.visibility = 'visible'

      p.leafTop.animate([{ transform: 'rotateX(0deg)' }, { transform: 'rotateX(-90deg)' }], {
        duration: half,
        easing: EASE_FALL,
        fill: 'forwards',
      })
      p.leafBot.animate(
        [
          { transform: 'rotateX(90deg)', offset: 0 },
          { transform: 'rotateX(-7deg)', offset: 0.78 },
          { transform: 'rotateX(0deg)', offset: 1 },
        ],
        { duration: half, delay: half, easing: EASE_LAND, fill: 'both' },
      )
      p.shadeTop.animate([{ opacity: 0.9 }, { opacity: 0 }], { duration: half, easing: 'ease-out' })
      p.shadeBot.animate([{ opacity: 0 }, { opacity: 0.7, offset: 0.5 }, { opacity: 0.7 }], { duration: d })

      s.timer = window.setTimeout(() => {
        s.shown = nextIdx
        paintFace(p.botFace, next, s.tint)
        p.leafTop.style.visibility = 'hidden'
        p.leafBot.style.visibility = 'hidden'
        p.leafTop.getAnimations().forEach((a) => a.cancel())
        p.leafBot.getAnimations().forEach((a) => a.cancel())
        audio.click(pan, s.seed)
        s.timer = window.setTimeout(step, Math.random() * s.base * 0.08)
      }, d)
    }

    s.timer = window.setTimeout(step, stagger)
    // no cleanup: a running module keeps going and picks up new targets
  }, [target, wheel, stagger, pan])

  return (
    <div ref={root} className="flap-cell" aria-label={target}>
      <div className="flap-half flap-top flap-static">
        <div className="flap-face" />
        <div className="flap-shade flap-shade-top" />
      </div>
      <div className="flap-half flap-bottom flap-static">
        <div className="flap-face" />
        <div className="flap-shade flap-shade-bottom" />
      </div>
      <div className="flap-half flap-top flap-leaf flap-leaf-top">
        <div className="flap-face" />
      </div>
      <div className="flap-half flap-bottom flap-leaf flap-leaf-bottom">
        <div className="flap-face" />
      </div>
      <div className="flap-hinge" />
    </div>
  )
})
