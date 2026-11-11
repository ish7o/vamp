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

export const SETTINGS_STORAGE_KEY = 'cliknoet_settings'
export const LAST_QUERY_STORAGE_KEY = 'cliknoet_last_query'
export const LIBRARY_STORAGE_KEY = 'cliknoet_library'
export const HOLD_LEARNED_STORAGE_KEY = 'cliknoet_hold_learned'
export const PRACTICE_CLOSED_STORAGE_KEY = 'cliknoet_practice_closed'
export const SETTINGS_OPEN_STORAGE_KEY = 'cliknoet_settings_open'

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

/** Load settings from localStorage. Returns null if missing or failed. */
export function loadSettings(): UserSettings | null {
  try {
    const rawStr = localStorage.getItem(SETTINGS_STORAGE_KEY)
    if (!rawStr) return null
    const parsed = JSON.parse(rawStr)
    return validateSettings(parsed)
  } catch (_) {
    return null
  }
}

/** Save settings to localStorage. */
export function saveSettings(settings: UserSettings): void {
  try {
    const valid = validateSettings(settings)
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(valid))
  } catch (_) {}
}

/** Load last saved query string */
export function getLastQuery(): string | null {
  try {
    return localStorage.getItem(LAST_QUERY_STORAGE_KEY)
  } catch (_) {
    return null
  }
}

/** Save last query string */
export function saveLastQuery(query: string): void {
  try {
    localStorage.setItem(LAST_QUERY_STORAGE_KEY, query)
  } catch (_) {}
}

/** The user has held a beat to select it at least once (hides the Deck hint for good). */
export function loadHoldLearned(): boolean {
  try {
    return localStorage.getItem(HOLD_LEARNED_STORAGE_KEY) === '1'
  } catch (_) {
    return false
  }
}

export function saveHoldLearned(): void {
  try {
    localStorage.setItem(HOLD_LEARNED_STORAGE_KEY, '1')
  } catch (_) {}
}

/** Which Practice sections are folded shut, by id. Per device; missing = open. */
function loadIds(key: string): string[] {
  try {
    const raw = JSON.parse(localStorage.getItem(key) ?? '[]')
    return Array.isArray(raw) ? raw.filter((id): id is string => typeof id === 'string') : []
  } catch (_) {
    return []
  }
}

function saveIds(key: string, ids: string[]): void {
  try {
    localStorage.setItem(key, JSON.stringify(ids))
  } catch (_) {}
}

export const loadPracticeClosed = () => loadIds(PRACTICE_CLOSED_STORAGE_KEY)
export const savePracticeClosed = (ids: string[]) => saveIds(PRACTICE_CLOSED_STORAGE_KEY, ids)
// Settings sections start closed, so the opened ones are stored.
export const loadSettingsOpen = () => loadIds(SETTINGS_OPEN_STORAGE_KEY)
export const saveSettingsOpen = (ids: string[]) => saveIds(SETTINGS_OPEN_STORAGE_KEY, ids)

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
  try {
    const raw = localStorage.getItem(LIBRARY_STORAGE_KEY)
    if (raw) {
      const valid = validateLibrary(JSON.parse(raw))
      if (valid) return valid
    }
  } catch (_) {}
  return freshDefaultLibrary()
}

/** Save the library to localStorage */
export function saveLibrary(library: Library): void {
  try {
    localStorage.setItem(LIBRARY_STORAGE_KEY, JSON.stringify(library))
  } catch (_) {}
}
