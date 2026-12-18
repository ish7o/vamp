import type { AppState } from '../domain/state.ts'
import type { DurationConfig } from '../domain/duration.ts'
import type { BeatGrid } from '../domain/beatGrid.ts'
import { cloneGrid, createGrid, validateGrid } from '../domain/beatGrid.ts'
import type { SoundName } from '../domain/sounds.ts'
import { SOUNDS } from '../domain/sounds.ts'
import { clampBpm, BPM_DEFAULT } from '../domain/bpm.ts'
import type { TempoRamp } from '../domain/tempoRamp.ts'
import { RAMP_DEFAULT, validateRamp } from '../domain/tempoRamp.ts'
import type { MutePattern } from '../domain/mutePattern.ts'
import { MUTE_DEFAULT, validateMute } from '../domain/mutePattern.ts'
import type { SubdivisionLadder } from '../domain/subdivisionLadder.ts'
import { LADDER_DEFAULT, validateLadder } from '../domain/subdivisionLadder.ts'
import { DURATION_DEFAULT, validateDuration } from '../domain/duration.ts'
import type { Theme, CountIn, Palette } from '../domain/state.ts'
import { PALETTES } from '../domain/state.ts'
import type { Library } from '../domain/library.ts'
import { DEFAULT_LIBRARY, cloneAlbum, cloneSong, validateLibrary } from '../domain/library.ts'
import type { MeterPreset } from '../domain/timeSignatures.ts'
import { DEFAULT_PRESETS, clonePresets, validatePresets } from '../domain/timeSignatures.ts'
import { decodeFromUrl } from './url.ts'
import { unwrap, wrap } from './format.ts'

export interface UserSettings {
  bpm: number
  grid: BeatGrid
  meterName: string | null
  presets: MeterPreset[]
  sound: SoundName
  volume: number
  wakeLock: boolean
  activeAlbumId: string | null
  activeSongId: string | null
  ramp: TempoRamp
  mute: MutePattern
  ladder: SubdivisionLadder
  duration: DurationConfig
  autoAdvance: boolean
  countIn: CountIn
  theme: Theme
  palette: Palette
  largeType: boolean
  leftHanded: boolean
  flash: boolean
  offerBest: boolean
}

/** Name-neutral keys, so renaming the app never touches saved data. */
export const STORAGE_KEYS = {
  settings: 'mtr.settings',
  library: 'mtr.library',
  /** Per-device conveniences: folded sections, the hold hint, the last URL written. */
  device: 'mtr.device',
} as const

/** Copies of data that would otherwise be lost (unreadable, trimmed, or replaced by an import). */
export const RESCUE_KEY = 'mtr.rescue'

type StoredKind = keyof typeof STORAGE_KEYS

/**
 * Something on load the user should hear about. `unreadable` and `trimmed` kept a copy in
 * the rescue store; `newer` means that key is not saved for the rest of the session.
 */
export interface LoadIssue {
  kind: 'settings' | 'library'
  problem: 'unreadable' | 'trimmed' | 'newer'
}

interface RescueEntry {
  /** Where it came from: a storage key, or 'import' for data a backup import replaced. */
  source: string
  reason: string
  at: string
  /** The original text, untouched. */
  raw: string
}

interface DeviceState {
  practiceClosed: string[]
  settingsOpen: string[]
  holdLearned: boolean
  lastQuery: string | null
  /** The app version this device last started; tells an update from a first visit. */
  lastSeenVersion: string | null
  /** The Deck tour: 'pending' from a first visit until Skip or Done; null on devices that predate it. */
  tour: TourState | null
}

export type TourState = 'pending' | 'done'

export const DEFAULT_USER_SETTINGS: UserSettings = {
  bpm: BPM_DEFAULT,
  grid: createGrid(4),
  meterName: '4/4',
  presets: DEFAULT_PRESETS,
  sound: 'woodblock',
  volume: 0.5,
  wakeLock: false,
  activeAlbumId: DEFAULT_LIBRARY.albums[0]?.id ?? null,
  activeSongId: null,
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
}

/** Check if running as an installed PWA / standalone mode */
export function isStandalone(): boolean {
  if (typeof window === 'undefined') return false
  const isMatchMedia = window.matchMedia && window.matchMedia('(display-mode: standalone)').matches
  const isNavigatorStandalone = (navigator as any)?.standalone === true
  return Boolean(isMatchMedia || isNavigatorStandalone)
}

