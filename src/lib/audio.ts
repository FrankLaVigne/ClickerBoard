/**
 * Procedural split-flap sound engine. Everything is synthesised with the Web
 * Audio API: a filtered noise transient for the flap edge striking the stop,
 * plus a pitched body (plastic tick for the Vestaboard, heavier thud with a
 * metallic ring for the Solari board).
 *
 * Hundreds of flaps can flip in the same frame, so clicks are rate-limited
 * with a token bucket and spread out with small micro-delays. That is what
 * gives the cascading "wave" sound rather than one loud burst.
 */

export type SoundProfile = 'vesta' | 'train'

const rand = (a: number, b: number) => a + Math.random() * (b - a)

interface ProfileSpec {
  rate: number // max clicks per second
  gain: number
}

const PROFILES: Record<SoundProfile, ProfileSpec> = {
  vesta: { rate: 160, gain: 0.55 },
  train: { rate: 120, gain: 0.7 },
}

class FlapAudio {
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private noise: AudioBuffer | null = null
  private brown: AudioBuffer | null = null
  private humNodes: { stop: () => void } | null = null

  private volume = 0.6
  private muted = false
  private profile: SoundProfile = 'vesta'
  private tokens = 0
  private lastRefill = 0
  private nextSlot = 0
  private wantHum = false

  /** Create / resume the AudioContext. Must be called from a user gesture. */
  unlock() {
    if (!this.ctx) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      if (!Ctor) return
      const ctx = new Ctor({ latencyHint: 'interactive' })
      const comp = ctx.createDynamicsCompressor()
      comp.threshold.value = -14
      comp.knee.value = 12
      comp.ratio.value = 6
      comp.attack.value = 0.002
      comp.release.value = 0.12
      const master = ctx.createGain()
      master.gain.value = this.effectiveVolume()
      master.connect(comp).connect(ctx.destination)
      this.ctx = ctx
      this.master = master
      this.noise = this.makeNoise(ctx, 1, 'white')
      this.brown = this.makeNoise(ctx, 4, 'brown')
      if (this.wantHum) this.startHum()
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume()
  }

  get unlocked() {
    return !!this.ctx && this.ctx.state === 'running'
  }

  setVolume(v: number) {
    this.volume = v
    this.applyVolume()
  }

  setMuted(m: boolean) {
    this.muted = m
    this.applyVolume()
  }

  setProfile(p: SoundProfile) {
    this.profile = p
  }

  setHum(on: boolean) {
    this.wantHum = on
    if (on) this.startHum()
    else this.stopHum()
  }

  private effectiveVolume() {
    return this.muted ? 0 : this.volume * this.volume // perceptual curve
  }

  private applyVolume() {
    if (!this.ctx || !this.master) return
    this.master.gain.setTargetAtTime(this.effectiveVolume(), this.ctx.currentTime, 0.03)
  }

