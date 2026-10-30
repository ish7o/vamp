export interface MutePattern {
  active: boolean
  barsOn: number
  barsOff: number
  /** Instead of alternating, each bar goes silent by chance. */
  random?: boolean
  /** Percent of bars that go silent when `random` is on. */
  chance?: number
}

export const MUTE_DEFAULT: MutePattern = { active: false, barsOn: 4, barsOff: 2 }
export const CHANCE_DEFAULT = 25

export function isBarAudible(barIndex: number, pattern: MutePattern): boolean {
  if (!pattern.active) return true
  const cycle = pattern.barsOn + pattern.barsOff
  const pos = barIndex % cycle
  return pos < pattern.barsOn
}

export function isRandomMute(pattern: MutePattern | null): boolean {
  return Boolean(pattern?.active && pattern.random)
}

/** `roll` is a uniform number in [0, 1); the bar is silent with probability `chance` percent. */
export function randomBarAudible(pattern: MutePattern, roll: number): boolean {
  return roll * 100 >= (pattern.chance ?? CHANCE_DEFAULT)
}

export function validateMute(raw: unknown): MutePattern {
  if (!raw || typeof raw !== 'object') return { ...MUTE_DEFAULT }
  const m = raw as Record<string, unknown>
  const mute: MutePattern = {
    active: Boolean(m.active),
    barsOn: typeof m.barsOn === 'number' && Number.isInteger(m.barsOn) && m.barsOn >= 1 ? m.barsOn : MUTE_DEFAULT.barsOn,
    barsOff: typeof m.barsOff === 'number' && Number.isInteger(m.barsOff) && m.barsOff >= 1 ? m.barsOff : MUTE_DEFAULT.barsOff,
  }
  if (m.random === true) {
    mute.random = true
    mute.chance = typeof m.chance === 'number' && Number.isFinite(m.chance) ? Math.max(5, Math.min(95, Math.round(m.chance))) : CHANCE_DEFAULT
  }
  return mute
}
