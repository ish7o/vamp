export type BeatState = 'silent' | 'accent' | 'normal' | 'ghost'

export const BEAT_STATES: BeatState[] = ['silent', 'accent', 'normal', 'ghost']

export const NEXT_STATE: Record<BeatState, BeatState> = {
  silent: 'accent',
  accent: 'normal',
  normal: 'ghost',
  ghost: 'silent',
}

export interface NoteDivision {
  /** Full name, used for URL round-trip */
  label: string
  /** Musical glyph shown on the button */
  glyph: string
  /** Number of clicks per block (subdivisions of one beat) */
  perBeat: number
}

export const NOTE_DIVISIONS: NoteDivision[] = [
  { label: 'Quarter', glyph: '♩', perBeat: 1 },
  { label: '8th', glyph: '♪', perBeat: 2 },
  { label: 'Triplet', glyph: '♪3', perBeat: 3 },
  { label: '16th', glyph: '♬', perBeat: 4 },
]

export type NoteIndex = number // index into NOTE_DIVISIONS

export const MIN_BLOCKS = 1
export const MAX_BLOCKS = 16
