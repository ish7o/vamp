export interface TempoRamp {
  active: boolean
  /** Playback starts here when a ramp is active. */
  startBpm: number
  endBpm: number
  /** BPM change magnitude per step — always positive; direction is derived from start/end. */
  step: number
  /** true: `step` BPM every bar. false: `step` BPM per second of playing time. */
  perBar: boolean
  maxBpm: number
}

export const RAMP_DEFAULT: TempoRamp = {
  active: false,
  startBpm: 80,
  endBpm: 160,
  step: 1,
  perBar: true,
  maxBpm: 300,
}

/**
 * Next tempo at a bar boundary. `barSeconds` is how long the bar that just ended
 * lasted; per-second ramps scale the step by it. The result may be fractional.
 */
export function nextRampBpm(current: number, ramp: TempoRamp, barSeconds: number): number {
  if (!ramp.active) return current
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