/** Extract user settings from AppState */
export function extractUserSettings(state: AppState): UserSettings {
  return {
    bpm: state.bpm,
    grid: cloneGrid(state.grid),
    meterName: state.meterName,
    presets: clonePresets(state.presets),
    sound: state.sound,
    volume: state.volume,
    wakeLock: state.wakeLock,
    activeAlbumId: state.activeAlbumId,
    activeSongId: state.activeSongId,
    ramp: { ...state.ramp },
    mute: { ...state.mute },
    ladder: { ...state.ladder },
    duration: { ...state.duration },
    autoAdvance: state.autoAdvance,
    countIn: state.countIn,
    theme: state.theme,
    palette: state.palette,
    largeType: state.largeType,
    leftHanded: state.leftHanded,
    flash: state.flash,
    offerBest: state.offerBest,
  }
}

/** Validate raw object and return valid UserSettings */
export function validateSettings(raw: unknown): UserSettings {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_USER_SETTINGS }
  }

  const obj = raw as Record<string, unknown>

  // BPM
  const bpm = typeof obj.bpm === 'number' && Number.isFinite(obj.bpm)
    ? clampBpm(obj.bpm)
    : DEFAULT_USER_SETTINGS.bpm

  // Beat grid
  const grid = validateGrid(obj.grid) ?? cloneGrid(DEFAULT_USER_SETTINGS.grid)

  // Label only: the last preset tapped, shown while the bar still fits it
  const meterName = typeof obj.meterName === 'string' && obj.meterName ? obj.meterName.slice(0, 12) : null

  // The Deck's preset chips (user-edited); anything unusable gives the defaults
  const presets = validatePresets(obj.presets)

  // Sound
  const validSounds: string[] = SOUNDS.map(s => s.name)
  const sound: SoundName = typeof obj.sound === 'string' && validSounds.includes(obj.sound)
    ? (obj.sound as SoundName)
    : DEFAULT_USER_SETTINGS.sound

  // Volume
  const volume = typeof obj.volume === 'number' && Number.isFinite(obj.volume)
    ? Math.max(0, Math.min(1, obj.volume))
    : DEFAULT_USER_SETTINGS.volume

  // Ramp
  const ramp = validateRamp(obj.ramp)

  // Mute
  const mute = validateMute(obj.mute)

  // Subdivision ladder (absent in data saved before it existed: off)
  const ladder = validateLadder(obj.ladder)

  // Duration
  const duration = validateDuration(obj.duration)

  // Wake Lock
  const wakeLock = Boolean(obj.wakeLock)

  // Active library selection (ids; checked against the library by the caller)
  const activeAlbumId = typeof obj.activeAlbumId === 'string' || obj.activeAlbumId === null
    ? obj.activeAlbumId
    : DEFAULT_USER_SETTINGS.activeAlbumId
  const activeSongId = typeof obj.activeSongId === 'string' ? obj.activeSongId : null

  const countIn: CountIn = obj.countIn === 1 || obj.countIn === 2 ? obj.countIn : 0
  const theme: Theme = obj.theme === 'light' || obj.theme === 'auto' ? obj.theme : 'dark'
  const palette: Palette = (PALETTES as readonly unknown[]).includes(obj.palette) ? (obj.palette as Palette) : 'original'

  return {
    bpm, grid, meterName, presets, sound, volume, wakeLock, activeAlbumId, activeSongId, ramp, mute, ladder, duration,
    autoAdvance: obj.autoAdvance === true,
    countIn,
    theme,
    palette,
    largeType: obj.largeType === true,
    leftHanded: obj.leftHanded === true,
    flash: obj.flash === true,
    offerBest: obj.offerBest !== false,
  }
}

export { validateRamp, validateMute, validateDuration }

/* ---------------- stored documents ---------------- */

const loadIssues: LoadIssue[] = []
/** Keys holding data from a newer schema: never written, so that data survives this session. */
const readOnly = new Set<StoredKind>()

/** What went wrong while loading, for the app to tell the user once. */
export function getLoadIssues(): LoadIssue[] {
  return [...loadIssues]
}

type ReadResult =
  | { status: 'missing' | 'unreadable' | 'newer' }
  | { status: 'ok'; data: unknown; raw: string }

function readDoc(kind: StoredKind): ReadResult {
  let raw: string | null
  try {
    raw = localStorage.getItem(STORAGE_KEYS[kind])
  } catch (_) {
    return { status: 'missing' }
  }
  if (raw === null) return { status: 'missing' }
  let doc
  try {
    doc = unwrap(kind, JSON.parse(raw))
  } catch (_) {
    doc = { ok: false, reason: 'corrupt' } as const
  }
  if (doc.ok) return { status: 'ok', data: doc.data, raw }
  if (doc.reason === 'newer') {
    readOnly.add(kind)
    return { status: 'newer' }
  }
  // Folded sections and hints aren't worth keeping.
  if (kind !== 'device') rescue(STORAGE_KEYS[kind], 'unreadable', raw)
  return { status: 'unreadable' }
}

