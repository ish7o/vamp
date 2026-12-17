import type { BeatState } from '../domain/constants.ts'
import type { BeatGrid } from '../domain/beatGrid.ts'
import type { SoundName } from '../domain/sounds.ts'
import { SOUNDS } from '../domain/sounds.ts'
import type { RampRun, TempoRamp } from '../domain/tempoRamp.ts'
import { nextRamp, startRun } from '../domain/tempoRamp.ts'
import type { MutePattern } from '../domain/mutePattern.ts'
import { isBarAudible, isRandomMute, randomBarAudible } from '../domain/mutePattern.ts'
import type { SubdivisionLadder } from '../domain/subdivisionLadder.ts'
import { ladderClicks } from '../domain/subdivisionLadder.ts'
import type { DurationConfig } from '../domain/state.ts'

export interface SchedulerCallbacks {
  /** `barIndex` is -1 while the count-in plays; `ladder` is the clicks per beat the subdivision ladder gave this bar, else null. */
  onBeat: (beatIndex: number, subIndex: number, barIndex: number, state: BeatState, ladder: number | null) => void
  onBar: (barIndex: number) => void
  onBpmChange: (bpm: number) => void
  onStop: () => void
  /** The duration limit ran out (fires right after onStop; a manual stop does not fire it). */
  onFinish: () => void
}

const LOOK_AHEAD = 0.2

export class MetronomeClock {
  private ctx: AudioContext | null = null
  private worker: Worker | null = null
  private nextSchedTime = 0

  private _running = false
  private _bpm = 120
  private _grid: BeatGrid = []
  private _sound: SoundName = 'woodblock'
  private _volume = 0.5
  private _ramp: TempoRamp | null = null
  private _rampRun: RampRun = startRun(120)
  private _mute: MutePattern | null = null
  private _ladder: SubdivisionLadder | null = null
  private _duration: DurationConfig | null = null
  private _noiseBuf: AudioBuffer | null = null

  private _countInBars = 0
  private _countInLeft = 0
  private _randomAudible = true

  private _reportedBpm = 120
  private _beatIndex = 0
  private _barIndex = 0
  private _elapsedSec = 0

  callbacks: SchedulerCallbacks = {
    onBeat: () => {},
    onBar: () => {},
    onBpmChange: () => {},
    onStop: () => {},
    onFinish: () => {},
  }

  get running() { return this._running }
  get bpm() { return this._bpm }
  get elapsedBars() { return this._barIndex }
  get elapsedSec() { return this._elapsedSec }
  /** True while a back-and-forth ramp is on its way back to the tempo it started from. */
  get rampBack() { return this._rampRun.back }

  /**
   * Ramps keep a fractional tempo inside the clock; callers only know the rounded
   * value, so an unchanged rounded value must not clobber the fraction.
   */
  setBpm(n: number) { if (Math.round(this._bpm) !== n) this._bpm = n }
  setGrid(g: BeatGrid) { this._grid = g }
  setSound(s: SoundName) { this._sound = s }
  setVolume(v: number) { this._volume = Math.max(0, Math.min(1, v)) }
  setRamp(r: TempoRamp | null) { this._ramp = r }
  setMute(m: MutePattern | null) { this._mute = m }
  setLadder(l: SubdivisionLadder | null) { this._ladder = l }
  setDuration(d: DurationConfig | null) { this._duration = d }
  /** Bars of clicks played before bar 1; they count as no bar, no time, and ignore gap click and ramp. */
  setCountIn(bars: number) { this._countInBars = Math.max(0, Math.min(2, Math.round(bars) || 0)) }

  /** Create + resume AudioContext once, synchronously, inside a user gesture. */
  ensure(ctx: AudioContext) {
    if (this.ctx) return
    this.ctx = ctx
    this._noiseBuf = this.makeNoiseBuffer(ctx)
    // iOS needs sync resume inside the gesture
    if (ctx.state === 'suspended') ctx.resume()
  }

  start() {
    if (this._running || !this.ctx) return
    this._running = true
    this._bpm = Math.round(this._bpm)
    this._reportedBpm = this._bpm
    this._rampRun = startRun(this._bpm)
    this._beatIndex = 0
    this._barIndex = 0
    this._elapsedSec = 0
    this._countInLeft = this._countInBars * this._grid.length
    this._randomAudible = true
    this.nextSchedTime = this.ctx.currentTime
    // Schedule first batch synchronously (iOS: must happen inside user gesture)
    this.scheduleNextBeats()
    this.startWorker()
  }

  stop() {
    this._running = false
    this.stopWorker()
    this.callbacks.onStop()
  }

  /** Call when returning from background */
  resume() {
    if (this.ctx?.state === 'suspended') this.ctx.resume()
  }

  /**
   * The look-ahead loop lives in a Web Worker. Main-thread timers and
   * requestAnimationFrame are throttled/paused in background tabs, which
   * starves the look-ahead queue and causes drift or silence. Worker timers
   * keep firing so beats stay scheduled ahead of ctx.currentTime.
   */
  private startWorker() {
    if (this.worker) {
      this.worker.postMessage('start')
      return
    }
    this.worker = new Worker(new URL('./scheduler-worker.ts', import.meta.url), { type: 'module' })
    this.worker.onmessage = (e: MessageEvent) => {
      if (e.data === 'tick') this.scheduleNextBeats()
    }
    this.worker.postMessage('start')
  }

