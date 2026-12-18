import { getContext, setContext } from 'svelte'
import type { AppState, CountIn, Palette, Theme } from '../domain/state.ts'
import type { MeterPreset } from '../domain/timeSignatures.ts'
import type { BeatGrid } from '../domain/beatGrid.ts'
import type { Album, Library, MergePlan, Song, SongDestination } from '../domain/library.ts'
import type { SoundName } from '../domain/sounds.ts'
import type { BackupData } from '../storage/backup.ts'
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

/** A short result shown under the button that caused it (`key`), e.g. "Backup copied". */
export interface Notice {
  key: string
  text: string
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
  /** Clicks per beat the subdivision ladder gave the bar now playing; null when it is not stepping. */
  ladderClicks: number | null
  /** A ramp run reached a new best tempo for a song: offered for saving once stopped. */
  bestOffer: { songId: string; bpm: number } | null
  /** The count-in is playing. */
  countingIn: boolean
  /** A back-and-forth ramp is on its way back to the tempo it started from. */
  rampBack: boolean
  flashTick: number
  flashAccent: boolean
  /** Library tab: an album is open (otherwise the album list shows). */
  libraryAlbum: boolean
  notice: Notice | null
  /** A warning (load problems, audio, full lists); stays until dismissed or fixed. */
  banner: string | null
  /** News about the app's version, kept apart from `banner` so neither overwrites the other. Shown only while stopped. */
  update: { text: string; reload: boolean } | null
  dialog: DialogSpec | null
  /** The What's new popup is open. */
  whatsNew: boolean
  /** A pasted full backup, shown in the Import panel (Settings → Backup) until added, replaced or cancelled. */
  importing: BackupData | null
  shared: SharedPayload | null
  /** Result of the last tap-tempo run, shown briefly. */
  tapBpm: number | null
  /** The Deck tour's current step, an index into `tourSteps(presets.length)`; null when it isn't running. */
  tour: number | null
}

export interface StatusLine {
  barNumber: number | null
  remaining: string | null
  ramp: string | null
  /** How far a running ramp has got from its start tempo to the target, 0 to 1; null without a ramp. */
  rampProgress: number | null
  /** How much of a running auto stop is left, 1 to 0; null without one. */
  stopLeft: number | null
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
  /** Where a ramp starts: the Deck tempo, or during a run the tempo it started from. */
  rampStartBpm: number
  /** How the app can be installed here: the browser's prompt, the iOS Share menu, or not at all/already. */
  install: 'prompt' | 'ios' | 'none'
  /** Data was kept aside on this device (unreadable, trimmed, or replaced by an import). */
  rescued: boolean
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
  /** Asks first; `onDeleted` runs once the preset is gone. */
  deletePreset: (index: number, onDeleted?: () => void) => void
  movePreset: (from: number, to: number) => void
  resetPresets: () => void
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
  /** Cut the deck loose from its song (tempo, bar and playback stay; auto-advance turns off). */
  unloadSong: () => void
  renameSong: (song: Song) => void
  /** Save or drop the best tempo a ramp run offered (`ui.bestOffer`). */
  saveBestOffer: () => void
  dismissBestOffer: () => void
  /** Set or clear (`null`) a song's best tempo; personal, never in share links. */
  setSongBest: (song: Song, bpm: number | null) => void
  setSongNotes: (song: Song, text: string) => void
  /** Move a song to `index` inside its own list. */
  moveSong: (song: Song, index: number) => void
  moveAlbum: (album: Album, index: number) => void
  moveSongTo: (song: Song, albumId: string | null) => void
  deleteSong: (song: Song) => void
  shareSong: (song: Song) => void
  acceptShared: (destination: SongDestination) => void
  loadSharedOnly: () => void
  dismissShared: () => void
  // settings
  setSound: (sound: SoundName) => void
  setVolume: (volume: number) => void
  toggleWake: () => void
  setFlash: (on: boolean) => void
  setOfferBest: (on: boolean) => void
  setTheme: (theme: Theme) => void
  /** A Wada palette is dark only, so choosing one also sets the dark theme. */
  setPalette: (palette: Palette) => void
  setLargeType: (on: boolean) => void
  setLeftHanded: (on: boolean) => void
  exportJson: () => void
  importJson: () => void
  /** Add the picked songs and albums of `ui.importing` to the library; settings stay. */
  mergeImport: (plan: MergePlan) => void
  /** Asks first, then restores `ui.importing` over everything (the old data goes to the rescue store). */
  replaceWithImport: () => void
  cancelImport: () => void
  /** Copy the rescued data as text (only when `view.rescued`). */
  copyRescued: () => void
  /** Asks first. */
  discardRescued: () => void
  /** Show the browser's install prompt (only when `view.install` is 'prompt'). */
  install: () => void
  // the Deck tour (a sandbox: ending it puts the Deck back as it was)
  startTour: () => void
  /** Skip or Done. */
  endTour: () => void
  // overlays
  closeDialog: () => void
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
  /** While the subdivision ladder plays, the clicks per beat shown instead of each beat's own (all sounding). */
  ladderClicks?: number | null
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
  view: View
  act: Actions
  /** The Deck's live bar. */
  deck: BarModel
}

const KEY = Symbol('vamp-ctrl')

export function provideCtrl(ctrl: Ctrl): void {
  setContext(KEY, ctrl)
}

export function useCtrl(): Ctrl {
  return getContext<Ctrl>(KEY)
}
