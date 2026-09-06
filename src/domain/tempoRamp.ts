export interface TempoRamp {
  active: boolean
  startBpm: number
  endBpm: number
  /** BPM change magnitude per step — always positive; direction is derived from start/end. */
  step: number
  /** Whether the step applies per bar or per second */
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

export function nextRampBpm(current: number, ramp: TempoRamp): number {
  if (!ramp.active) return current
  const { startBpm, endBpm, step, maxBpm } = ramp
  const direction = endBpm >= startBpm ? 1 : -1
  const next = current + step * direction
  const clampedToTarget = direction > 0
    ? Math.min(next, endBpm)
    : Math.max(next, endBpm)
  return Math.min(clampedToTarget, maxBpm)
}

/** A ramp enabled with identical start/end BPM cannot move; callers must block it. */
export function isRampBlocked(ramp: TempoRamp): boolean {
  return ramp.active && ramp.startBpm === ramp.endBpm
}