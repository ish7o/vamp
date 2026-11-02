export type BeatState = 'silent' | 'accent' | 'normal' | 'ghost'

export const BEAT_STATES: BeatState[] = ['silent', 'accent', 'normal', 'ghost']

export const NEXT_STATE: Record<BeatState, BeatState> = {
  silent: 'accent',
  accent: 'normal',
  normal: 'ghost',
  ghost: 'silent',
}

export const MIN_BLOCKS = 1
export const MAX_BLOCKS = 16
export const MIN_CLICKS = 1
export const MAX_CLICKS = 13
