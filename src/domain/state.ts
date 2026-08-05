import type { BeatGrid } from './beatGrid.ts'
import type { BeatState, NoteIndex } from './constants.ts'
import type { TempoRamp } from './tempoRamp.ts'
import type { MutePattern } from './mutePattern.ts'
import type { SoundName } from './sounds.ts'

export interface DurationConfig {
  active: boolean
  value: number
  unit: 'bars' | 'sec' | 'min'
}

export interface AppState {
  bpm: number
  noteDivision: NoteIndex
  grid: BeatGrid
  sound: SoundName
  volume: number
  running: boolean
  barIndex: number
  elapsedBars: number
  elapsedSec: number
  ramp: TempoRamp
  mute: MutePattern
  duration: DurationConfig
}

export const DEFAULT_STATE: AppState = {
  bpm: 120,
  noteDivision: 0,
  grid: ['accent', 'normal', 'normal', 'normal'],
  sound: 'woodblock',
  volume: 0.5,
  running: false,
  barIndex: 0,
  elapsedBars: 0,
  elapsedSec: 0,
  ramp: { active: false, startBpm: 80, endBpm: 160, increment: 2, perBar: true, maxBpm: 300 },
  mute: { active: false, barsOn: 4, barsOff: 2 },
  duration: { active: false, value: 4, unit: 'bars' },
}
