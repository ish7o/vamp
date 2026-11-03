import { clampBpm } from './bpm.ts'

/** Moves the tempo from wherever the Deck is when Play is pressed towards `targetBpm`. */
export interface TempoRamp {
  active: boolean
  /** BPM per step, always positive; the direction comes from the Deck tempo vs the target. */
  step: number
  unit: 'bars' | 'sec'
  /** bars: step after every `every` bars. sec: `step` BPM per `every` seconds, applied at bar ends. */
  every: number
  targetBpm: number
}

export type RampUnit = TempoRamp['unit']

export const RAMP_DEFAULT: TempoRamp = { active: false, step: 2, unit: 'bars', every: 4, targetBpm: 140 }

export const STEP_MIN = 0.5
export const STEP_MAX = 20
export const EVERY_MAX: Record<RampUnit, number> = { bars: 64, sec: 60 }

/**
 * Next tempo at a bar boundary. `barSeconds` is how long the bar that just ended
 * lasted; `barIndex` is its 0-based index. The result may be fractional.
 */
export function nextRampBpm(current: number, ramp: TempoRamp, barSeconds: number, barIndex = 0): number {
  if (!ramp.active || current === ramp.targetBpm) return current
  const direction = ramp.targetBpm > current ? 1 : -1
  let delta: number
  if (ramp.unit === 'bars') {
    if ((barIndex + 1) % ramp.every !== 0) return current
    delta = ramp.step
  } else {
    delta = (ramp.step * barSeconds) / ramp.every
  }
  const next = current + delta * direction
  return direction > 0 ? Math.min(next, ramp.targetBpm) : Math.max(next, ramp.targetBpm)
}

function everyText(ramp: TempoRamp): string {
  const n = ramp.every
  if (ramp.unit === 'bars') return n === 1 ? 'every bar' : `every ${n} bars`
  return n === 1 ? 'every second' : `every ${n} seconds`
}

const sign = (ramp: TempoRamp, fromBpm: number) => (ramp.targetBpm >= fromBpm ? '+' : '−')

/** "From 100 to 140 BPM: +2 BPM every 4 bars." */
export function rampSentence(ramp: TempoRamp, fromBpm: number): string {
  if (fromBpm === ramp.targetBpm) return `The Deck is already at ${fromBpm} BPM, so the tempo will not move.`
  return `From ${fromBpm} to ${ramp.targetBpm} BPM: ${sign(ramp, fromBpm)}${ramp.step} BPM ${everyText(ramp)}.`
}

/** "+2 BPM every 4 bars, to 140" */
export function rampSummary(ramp: TempoRamp, fromBpm: number): string {
  return `${sign(ramp, fromBpm)}${ramp.step} BPM ${everyText(ramp)}, to ${ramp.targetBpm}`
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
    step: step === null ? RAMP_DEFAULT.step : Math.max(STEP_MIN, Math.min(STEP_MAX, step)),
    unit,
    every: every === null ? RAMP_DEFAULT.every : Math.max(1, Math.min(EVERY_MAX[unit], Math.round(every))),
    targetBpm: target === null ? RAMP_DEFAULT.targetBpm : clampBpm(target),
  }
}
