import type { TempoRamp } from './tempoRamp.ts'
import { validateRamp } from './tempoRamp.ts'
import type { MutePattern } from './mutePattern.ts'
import { validateMute } from './mutePattern.ts'
import type { SubdivisionLadder } from './subdivisionLadder.ts'
import { validateLadder } from './subdivisionLadder.ts'
import type { DurationConfig } from './duration.ts'
import { validateDuration } from './duration.ts'

/** Everything the Practice tab edits. Saved with a song. */
export interface Practice {
  ramp: TempoRamp
  mute: MutePattern
  ladder: SubdivisionLadder
  duration: DurationConfig
  /** When the duration limit ends, move on to the next song. */
  autoAdvance: boolean
}

export function clonePractice(p: Practice): Practice {
  return { ramp: { ...p.ramp }, mute: { ...p.mute }, ladder: { ...p.ladder }, duration: { ...p.duration }, autoAdvance: p.autoAdvance }
}

/** Null when `raw` carries no practice settings at all. */
export function validatePractice(raw: unknown): Practice | null {
  if (!raw || typeof raw !== 'object') return null
  const o = raw as Record<string, unknown>
  return {
    ramp: validateRamp(o.ramp),
    mute: validateMute(o.mute),
    ladder: validateLadder(o.ladder),
    duration: validateDuration(o.duration),
    autoAdvance: o.autoAdvance === true,
  }
}

/** Stable text for comparing two practice setups (key order fixed by clonePractice). */
export function practiceKey(p: Practice): string {
  return JSON.stringify(clonePractice(p))
}
