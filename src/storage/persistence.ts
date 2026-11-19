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
import { DURATION_DEFAULT, validateDuration } from '../domain/duration.ts'
import type { Theme, CountIn } from '../domain/state.ts'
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
  duration: DurationConfig
  autoAdvance: boolean
  countIn: CountIn
  theme: Theme
  largeType: boolean
  leftHanded: boolean
  flash: boolean
}

/** Name-neutral keys, so renaming the app never touches saved data. */
export const STORAGE_KEYS = {
  settings: 'mtr.settings',
  library: 'mtr.library',
  /** Per-device conveniences: folded sections, the hold hint, the last URL written. */
  device: 'mtr.device',
} as const

type StoredKind = keyof typeof STORAGE_KEYS

interface DeviceState {
  practiceClosed: string[]
  settingsOpen: string[]
  holdLearned: boolean
  lastQuery: string | null
}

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
  duration: { ...DURATION_DEFAULT },
  autoAdvance: false,
  countIn: 0,
  theme: 'dark',
  largeType: false,
  leftHanded: false,
  flash: false,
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
    duration: { ...state.duration },
    autoAdvance: state.autoAdvance,
    countIn: state.countIn,
    theme: state.theme,
    largeType: state.largeType,
    leftHanded: state.leftHanded,
    flash: state.flash,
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

  return {
    bpm, grid, meterName, presets, sound, volume, wakeLock, activeAlbumId, activeSongId, ramp, mute, duration,
    autoAdvance: obj.autoAdvance === true,
    countIn,
    theme,
    largeType: obj.largeType === true,
    leftHanded: obj.leftHanded === true,
    flash: obj.flash === true,
  }
}

export { validateRamp, validateMute, validateDuration }

/* ---------------- stored documents ---------------- */

/** The stored document's data at the current schema; null when missing or unreadable. */
function readDoc(kind: StoredKind): unknown | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS[kind])
    if (raw === null) return null
    const doc = unwrap(kind, JSON.parse(raw))
    return doc.ok ? doc.data : null
  } catch (_) {
    return null
  }
}

function writeDoc(kind: StoredKind, data: unknown): void {
  try {
    localStorage.setItem(STORAGE_KEYS[kind], JSON.stringify(wrap(data)))
  } catch (_) {}
}

/** Load settings from localStorage. Returns null if missing or failed. */
export function loadSettings(): UserSettings | null {
  const data = readDoc('settings')
  return data === null ? null : validateSettings(data)
}

/** Save settings to localStorage. */
export function saveSettings(settings: UserSettings): void {
  writeDoc('settings', validateSettings(settings))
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
  }
}

let device: DeviceState | null = null

function getDevice(): DeviceState {
  device ??= validateDevice(readDoc('device'))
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
      if (urlData.bpm) merged.bpm = urlData.bpm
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
    initial.bpm = urlData.bpm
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
export function loadLibrary(): Library {
  const data = readDoc('library')
  return (data !== null && validateLibrary(data)) || freshDefaultLibrary()
}

/** Save the library to localStorage */
export function saveLibrary(library: Library): void {
  writeDoc('library', library)
}
