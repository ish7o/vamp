import { getContext, setContext } from 'svelte'
import type { AppState, CountIn, Theme } from '../domain/state.ts'
import type { MeterPreset } from '../domain/timeSignatures.ts'
import type { BeatGrid } from '../domain/beatGrid.ts'
import type { DurationConfig } from '../domain/duration.ts'
import type { MutePattern } from '../domain/mutePattern.ts'
import type { TempoRamp } from '../domain/tempoRamp.ts'
import type { Album, Library, Song, SongDestination } from '../domain/library.ts'
import type { SoundName } from '../domain/sounds.ts'
import type { SharedPayload } from '../storage/share.ts'

export type Tab = 'deck' | 'practice' | 'library' | 'settings'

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
  /** Beats selected for click editing, ascending; empty = none (edits apply to every beat). */
  selectedBeats: number[]
  /** The user has held a beat to select it once; hides the Deck hint. Saved. */
  holdLearned: boolean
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
  label: string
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
  // bar (the beat editing itself lives on `Ctrl.deck`)
  applyPreset: (preset: MeterPreset) => void
  setCountIn: (n: CountIn) => void
  // presets (Settings)
  /** Save a preset at `index`, or add it at the end when `index` is null. */
  savePreset: (index: number | null, preset: MeterPreset) => void
  deletePreset: (index: number) => void
  movePreset: (index: number, delta: -1 | 1) => void
  resetPresets: () => void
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
  /** Cut the deck loose from its song (tempo, bar and playback stay; auto-advance turns off), with Undo. */
  unloadSong: () => void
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

/**
 * A bar being edited with the bar row and click editor: the Deck's live bar, or a preset draft in Settings.
 * Tap a beat: next sound, or in selection mode (some beat selected) toggle its selection. Hold: toggle
 * selection. Click edits apply to the selected beats, or every beat without a selection.
 */
export interface BarModel {
  grid: BeatGrid
  /** Selected beats, ascending, clamped to the bar; empty = no selection (selection mode is off). */
  selection: number[]
  /** The beat whose clicks the editor shows: the earliest selected one, or beat 1 without a selection. */
  focus: number
  label: string
  /** The beat and click sounding now, or null when this bar is not playing. */
  playing: { beat: number; sub: number } | null
  tapBeat: (index: number) => void
  toggleSelect: (index: number) => void
  addBeat: () => void
  removeLastBeat: () => void
  stepClicks: (delta: number) => void
  toggleClick: (index: number) => void
}

export interface Ctrl {
  state: AppState
  ui: Ui
  draft: Draft
  view: View
  act: Actions
  /** The Deck's live bar. */
  deck: BarModel
}

const KEY = Symbol('cliknoet-ctrl')

export function provideCtrl(ctrl: Ctrl): void {
  setContext(KEY, ctrl)
}

export function useCtrl(): Ctrl {
  return getContext<Ctrl>(KEY)
}