  private makeNoise(ctx: AudioContext, seconds: number, kind: 'white' | 'brown') {
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate)
    const d = buf.getChannelData(0)
    let last = 0
    for (let i = 0; i < d.length; i++) {
      const w = Math.random() * 2 - 1
      if (kind === 'white') d[i] = w
      else {
        last = (last + 0.02 * w) / 1.02
        d[i] = last * 3.5
      }
    }
    return buf
  }

  /**
   * One flap strike. `pan` is -1..1 (board column position), `seed` gives each
   * cell a stable slight pitch offset so neighbouring modules sound distinct.
   */
  click(pan = 0, seed = 0.5) {
    const ctx = this.ctx
    if (!ctx || !this.master || !this.noise || this.muted || ctx.state !== 'running') return

    const spec = PROFILES[this.profile]
    const now = ctx.currentTime
    // token bucket
    const elapsed = now - this.lastRefill
    this.lastRefill = now
    this.tokens = Math.min(spec.rate * 0.08, this.tokens + elapsed * spec.rate)
    if (this.tokens < 1) return
    this.tokens -= 1

    // micro-delay: never stack two transients on the same sample
    const t = Math.max(now + 0.004, this.nextSlot + rand(0.0015, 0.006))
    if (t - now > 0.09) return // too far behind; drop rather than lag
    this.nextSlot = t

    const pitch = 0.9 + seed * 0.2 + rand(-0.04, 0.04)
    const out = ctx.createGain()
    out.gain.value = spec.gain * rand(0.75, 1)
    const panner = ctx.createStereoPanner()
    panner.pan.value = Math.max(-1, Math.min(1, pan * 0.8))
    out.connect(panner).connect(this.master)

    if (this.profile === 'vesta') this.vestaVoice(ctx, out, t, pitch)
    else this.trainVoice(ctx, out, t, pitch)

    // let GC reclaim once done
    setTimeout(() => panner.disconnect(), 400)
  }

  private burst(ctx: AudioContext, dest: AudioNode, t: number, freq: number, q: number, decay: number, level: number, type: BiquadFilterType = 'bandpass') {
    const src = ctx.createBufferSource()
    src.buffer = this.noise
    const f = ctx.createBiquadFilter()
    f.type = type
    f.frequency.value = freq
    f.Q.value = q
    const g = ctx.createGain()
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(level, t + 0.0007)
    g.gain.exponentialRampToValueAtTime(0.0001, t + decay)
    src.connect(f).connect(g).connect(dest)
    src.start(t, Math.random() * 0.8, decay + 0.02)
  }

  private tone(ctx: AudioContext, dest: AudioNode, t: number, type: OscillatorType, f0: number, f1: number, sweep: number, decay: number, level: number) {
    const o = ctx.createOscillator()
    o.type = type
    o.frequency.setValueAtTime(f0, t)
    o.frequency.exponentialRampToValueAtTime(f1, t + sweep)
    const g = ctx.createGain()
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(level, t + 0.001)
    g.gain.exponentialRampToValueAtTime(0.0001, t + decay)
    o.connect(g).connect(dest)
    o.start(t)
    o.stop(t + decay + 0.02)
  }

  /** Refined, crisp plastic click. */
  private vestaVoice(ctx: AudioContext, out: GainNode, t: number, p: number) {
    this.burst(ctx, out, t, 4200 * p, 0.8, 0.016, 0.9)
    this.burst(ctx, out, t, 9000, 0.5, 0.006, 0.35, 'highpass')
    this.tone(ctx, out, t, 'triangle', 900 * p, 260 * p, 0.012, 0.028, 0.32)
  }

  /** Heavier metallic clatter: thud + clack + ringing partials. */
  private trainVoice(ctx: AudioContext, out: GainNode, t: number, p: number) {
    this.burst(ctx, out, t, 1900 * p, 1.3, 0.035, 0.9)
    this.burst(ctx, out, t + 0.002, 6500 * p, 0.7, 0.012, 0.4)
    this.tone(ctx, out, t, 'sine', 170 * p, 70 * p, 0.03, 0.06, 0.55)
    for (const [f, lvl] of [[1370, 0.05], [2930, 0.035], [4460, 0.025]] as const) {
      this.tone(ctx, out, t, 'sine', f * p, f * p * 0.995, 0.05, 0.07 + Math.random() * 0.03, lvl)
    }
  }

  // ---------------------------------------------------------------- ambience

  private startHum() {
    const ctx = this.ctx
    if (!ctx || !this.master || !this.brown || this.humNodes) return
    const bus = ctx.createGain()
    bus.gain.setValueAtTime(0, ctx.currentTime)
    bus.gain.linearRampToValueAtTime(1, ctx.currentTime + 2.5)
    bus.connect(this.master)

    // Room rumble: brown noise, low-passed
    const rumble = ctx.createBufferSource()
    rumble.buffer = this.brown
    rumble.loop = true
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 220
    const rg = ctx.createGain()
    rg.gain.value = 0.35
    rumble.connect(lp).connect(rg).connect(bus)

    // Crowd murmur: band-passed noise with slow swell
    const murmur = ctx.createBufferSource()
    murmur.buffer = this.brown
    murmur.loop = true
    murmur.playbackRate.value = 3.2
    const bp = ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.value = 520
    bp.Q.value = 0.7
    const mg = ctx.createGain()
    mg.gain.value = 0.09
    const lfo = ctx.createOscillator()
    lfo.frequency.value = 0.07
    const lfoGain = ctx.createGain()
    lfoGain.gain.value = 0.04
    lfo.connect(lfoGain).connect(mg.gain)
    murmur.connect(bp).connect(mg).connect(bus)

    // Electrical mains hum from the board's lamps
    const mains = [60, 120, 180].map((f, i) => {
      const o = ctx.createOscillator()
      o.frequency.value = f
      const g = ctx.createGain()
      g.gain.value = [0.012, 0.007, 0.003][i]
      o.connect(g).connect(bus)
      return o
    })

    const sources = [rumble, murmur, lfo, ...mains]
    sources.forEach((s) => s.start())
    this.humNodes = {
      stop: () => {
        const now = ctx.currentTime
        bus.gain.cancelScheduledValues(now)
        bus.gain.setValueAtTime(bus.gain.value, now)
        bus.gain.linearRampToValueAtTime(0, now + 1)
        sources.forEach((s) => s.stop(now + 1.1))
        setTimeout(() => bus.disconnect(), 1300)
      },
    }
  }

  private stopHum() {
    this.humNodes?.stop()
    this.humNodes = null
  }
}

export const audio = new FlapAudio()
