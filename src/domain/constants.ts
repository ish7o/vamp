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
  /** Hidden behind the overflow picker instead of a primary one-tap button */
  complex?: boolean
}

export const NOTE_DIVISIONS: NoteDivision[] = [
  { label: 'Quarter', glyph: '♩', perBeat: 1 },
  { label: '8th', glyph: '♪', perBeat: 2 },
  { label: 'Triplet', glyph: '♪3', perBeat: 3 },
  { label: '16th', glyph: '♬', perBeat: 4 },
  // Complex subdivisions: perBeat is a placeholder tuplet-style count for now
  // (a true dotted-eighth pulse would not divide a quarter-note beat evenly).
  { label: 'Dotted 8th', glyph: 'D8', perBeat: 6, complex: true },
  { label: 'Dotted 16th', glyph: 'D16', perBeat: 12, complex: true },
  { label: 'Quintuplet', glyph: '5', perBeat: 5, complex: true },
  { label: 'Septuplet', glyph: '7', perBeat: 7, complex: true },
]

/** First N divisions render as one-tap primary buttons. */
export const PRIMARY_DIVISION_COUNT = 4

export const COMPLEX_DIVISIONS: NoteDivision[] = NOTE_DIVISIONS.filter((d) => d.complex)

export type NoteIndex = number // index into NOTE_DIVISIONS

export const MIN_BLOCKS = 1
export const MAX_BLOCKS = 16
export const MIN_CLICKS = 1
export const MAX_CLICKS = 16
