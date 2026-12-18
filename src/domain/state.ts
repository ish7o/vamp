import type { BeatGrid } from './beatGrid.ts'
import { createGrid } from './beatGrid.ts'
import { DEFAULT_LIBRARY } from './library.ts'
import type { TempoRamp } from './tempoRamp.ts'
import { RAMP_DEFAULT } from './tempoRamp.ts'
import type { MutePattern } from './mutePattern.ts'
import { MUTE_DEFAULT } from './mutePattern.ts'
import type { SubdivisionLadder } from './subdivisionLadder.ts'
import { LADDER_DEFAULT } from './subdivisionLadder.ts'
import type { SoundName } from './sounds.ts'
import type { DurationConfig } from './duration.ts'
import { DURATION_DEFAULT } from './duration.ts'
import type { MeterPreset } from './timeSignatures.ts'
import { DEFAULT_PRESETS, clonePresets } from './timeSignatures.ts'

export type { DurationConfig } from './duration.ts'

export type Theme = 'dark' | 'light' | 'auto'
/** The colour set: the original amber, or one of the Wada themes (dark only). */
export const PALETTES = ['original', 'stage', 'pop', 'velvet', 'slate'] as const
export type Palette = (typeof PALETTES)[number]
/** Bars of clicks played before bar 1. */
export type CountIn = 0 | 1 | 2

export interface AppState {
  /** Beats (the big dots) per minute. Time signature and pattern never change it. */
  bpm: number
  grid: BeatGrid
  /** Preset last tapped; only used to label the bar ("6/8"). Never a control. */
  meterName: string | null
  /** The Deck's preset chips, 0 to 8, edited in Settings. */
  presets: MeterPreset[]
  sound: SoundName
  volume: number
  wakeLock: boolean
  running: boolean
  barIndex: number
  elapsedBars: number
  elapsedSec: number
  ramp: TempoRamp
  mute: MutePattern
  ladder: SubdivisionLadder
  duration: DurationConfig
  /** When the duration limit ends, load the next song and keep going. */
  autoAdvance: boolean
  countIn: CountIn
  theme: Theme
  palette: Palette
  largeType: boolean
  /** Mirror the horizontal order of paired controls. */
  leftHanded: boolean
  /** Flash the screen on every beat. */
  flash: boolean
  /** After a ramp run, offer to save the tempo it reached as the loaded song's best. */
  offerBest: boolean
  /** Album being browsed/cued; null = the loose songs. */
  activeAlbumId: string | null
  /** Song last loaded onto the deck; null when the deck is not tied to a song. */
  activeSongId: string | null
}

export const DEFAULT_STATE: AppState = {
  bpm: 120,
  grid: createGrid(4),
  meterName: '4/4',
  presets: clonePresets(DEFAULT_PRESETS),
  sound: 'woodblock',
  volume: 0.5,
  wakeLock: false,
  running: false,
  barIndex: 0,
  elapsedBars: 0,
  elapsedSec: 0,
  ramp: { ...RAMP_DEFAULT },
  mute: { ...MUTE_DEFAULT },
  ladder: { ...LADDER_DEFAULT },
  duration: { ...DURATION_DEFAULT },
  autoAdvance: false,
  countIn: 0,
  theme: 'dark',
  palette: 'original',
  largeType: false,
  leftHanded: false,
  flash: false,
  offerBest: true,
  activeAlbumId: DEFAULT_LIBRARY.albums[0]?.id ?? null,
  activeSongId: null,
}
