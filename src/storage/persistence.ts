import type { AppState, DurationConfig } from '../domain/state.ts'
import type { BeatGrid } from '../domain/beatGrid.ts'
import { cloneGrid, createGrid, validateGrid } from '../domain/beatGrid.ts'
import { MAX_CLICKS, NOTE_DIVISIONS } from '../domain/constants.ts'
import type { SoundName } from '../domain/sounds.ts'
import { SOUNDS } from '../domain/sounds.ts'
import { clampBpm, BPM_DEFAULT } from '../domain/bpm.ts'
import type { TempoRamp } from '../domain/tempoRamp.ts'
import { RAMP_DEFAULT } from '../domain/tempoRamp.ts'
import type { MutePattern } from '../domain/mutePattern.ts'
import { MUTE_DEFAULT } from '../domain/mutePattern.ts'
import type { Pulse } from '../domain/timeSignatures.ts'
import { DEFAULT_PULSE, validatePulse } from '../domain/timeSignatures.ts'
import type { Library } from '../domain/library.ts'
import { DEFAULT_LIBRARY, cloneAlbum, cloneSong, migrateLegacySetlists, validateLibrary } from '../domain/library.ts'
import { decodeFromUrl } from './url.ts'

export interface UserSettings {
  bpm: number
  grid: BeatGrid
  pulse: Pulse
  sound: SoundName
  volume: number
  pan: 'left' | 'center' | 'right'
  wakeLock: boolean
  activeAlbumId: string | null
  activeSongId: string | null
  ramp: TempoRamp
  mute: MutePattern
  duration: DurationConfig
}

export const SETTINGS_STORAGE_KEY = 'cliknoet_settings'
export const LAST_QUERY_STORAGE_KEY = 'cliknoet_last_query'
export const LIBRARY_STORAGE_KEY = 'cliknoet_library'
/** Pre-library storage: an array of albums-by-another-name. Read once for migration. */
export const LEGACY_SETLISTS_STORAGE_KEY = 'cliknoet_setlists'

export const DEFAULT_USER_SETTINGS: UserSettings = {
  bpm: BPM_DEFAULT,
  grid: createGrid(4),
  pulse: { ...DEFAULT_PULSE },
  sound: 'woodblock',
  volume: 0.5,
  pan: 'center',
  wakeLock: false,
  activeAlbumId: DEFAULT_LIBRARY.albums[0]?.id ?? null,
  activeSongId: null,
  ramp: { ...RAMP_DEFAULT },
  mute: { ...MUTE_DEFAULT },
  duration: { active: false, value: 4, unit: 'bars' },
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
    pulse: { ...state.pulse },
    sound: state.sound,
    volume: state.volume,
    pan: state.pan,
    wakeLock: state.wakeLock,
    activeAlbumId: state.activeAlbumId,
    activeSongId: state.activeSongId,
    ramp: { ...state.ramp },
    mute: { ...state.mute },
    duration: { ...state.duration },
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

  // Beat grid (current shape, or the legacy BeatState[] plus global click settings)
  const grid = validateGrid(obj.grid) ?? cloneGrid(DEFAULT_USER_SETTINGS.grid)
  if (!isBeatObjectArray(obj.grid)) applyLegacyClicks(grid, obj)

  const pulse = validatePulse(obj.pulse)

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

  // Pan
  const pan: 'left' | 'center' | 'right' = obj.pan === 'left' || obj.pan === 'right' ? obj.pan : 'center'

  // Wake Lock
  const wakeLock = Boolean(obj.wakeLock)

  // Active library selection (ids; checked against the library by the caller)
  const activeAlbumId = typeof obj.activeAlbumId === 'string' || obj.activeAlbumId === null
    ? obj.activeAlbumId
    : DEFAULT_USER_SETTINGS.activeAlbumId
  const activeSongId = typeof obj.activeSongId === 'string' ? obj.activeSongId : null

  return { bpm, grid, pulse, sound, volume, pan, wakeLock, activeAlbumId, activeSongId, ramp, mute, duration }
}

