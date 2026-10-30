import { getContext, setContext } from 'svelte'
import type { AppState, CountIn, Theme } from '../domain/state.ts'
import type { BeatState } from '../domain/constants.ts'
import type { AccentStyle, ClickMacro } from '../domain/beatGrid.ts'
import type { MeterPreset } from '../domain/timeSignatures.ts'
import type { DurationConfig } from '../domain/duration.ts'
import type { MutePattern } from '../domain/mutePattern.ts'
import type { TempoRamp } from '../domain/tempoRamp.ts'
import type { Album, Library, Song, SongDestination } from '../domain/library.ts'
import type { SoundName } from '../domain/sounds.ts'
import type { SharedPayload } from '../storage/share.ts'

export type Tab = 'deck' | 'bar' | 'practice' | 'library' | 'settings'

/** Dialogs are only for naming, delete confirmation and pasting/showing text. */
export interface DialogSpec {
  kind: 'name' | 'confirm' | 'text'
  title: string
  label?: string
  value?: string
  readonly?: boolean
  confirmLabel: string
  danger?: boolean
  onSubmit: (value: string) => void
}

export interface ToastSpec {
  message: string
  undo?: () => void
}

/** Transient screen state (not saved). */
export interface Ui {
  tab: Tab
  /** Beat being edited; null = all beats. */
  selectedBeat: number | null
  currentBeat: number
  currentSub: number
  /** The count-in is playing. */
  countingIn: boolean
  flashTick: number
  flashAccent: boolean
  /** Library tab: an album is open (otherwise the album list shows). */
  libraryAlbum: boolean
  toast: ToastSpec | null
  banner: string | null
  dialog: DialogSpec | null
  shared: SharedPayload | null
  /** Result of the last tap-tempo run, shown briefly. */
  tapBpm: number | null
}

/** Pending practice edits; they reach the engine only on Apply. */
export interface Draft {
  ramp: TempoRamp
  mute: MutePattern
  duration: DurationConfig
  autoAdvance: boolean
}

export interface StatusLine {
  barNumber: number | null
  remaining: string | null
  ramp: string | null
}

/** Values derived from the state; read inside templates so they stay reactive. */
export interface View {
  library: Library
  albums: Album[]
  cueAlbumName: string
  cueIndex: number
  cueTotal: number
  current: Song | null
  cuePrev: Song | null
  cueNext: Song | null
  browsedAlbumId: string | null
  browsedSongs: Song[]
  /** Selected beat, or null for all beats (already clamped to the bar). */
  scope: number | null
  label: string
  uniformClicks: number | null
  uniformState: BeatState | null
  groups: number[]
  groupsText: string
  accentStyle: AccentStyle | 'custom'
  modified: boolean
  italian: string
  status: StatusLine
  rampBlocked: boolean
  applied: boolean
  draftDirty: boolean
}

export interface Actions {
  togglePlay: () => void
  setTab: (tab: Tab) => void
  // tempo
  nudge: (delta: number) => void
  setBpm: (bpm: number) => void
  half: () => void
  double: () => void
  tap: () => void
  // bar
  selectBeat: (index: number | null) => void
  prependBeat: () => void
  addBeat: () => void
  removeFirstBeat: () => void
  removeLastBeat: () => void
  applyPreset: (preset: MeterPreset) => void
  setBeatState: (state: BeatState) => void
  stepClicks: (delta: number) => void
  toggleClick: (index: number) => void
  applyMacro: (macro: ClickMacro) => void
  setAccentStyle: (style: AccentStyle) => void
  setGroups: (groups: number[]) => void
  copyClicksToAll: () => void
  setCountIn: (n: CountIn) => void
  // practice
  applyDraft: () => void
  revertDraft: () => void
  // songs and albums
  loadSong: (song: Song, albumId: string | null) => void
  cue: (delta: number) => void
  openAlbum: (albumId: string | null) => void
  closeAlbum: () => void
  loadAlbum: (albumId: string | null) => void
  newAlbum: () => void
  renameAlbumTo: (album: Album, name: string) => void
  deleteAlbum: (album: Album) => void
  shareAlbum: (album: Album) => void
  saveSong: () => void
  saveSongAsNew: () => void
  updateSong: () => void
  revertSong: () => void
  renameSong: (song: Song) => void
  moveSongBy: (song: Song, delta: -1 | 1) => void
  moveSongTo: (song: Song, albumId: string | null) => void
  deleteSong: (song: Song) => void
  shareSong: (song: Song) => void
  acceptShared: (destination: SongDestination) => void
  loadSharedOnly: () => void
  dismissShared: () => void
  // settings
  setSound: (sound: SoundName) => void
  setPan: (pan: 'left' | 'center' | 'right') => void
  setVolume: (volume: number) => void
  toggleWake: () => void
  setFlash: (on: boolean) => void
  setTheme: (theme: Theme) => void
  setLargeType: (on: boolean) => void
  setLeftHanded: (on: boolean) => void
  exportJson: () => void
  importJson: () => void
  // overlays
  closeDialog: () => void
  dismissToast: () => void
  dismissBanner: () => void
}

export interface Ctrl {
  state: AppState
  ui: Ui
  draft: Draft
  view: View
  act: Actions
}

const KEY = Symbol('cliknoet-ctrl')

export function provideCtrl(ctrl: Ctrl): void {
  setContext(KEY, ctrl)
}

export function useCtrl(): Ctrl {
  return getContext<Ctrl>(KEY)
}
