import { BPM_MAX, clampBpm } from './bpm.ts'

/** What the ramp does once it has reached its goal. */
export type RampThen = 'stay' | 'stop' | 'repeat'

/** Moves the tempo from wherever the Deck is when Play is pressed towards its goal. */
export interface TempoRamp {
  active: boolean
  /** BPM per step, always positive; the direction comes from the Deck tempo vs the goal. */
  step: number
  unit: 'bars' | 'sec'
  /** bars: step after every `every` bars. sec: `step` BPM per `every` seconds, applied at bar ends. */
  every: number
  targetBpm: number
  /** No limit: the goal is the maximum tempo and `targetBpm` is ignored. */
  toMax: boolean
  /** stay: keep the goal tempo. stop: stop after a bar there. repeat: run back to the start and again. */
  then: RampThen
}

export type RampUnit = TempoRamp['unit']

/** Where one run is: the tempo it started from and whether it is on the way back. */
export interface RampRun {
  from: number
  back: boolean
}

export const RAMP_DEFAULT: TempoRamp = { active: false, step: 2, unit: 'bars', every: 4, targetBpm: 140, toMax: false, then: 'stay' }

export const STEP_MIN = 1
export const STEP_MAX = 20
export const EVERY_MAX: Record<RampUnit, number> = { bars: 64, sec: 60 }

const THENS: readonly RampThen[] = ['stay', 'stop', 'repeat']

export const rampGoal = (ramp: TempoRamp) => (ramp.toMax ? BPM_MAX : ramp.targetBpm)

/** With no limit there is nothing to stop at or turn around from. */
export const rampThen = (ramp: TempoRamp): RampThen => (ramp.toMax ? 'stay' : ramp.then)

export const startRun = (from: number): RampRun => ({ from, back: false })

/**
 * Next tempo at a bar boundary. `barSeconds` is how long the bar that just ended
 * lasted; `barIndex` is its 0-based index. The tempo may be fractional. `stop` is true
 * when the run is over: a whole bar has been played at the goal and the ramp stops there.
 */
export function nextRamp(
  bpm: number,
  ramp: TempoRamp,
  run: RampRun,
  barSeconds: number,
  barIndex = 0,
): { bpm: number; run: RampRun; stop: boolean } {
  const goal = rampGoal(ramp)
  if (!ramp.active || run.from === goal) return { bpm, run, stop: false }
  const then = rampThen(ramp)
  let back = run.back
  let target = back ? run.from : goal
  if (bpm === target) {
    if (then === 'stop') return { bpm, run, stop: true }
    if (then !== 'repeat') return { bpm, run, stop: false }
    back = !back
    target = back ? run.from : goal
  }
  const turned = { from: run.from, back }
  let delta: number
  if (ramp.unit === 'bars') {
    if ((barIndex + 1) % ramp.every !== 0) return { bpm, run: turned, stop: false }
    delta = ramp.step
  } else {
    delta = (ramp.step * barSeconds) / ramp.every
  }
  const direction = target > bpm ? 1 : -1
  const next = bpm + delta * direction
  return { bpm: direction > 0 ? Math.min(next, target) : Math.max(next, target), run: turned, stop: false }
}

/** Seconds from the start tempo to the goal, once; null without a goal to reach. */
export function rampDuration(from: number, ramp: TempoRamp, beatsPerBar: number): number | null {
  const goal = rampGoal(ramp)
  if (ramp.toMax || from === goal) return null
  const once: TempoRamp = { ...ramp, active: true, then: 'stay' }
  let bpm = from
  let run = startRun(from)
  let seconds = 0
  for (let bar = 0; bar < 20000; bar++) {
    const barSeconds = (beatsPerBar * 60) / bpm
    seconds += barSeconds
    const r = nextRamp(bpm, once, run, barSeconds, bar)
    bpm = r.bpm
    run = r.run
    if (bpm === goal) return seconds
  }
  return null
}

function everyText(ramp: TempoRamp): string {
  const n = ramp.every
  if (ramp.unit === 'bars') return n === 1 ? 'every bar' : `every ${n} bars`
  return n === 1 ? 'every second' : `every ${n} seconds`
}

function timeText(seconds: number): string {
  const s = Math.max(5, Math.round(seconds / 5) * 5)
  if (s < 60) return `${s} s`
  const m = Math.floor(s / 60)
  return s % 60 === 0 ? `${m} min` : `${m} min ${s % 60} s`
}

const sign = (ramp: TempoRamp, fromBpm: number) => (rampGoal(ramp) >= fromBpm ? '+' : '−')

/** "From 100 to 140 BPM: +2 BPM every 4 bars. About 2 min." */
export function rampSentence(ramp: TempoRamp, fromBpm: number, beatsPerBar: number): string {
  const goal = rampGoal(ramp)
  if (fromBpm === goal) return `The Deck is already at ${fromBpm} BPM, so the tempo will not move.`
  const pace = `${sign(ramp, fromBpm)}${ramp.step} BPM ${everyText(ramp)}`
  if (ramp.toMax) return `From ${fromBpm} BPM: ${pace}, up to ${BPM_MAX} if you let it.`
  const seconds = rampDuration(fromBpm, ramp, beatsPerBar)
  const time = seconds === null ? '' : ` About ${timeText(seconds)}${ramp.then === 'repeat' ? ' each way' : ''}.`
  const tail = { stay: '', stop: ' Then it stops.', repeat: ' Then back to the start tempo, over and over.' }[ramp.then]
  return `From ${fromBpm} to ${goal} BPM: ${pace}.${time}${tail}`
}

/** "+2 BPM every 4 bars, to 140" */
export function rampSummary(ramp: TempoRamp, fromBpm: number): string {
  const goal = ramp.toMax ? 'no limit' : `to ${ramp.targetBpm}`
  const tail = { stay: '', stop: ', then stop', repeat: ', back and forth' }[rampThen(ramp)]
  return `${sign(ramp, fromBpm)}${ramp.step} BPM ${everyText(ramp)}, ${goal}${tail}`
}

export function validateRamp(raw: unknown): TempoRamp {
  if (!raw || typeof raw !== 'object') return { ...RAMP_DEFAULT }
  const r = raw as Record<string, unknown>
  const unit: RampUnit = r.unit === 'sec' ? 'sec' : 'bars'
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null)
  const step = num(r.step)
  const every = num(r.every)
  const target = num(r.targetBpm)
  return {
    active: Boolean(r.active),
    step: step === null ? RAMP_DEFAULT.step : Math.max(STEP_MIN, Math.min(STEP_MAX, Math.round(step))),
    unit,
    every: every === null ? RAMP_DEFAULT.every : Math.max(1, Math.min(EVERY_MAX[unit], Math.round(every))),
    targetBpm: target === null ? RAMP_DEFAULT.targetBpm : clampBpm(target),
    toMax: r.toMax === true,
    then: THENS.find((t) => t === r.then) ?? 'stay',
  }
}