  private stopWorker() {
    this.worker?.postMessage('stop')
  }

  /** Schedule all beats within the look-ahead window */
  private scheduleNextBeats() {
    if (!this.ctx) return
    while (this._running && this.nextSchedTime < this.ctx.currentTime + LOOK_AHEAD) {
      this.scheduleNextBeat()
    }
  }

  private scheduleNextBeat() {
    if (!this.ctx) return
    if (this._grid.length === 0) return

    const beatTime = 60 / this._bpm
    const beatIndex = this._beatIndex % this._grid.length
    const beat = this._grid[beatIndex]
    const counting = this._countInLeft > 0
    // The ladder replaces every beat's click count (and its muted clicks) for the bar; the count-in plays the bar as it is.
    const ladder = !counting && this._ladder?.active ? ladderClicks(this._ladder, this._barIndex) : null
    const subCount = ladder ?? beat.clicks.length
    const subTime = beatTime / subCount
    // Random gap click: one coin flip per bar, taken at its first beat.
    if (!counting && beatIndex === 0 && isRandomMute(this._mute)) {
      this._randomAudible = randomBarAudible(this._mute!, Math.random())
    }
    const isAudible = counting
      ? true
      : isRandomMute(this._mute)
        ? this._randomAudible
        : isBarAudible(this._barIndex, this._mute ?? { active: false, barsOn: 4, barsOff: 2 })

    for (let s = 0; s < subCount; s++) {
      const time = this.nextSchedTime + s * subTime

      // First click of the beat plays the beat's sound, the rest play default.
      const clickState: BeatState = (beat.state === 'silent' || (ladder === null && !beat.clicks[s]))
        ? 'silent'
        : (s === 0 ? beat.state : 'normal')

      if (clickState !== 'silent' && isAudible) {
        this.playClick(time, clickState)
      }

      const delayMs = Math.max(0, (time - this.ctx.currentTime) * 1000)
      setTimeout(() => {
        if (this._running) {
          this.callbacks.onBeat(beatIndex, s, counting ? -1 : this._barIndex, clickState, ladder)
        }
      }, delayMs)
    }

    if (counting) {
      this.nextSchedTime += beatTime
      this._beatIndex++
      this._countInLeft--
      // bar 1 always starts on beat 1, even if the bar was edited during the count-in
      this._beatIndex = this._countInLeft === 0 ? 0 : this._beatIndex % this._grid.length
      return
    }

    this._elapsedSec += beatTime
    this.nextSchedTime += beatTime

    this._beatIndex++
    if (this._beatIndex >= this._grid.length) {
      this._beatIndex = 0
      this.callbacks.onBar(this._barIndex)

      if (this._ramp?.active) {
        const step = nextRamp(this._bpm, this._ramp, this._rampRun, this._grid.length * beatTime, this._barIndex)
        this._rampRun = step.run
        if (step.stop) {
          this.stop()
          return
        }
        if (step.bpm !== this._bpm) {
          this._bpm = step.bpm
          const shown = Math.round(step.bpm)
          if (shown !== this._reportedBpm) {
            this._reportedBpm = shown
            this.callbacks.onBpmChange(shown)
          }
        }
      }

      this._barIndex++

      if (this._duration?.active) {
        if (this._duration.unit === 'bars' && this._barIndex >= this._duration.value) {
          this.finish()
          return
        }
        if (this._duration.unit === 'sec' && this._elapsedSec >= this._duration.value) {
          this.finish()
          return
        }
        if (this._duration.unit === 'min' && this._elapsedSec >= this._duration.value * 60) {
          this.finish()
          return
        }
      }
    }
  }

  /** Duration limit reached: stop like a normal stop, then tell the app it ran out. */
  private finish() {
    this.stop()
    this.callbacks.onFinish()
  }

  private makeNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const len = ctx.sampleRate * 0.2
    const buf = ctx.createBuffer(1, len, ctx.sampleRate)
    const data = buf.getChannelData(0)
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.15))
    }
    return buf
  }

  private playClick(time: number, state: BeatState) {
    if (!this.ctx || !this._noiseBuf) return
    const cfg = SOUNDS.find(s => s.name === this._sound) ?? SOUNDS[0]
    const gain = this._volume * (state === 'accent' ? 1.0 : state === 'normal' ? 0.7 : 0.4)

    const outputNode = this.ctx.destination

    if (cfg.freq !== null) {
      const osc = this.ctx.createOscillator()
      const g = this.ctx.createGain()
      osc.type = 'sine'
      osc.frequency.value = state === 'accent' ? cfg.freq * 1.2 : cfg.freq
      g.gain.setValueAtTime(gain, time)
      g.gain.exponentialRampToValueAtTime(0.001, time + cfg.decay)
      osc.connect(g).connect(outputNode)
      osc.start(time)
      osc.stop(time + cfg.decay)
    }

    if (cfg.noiseFreq > 0) {
      const noise = this.ctx.createBufferSource()
      noise.buffer = this._noiseBuf
      const g = this.ctx.createGain()
      const dur = cfg.decay
      g.gain.setValueAtTime(gain * 0.3, time)
      g.gain.exponentialRampToValueAtTime(0.001, time + dur)
      noise.connect(g).connect(outputNode)
      noise.start(time)
      noise.stop(time + dur)
    }
  }
}
