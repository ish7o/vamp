import type { BeatState } from '../domain/constants.ts'
import type { BeatGrid } from '../domain/beatGrid.ts'
import type { SoundName } from '../domain/sounds.ts'
import { SOUNDS } from '../domain/sounds.ts'
import type { TempoRamp } from '../domain/tempoRamp.ts'
import { nextRampBpm } from '../domain/tempoRamp.ts'
import type { MutePattern } from '../domain/mutePattern.ts'
import { isBarAudible } from '../domain/mutePattern.ts'
import type { DurationConfig } from '../domain/state.ts'

export interface SchedulerCallbacks {
  onBeat: (beatIndex: number, barIndex: number, state: BeatState) => void
  onBar: (barIndex: number) => void
  onBpmChange: (bpm: number) => void
  onStop: () => void
}

const LOOK_AHEAD = 0.2

export class MetronomeClock {
  private ctx: AudioContext | null = null
  private worker: Worker | null = null
  private nextSchedTime = 0

  private _running = false
  private _bpm = 120
  private _perBeat = 1
  private _grid: BeatGrid = []
  private _sound: SoundName = 'woodblock'
  private _volume = 0.5
  private _ramp: TempoRamp | null = null
  private _mute: MutePattern | null = null
  private _duration: DurationConfig | null = null
  private _noiseBuf: AudioBuffer | null = null

  private _beatIndex = 0
  private _barIndex = 0
  private _elapsedSec = 0

  callbacks: SchedulerCallbacks = {
    onBeat: () => {},
    onBar: () => {},
    onBpmChange: () => {},
    onStop: () => {},
  }

  get running() { return this._running }
  get bpm() { return this._bpm }
  get elapsedBars() { return this._barIndex }
  get elapsedSec() { return this._elapsedSec }

  setBpm(n: number) { this._bpm = n }
  setPerBeat(n: number) { this._perBeat = Math.max(1, n) }
  setGrid(g: BeatGrid) { this._grid = g }
  setSound(s: SoundName) { this._sound = s }
  setVolume(v: number) { this._volume = v }
  setRamp(r: TempoRamp | null) { this._ramp = r }
  setMute(m: MutePattern | null) { this._mute = m }
  setDuration(d: DurationConfig | null) { this._duration = d }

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
    this._beatIndex = 0
    this._barIndex = 0
    this._elapsedSec = 0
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
    while (this.nextSchedTime < this.ctx.currentTime + LOOK_AHEAD) {
      this.scheduleNextBeat()
    }
  }

  private scheduleNextBeat() {
    if (!this.ctx) return
    if (this._grid.length === 0) return

    const beatTime = 60 / this._bpm
    const subTime = beatTime / this._perBeat
    const beatIndex = this._beatIndex % this._grid.length
    const blockState = this._grid[beatIndex]
    const isAudible = isBarAudible(this._barIndex, this._mute ?? { active: false, barsOn: 4, barsOff: 2 })

    for (let s = 0; s < this._perBeat; s++) {
      const time = this.nextSchedTime + s * subTime

      // First click of the block plays the block's sound, the rest play default.
      const clickState: BeatState = blockState === 'silent'
        ? 'silent'
        : (s === 0 ? blockState : 'normal')

      if (clickState !== 'silent' && isAudible) {
        this.playClick(time, clickState)
      }

      this.callbacks.onBeat(beatIndex, this._barIndex, blockState)
    }

    this._elapsedSec += beatTime
    this.nextSchedTime += beatTime

    this._beatIndex++
    if (this._beatIndex >= this._grid.length) {
      this._beatIndex = 0
      this.callbacks.onBar(this._barIndex)

      if (this._ramp?.active) {
        const next = nextRampBpm(this._bpm, this._ramp)
        if (next !== this._bpm) {
          this._bpm = next
          this.callbacks.onBpmChange(this._bpm)
        }
      }

      this._barIndex++

      if (this._duration?.active) {
        if (this._duration.unit === 'bars' && this._barIndex >= this._duration.value) {
          this.stop()
          return
        }
        if (this._duration.unit === 'sec' && this._elapsedSec >= this._duration.value) {
          this.stop()
          return
        }
        if (this._duration.unit === 'min' && this._elapsedSec >= this._duration.value * 60) {
          this.stop()
          return
        }
      }
    }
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

    if (cfg.freq !== null) {
      const osc = this.ctx.createOscillator()
      const g = this.ctx.createGain()
      osc.type = 'sine'
      osc.frequency.value = state === 'accent' ? cfg.freq * 1.2 : cfg.freq
      g.gain.setValueAtTime(gain, time)
      g.gain.exponentialRampToValueAtTime(0.001, time + cfg.decay)
      osc.connect(g).connect(this.ctx.destination)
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
      noise.connect(g).connect(this.ctx.destination)
      noise.start(time)
      noise.stop(time + dur)
    }
  }
}
