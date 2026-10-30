import { clampBpm } from './bpm.ts'

export interface TempoRamp {
  active: boolean
  /** Playback starts here when a ramp is active. */
  startBpm: number
  endBpm: number
  /** BPM change magnitude per step: always positive; direction is derived from start/end. */
  step: number
  /**
   * true: `step` BPM every bar (or every `everyBars` bars when that is above 1).
   * false: `step` BPM per second of playing time.
   */
  perBar: boolean
  /** With `perBar`, step only after this many bars (the speed trainer). Absent or 1 = every bar. */
  everyBars?: number
  maxBpm: number
}

export type RampMode = 'sec' | 'bar' | 'every'

export const RAMP_DEFAULT: TempoRamp = {
  active: false,
  startBpm: 80,
  endBpm: 160,
  step: 1,
  perBar: true,
  maxBpm: 300,
}

export const MAX_EVERY_BARS = 64

export function rampMode(ramp: TempoRamp): RampMode {
  if (!ramp.perBar) return 'sec'
  return (ramp.everyBars ?? 1) > 1 ? 'every' : 'bar'
}

/** Switch the stepping rule, keeping everything else. `everyBars` is remembered while in other modes. */
export function withRampMode(ramp: TempoRamp, mode: RampMode, everyBars = ramp.everyBars ?? 4): TempoRamp {
  const next: TempoRamp = { ...ramp, perBar: mode !== 'sec' }
  if (mode === 'every') next.everyBars = Math.max(2, Math.min(MAX_EVERY_BARS, everyBars))
  else delete next.everyBars
  return next
}

/**
 * Next tempo at a bar boundary. `barSeconds` is how long the bar that just ended
 * lasted; per-second ramps scale the step by it. `barIndex` is the 0-based index of
 * the bar that just ended, used by "every N bars". The result may be fractional.
 */
export function nextRampBpm(current: number, ramp: TempoRamp, barSeconds: number, barIndex = 0): number {
  if (!ramp.active) return current
  const every = ramp.perBar ? Math.max(1, ramp.everyBars ?? 1) : 1
  if (every > 1 && (barIndex + 1) % every !== 0) return current
  const { startBpm, endBpm, step, maxBpm } = ramp
  const direction = endBpm >= startBpm ? 1 : -1
  const delta = ramp.perBar ? step : step * barSeconds
  const next = current + delta * direction
  const clampedToTarget = direction > 0
    ? Math.min(next, endBpm)
    : Math.max(next, endBpm)
  return Math.min(clampedToTarget, maxBpm)
}

/** A ramp enabled with identical start/end BPM cannot move; callers must block it. */
export function isRampBlocked(ramp: TempoRamp): boolean {
  return ramp.active && ramp.startBpm === ramp.endBpm
}

export function validateRamp(raw: unknown): TempoRamp {
  if (!raw || typeof raw !== 'object') return { ...RAMP_DEFAULT }
  const r = raw as Record<string, unknown>
  const ramp: TempoRamp = {
    active: Boolean(r.active),
    startBpm: typeof r.startBpm === 'number' && Number.isFinite(r.startBpm) ? clampBpm(r.startBpm) : RAMP_DEFAULT.startBpm,
    endBpm: typeof r.endBpm === 'number' && Number.isFinite(r.endBpm) ? clampBpm(r.endBpm) : RAMP_DEFAULT.endBpm,
    step: typeof r.step === 'number' && Number.isFinite(r.step) && r.step > 0 ? r.step : RAMP_DEFAULT.step,
    perBar: typeof r.perBar === 'boolean' ? r.perBar : RAMP_DEFAULT.perBar,
    maxBpm: typeof r.maxBpm === 'number' && Number.isFinite(r.maxBpm) ? clampBpm(r.maxBpm) : RAMP_DEFAULT.maxBpm,
  }
  if (ramp.perBar && typeof r.everyBars === 'number' && Number.isInteger(r.everyBars) && r.everyBars >= 2) {
    ramp.everyBars = Math.min(r.everyBars, MAX_EVERY_BARS)
  }
  return ramp
}