function isBeatObjectArray(raw: unknown): boolean {
  return Array.isArray(raw) && raw.length > 0 && typeof raw[0] === 'object'
}

/** Settings saved before per-beat clicks had one global count/mask (or only a division index). */
function applyLegacyClicks(grid: BeatGrid, obj: Record<string, unknown>): void {
  const division = typeof obj.noteDivision === 'number' ? NOTE_DIVISIONS[obj.noteDivision] : undefined
  const raw = typeof obj.clicksPerBeat === 'number' ? obj.clicksPerBeat : division?.perBeat ?? 1
  const count = Number.isInteger(raw) ? Math.max(1, Math.min(MAX_CLICKS, raw)) : 1
  const mask = Array.isArray(obj.subClickMask) && obj.subClickMask.every(x => typeof x === 'boolean')
    ? (obj.subClickMask as boolean[])
    : []
  const clicks = Array.from({ length: count }, (_, i) => mask[i] ?? true)
  for (const beat of grid) beat.clicks = [...clicks]
}

function validateRamp(raw: unknown): TempoRamp {
  if (!raw || typeof raw !== 'object') return { ...RAMP_DEFAULT }
  const r = raw as Record<string, unknown>
  // step === increment on old saved configs (pre-button-ramp). Reuse a positive
  // legacy increment so existing users keep their ramps instead of resetting.
  const rawStep = typeof r.step === 'number' ? r.step : r.increment
  return {
    active: Boolean(r.active),
    startBpm: typeof r.startBpm === 'number' && Number.isFinite(r.startBpm) ? clampBpm(r.startBpm) : RAMP_DEFAULT.startBpm,
    endBpm: typeof r.endBpm === 'number' && Number.isFinite(r.endBpm) ? clampBpm(r.endBpm) : RAMP_DEFAULT.endBpm,
    step: typeof rawStep === 'number' && Number.isFinite(rawStep) && rawStep > 0 ? rawStep : RAMP_DEFAULT.step,
    perBar: typeof r.perBar === 'boolean' ? r.perBar : RAMP_DEFAULT.perBar,
    maxBpm: typeof r.maxBpm === 'number' && Number.isFinite(r.maxBpm) ? clampBpm(r.maxBpm) : RAMP_DEFAULT.maxBpm,
  }
}

function validateMute(raw: unknown): MutePattern {
  if (!raw || typeof raw !== 'object') return { ...MUTE_DEFAULT }
  const m = raw as Record<string, unknown>
  return {
    active: Boolean(m.active),
    barsOn: typeof m.barsOn === 'number' && Number.isInteger(m.barsOn) && m.barsOn >= 1 ? m.barsOn : MUTE_DEFAULT.barsOn,
    barsOff: typeof m.barsOff === 'number' && Number.isInteger(m.barsOff) && m.barsOff >= 1 ? m.barsOff : MUTE_DEFAULT.barsOff,
  }
}

function validateDuration(raw: unknown): DurationConfig {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_USER_SETTINGS.duration }
  const d = raw as Record<string, unknown>
  const validUnits = ['bars', 'sec', 'min']
  return {
    active: Boolean(d.active),
    value: typeof d.value === 'number' && Number.isFinite(d.value) && d.value >= 1 ? d.value : DEFAULT_USER_SETTINGS.duration.value,
    unit: typeof d.unit === 'string' && validUnits.includes(d.unit) ? (d.unit as 'bars' | 'sec' | 'min') : DEFAULT_USER_SETTINGS.duration.unit,
  }
}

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
        merged.pulse = urlData.pulse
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
      initial.pulse = urlData.pulse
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

/** Load the library from localStorage; migrates the old setlists key, else the defaults. */
export function loadLibrary(): Library {
  try {
    const raw = localStorage.getItem(LIBRARY_STORAGE_KEY)
    if (raw) {
      const valid = validateLibrary(JSON.parse(raw))
      if (valid) return valid
    }
    const legacy = localStorage.getItem(LEGACY_SETLISTS_STORAGE_KEY)
    if (legacy) {
      const migrated = migrateLegacySetlists(JSON.parse(legacy))
      if (migrated) return migrated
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