/** False when the browser refused the write (storage full or blocked); skipping a read-only key is not a failure. */
function writeDoc(kind: StoredKind, data: unknown): boolean {
  if (readOnly.has(kind)) return true
  try {
    localStorage.setItem(STORAGE_KEYS[kind], JSON.stringify(wrap(data)))
    return true
  } catch (_) {
    return false
  }
}

function noteIssue(kind: LoadIssue['kind'], status: ReadResult['status']): void {
  if (status === 'unreadable' || status === 'newer') loadIssues.push({ kind, problem: status })
}

/* ---------------- rescue store ---------------- */

function readRescue(): RescueEntry[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(RESCUE_KEY) ?? 'null')
    const doc = unwrap('rescue', parsed)
    return doc.ok && Array.isArray(doc.data) ? doc.data as RescueEntry[] : []
  } catch (_) {
    return []
  }
}

/** Keep `raw` before it is overwritten; one entry per source, the newest wins. */
export function rescue(source: string, reason: string, raw: string): void {
  const entries = readRescue().filter(e => e.source !== source)
  entries.push({ source, reason, at: new Date().toISOString(), raw })
  try {
    localStorage.setItem(RESCUE_KEY, JSON.stringify(wrap(entries)))
  } catch (_) {}
}

/** Everything rescued so far, as text to copy out; null when nothing was rescued. */
export function rescuedText(): string | null {
  const entries = readRescue()
  return entries.length > 0 ? JSON.stringify(wrap(entries), null, 2) : null
}

export function clearRescue(): void {
  try {
    localStorage.removeItem(RESCUE_KEY)
  } catch (_) {}
}

/* ---------------- settings ---------------- */

/** Load settings from localStorage. Returns null if missing or failed. */
export function loadSettings(): UserSettings | null {
  const doc = readDoc('settings')
  noteIssue('settings', doc.status)
  return doc.status === 'ok' ? validateSettings(doc.data) : null
}

/** Save settings to localStorage; false when the browser refused. */
export function saveSettings(settings: UserSettings): boolean {
  return writeDoc('settings', validateSettings(settings))
}

/* ---------------- per-device conveniences ---------------- */

function stringIds(raw: unknown): string[] {
  return Array.isArray(raw) ? raw.filter((id): id is string => typeof id === 'string') : []
}

function validateDevice(raw: unknown): DeviceState {
  const o = raw && typeof raw === 'object' ? raw as Record<string, unknown> : {}
  return {
    practiceClosed: stringIds(o.practiceClosed),
    settingsOpen: stringIds(o.settingsOpen),
    holdLearned: o.holdLearned === true,
    lastQuery: typeof o.lastQuery === 'string' ? o.lastQuery : null,
    lastSeenVersion: typeof o.lastSeenVersion === 'string' ? o.lastSeenVersion : null,
    tour: o.tour === 'pending' || o.tour === 'done' ? o.tour : null,
  }
}

let device: DeviceState | null = null

function getDevice(): DeviceState {
  if (!device) {
    const doc = readDoc('device')
    device = validateDevice(doc.status === 'ok' ? doc.data : null)
  }
  return device
}

function setDevice(patch: Partial<DeviceState>): void {
  device = { ...getDevice(), ...patch }
  writeDoc('device', device)
}

/** The last URL query the app wrote, to tell a pasted link from its own. */
export const getLastQuery = (): string | null => getDevice().lastQuery
export const saveLastQuery = (query: string) => setDevice({ lastQuery: query })

/** The user has held a beat to select it at least once (hides the Deck hint for good). */
export const loadHoldLearned = (): boolean => getDevice().holdLearned
export const saveHoldLearned = () => setDevice({ holdLearned: true })

/** Which Practice sections are folded shut, by id; missing = open. */
export const loadPracticeClosed = (): string[] => [...getDevice().practiceClosed]
export const savePracticeClosed = (ids: string[]) => setDevice({ practiceClosed: [...ids] })
// Settings sections start closed, so the opened ones are stored.
export const loadSettingsOpen = (): string[] => [...getDevice().settingsOpen]
export const saveSettingsOpen = (ids: string[]) => setDevice({ settingsOpen: [...ids] })

export const loadLastSeenVersion = (): string | null => getDevice().lastSeenVersion
export const saveLastSeenVersion = (version: string) => setDevice({ lastSeenVersion: version })

