import type { BeatGrid } from './beatGrid.ts'
import type { Pulse } from './timeSignatures.ts'
import { DEFAULT_PULSE } from './timeSignatures.ts'
import { createGrid } from './beatGrid.ts'
import { DEFAULT_LIBRARY } from './library.ts'
import type { TempoRamp } from './tempoRamp.ts'
import type { MutePattern } from './mutePattern.ts'
import type { SoundName } from './sounds.ts'
import type { DurationConfig } from './duration.ts'

export type { DurationConfig } from './duration.ts'

export interface AppState {
  bpm: number
  grid: BeatGrid
  pulse: Pulse
  sound: SoundName
  volume: number
  pan: 'left' | 'center' | 'right'
  wakeLock: boolean
  running: boolean
  barIndex: number
  elapsedBars: number
  elapsedSec: number
  ramp: TempoRamp
  mute: MutePattern
  duration: DurationConfig
  /** Album being browsed/cued; null = the loose songs. */
  activeAlbumId: string | null
  /** Song last loaded onto the deck; null when the deck is not tied to a song. */
  activeSongId: string | null
}

export const DEFAULT_STATE: AppState = {
  bpm: 120,
  grid: createGrid(4),
  pulse: { ...DEFAULT_PULSE },
  sound: 'woodblock',
  volume: 0.5,
  pan: 'center',
  wakeLock: false,
  running: false,
  barIndex: 0,
  elapsedBars: 0,
  elapsedSec: 0,
  ramp: { active: false, startBpm: 80, endBpm: 160, step: 1, perBar: true, maxBpm: 300 },
  mute: { active: false, barsOn: 4, barsOff: 2 },
  duration: { active: false, value: 4, unit: 'bars' },
  activeAlbumId: DEFAULT_LIBRARY.albums[0]?.id ?? null,
  activeSongId: null,
}
