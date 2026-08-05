export interface TempoRamp {
  active: boolean
  startBpm: number
  endBpm: number
  /** BPM change per step */
  increment: number
  /** Whether step is per-bar or per-second */
  perBar: boolean
  maxBpm: number
}

export const RAMP_DEFAULT: TempoRamp = {
  active: false,
  startBpm: 80,
  endBpm: 160,
  increment: 2,
  perBar: true,
  maxBpm: 300,
}

export function nextRampBpm(current: number, ramp: TempoRamp): number {
  if (!ramp.active) return current
  const target = current < ramp.endBpm
    ? current + ramp.increment
    : current - ramp.increment
  if (ramp.increment > 0 && target > ramp.endBpm) return ramp.endBpm
  if (ramp.increment < 0 && target < ramp.endBpm) return ramp.endBpm
  return Math.min(target, ramp.maxBpm)
}