/** Nothing saved on this device yet: no version seen and no settings (a device from before version tracking has settings). */
export const isFirstVisit = (): boolean => getDevice().lastSeenVersion === null && readDoc('settings').status === 'missing'

export const loadTour = (): TourState | null => getDevice().tour
export const saveTour = (tour: TourState) => setDevice({ tour })

/** Resolve initial settings using precedence strategy between localStorage and URL params */
export function resolveInitialSettings(search: string): UserSettings {
  const savedSettings = loadSettings()
  const urlData = decodeFromUrl(search)
  const standalone = isStandalone()
  const lastQuery = getLastQuery()

  if (savedSettings) {
    // In PWA / standalone mode, always preserve user's saved settings over static launch URL.
    if (standalone) {
      return savedSettings
    }

    // In a browser tab: if valid URL parameters exist and differ from the last query saved,
    // apply the shared URL configuration over saved settings.
    if (urlData && search !== lastQuery) {
      const merged: UserSettings = { ...savedSettings }
      if (urlData.bpm !== null) merged.bpm = urlData.bpm
      if (urlData.grid.length > 0) {
        merged.grid = urlData.grid
        merged.meterName = null
      }
      saveSettings(merged)
      return merged
    }

    return savedSettings
  }

  // Initial use (no saved settings in localStorage):
  if (urlData) {
    const initial: UserSettings = { ...DEFAULT_USER_SETTINGS, grid: cloneGrid(DEFAULT_USER_SETTINGS.grid) }
    if (urlData.bpm !== null) initial.bpm = urlData.bpm
    if (urlData.grid.length > 0) {
      initial.grid = urlData.grid
      initial.meterName = null
    }
    saveSettings(initial)
    return initial
  }

  // Default fallback
  const initial: UserSettings = { ...DEFAULT_USER_SETTINGS, grid: cloneGrid(DEFAULT_USER_SETTINGS.grid) }
  saveSettings(initial)
  return initial
}

function freshDefaultLibrary(): Library {
  return {
    songs: DEFAULT_LIBRARY.songs.map(song => cloneSong(song)),
    albums: DEFAULT_LIBRARY.albums.map(album => cloneAlbum(album)),
  }
}

/** Load the library from localStorage, falling back to the defaults. */
function countLibrary(raw: unknown): { songs: number; albums: number } {
  const o = raw && typeof raw === 'object' ? raw as Record<string, unknown> : {}
  const albums = Array.isArray(o.albums) ? o.albums : []
  const songsIn = (a: unknown) => {
    const s = a && typeof a === 'object' ? (a as Record<string, unknown>).songs : null
    return Array.isArray(s) ? s.length : 0
  }
  return {
    albums: albums.length,
    songs: (Array.isArray(o.songs) ? o.songs.length : 0) + albums.reduce((n: number, a) => n + songsIn(a), 0),
  }
}

/**
 * Load the library from localStorage. The demo library is only for a first start: data that
 * can't be read gives an empty library (its text is rescued first), and data that would lose
 * songs or albums when checked is rescued before it can be saved over.
 */
export function loadLibrary(): Library {
  const doc = readDoc('library')
  noteIssue('library', doc.status)
  if (doc.status === 'missing') return freshDefaultLibrary()
  if (doc.status !== 'ok') return { songs: [], albums: [] }
  const valid = validateLibrary(doc.data)
  if (!valid) {
    rescue(STORAGE_KEYS.library, 'unreadable', doc.raw)
    loadIssues.push({ kind: 'library', problem: 'unreadable' })
    return { songs: [], albums: [] }
  }
  const before = countLibrary(doc.data)
  const after = countLibrary(valid)
  if (after.songs < before.songs || after.albums < before.albums) {
    rescue(STORAGE_KEYS.library, 'trimmed', doc.raw)
    loadIssues.push({ kind: 'library', problem: 'trimmed' })
  }
  return valid
}

/**
 * The library another tab just saved, or null when it can't be used here (missing, unreadable, or
 * from a newer schema, which also stops this tab from saving over it).
 */
export function reloadLibrary(): { library: Library } | { library: null; newer: boolean } {
  const doc = readDoc('library')
  if (doc.status !== 'ok') return { library: null, newer: doc.status === 'newer' }
  const valid = validateLibrary(doc.data)
  return valid ? { library: valid } : { library: null, newer: false }
}

/** Save the library to localStorage; false when the browser refused. */
export function saveLibrary(library: Library): boolean {
  return writeDoc('library', library)
}
