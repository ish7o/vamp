export interface MutePattern {
  active: boolean
  barsOn: number
  barsOff: number
}

export const MUTE_DEFAULT: MutePattern = { active: false, barsOn: 4, barsOff: 2 }

export function isBarAudible(barIndex: number, pattern: MutePattern): boolean {
  if (!pattern.active) return true
  const cycle = pattern.barsOn + pattern.barsOff
  const pos = barIndex % cycle
  return pos < pattern.barsOn
}
