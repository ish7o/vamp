import type { AppState, DurationConfig } from '../domain/state.ts'
import type { BeatGrid } from '../domain/beatGrid.ts'
import type { BeatState, NoteIndex } from '../domain/constants.ts'
import { BEAT_STATES, MAX_BLOCKS, MIN_BLOCKS, NOTE_DIVISIONS } from '../domain/constants.ts'
import type { SoundName } from '../domain/sounds.ts'
import { SOUNDS } from '../domain/sounds.ts'
import { clampBpm, BPM_DEFAULT } from '../domain/bpm.ts'
import type { TempoRamp } from '../domain/tempoRamp.ts'
import { RAMP_DEFAULT } from '../domain/tempoRamp.ts'
import type { MutePattern } from '../domain/mutePattern.ts'
import { MUTE_DEFAULT } from '../domain/mutePattern.ts'
import { decodeFromUrl } from './url.ts'

export interface UserSettings {
  bpm: number
  noteDivision: NoteIndex
  grid: BeatGrid
  sound: SoundName
  volume: number
  ramp: TempoRamp
  mute: MutePattern
  duration: DurationConfig
}

export const SETTINGS_STORAGE_KEY = 'cliknoet_settings'
export const LAST_QUERY_STORAGE_KEY = 'cliknoet_last_query'

export const DEFAULT_USER_SETTINGS: UserSettings = {
  bpm: BPM_DEFAULT,
  noteDivision: 0,
  grid: ['accent', 'normal', 'normal', 'normal'],
  sound: 'woodblock',
  volume: 0.5,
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
    noteDivision: state.noteDivision,
    grid: [...state.grid],
    sound: state.sound,
    volume: state.volume,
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

  // Note Division
  const noteDivision = typeof obj.noteDivision === 'number' &&
    Number.isInteger(obj.noteDivision) &&
    obj.noteDivision >= 0 &&
    obj.noteDivision < NOTE_DIVISIONS.length
      ? (obj.noteDivision as NoteIndex)
      : DEFAULT_USER_SETTINGS.noteDivision

  // Beat Grid
  let grid: BeatGrid = [...DEFAULT_USER_SETTINGS.grid]
  if (Array.isArray(obj.grid) && obj.grid.length >= MIN_BLOCKS && obj.grid.length <= MAX_BLOCKS) {
    const valid = obj.grid.every(cell => typeof cell === 'string' && BEAT_STATES.includes(cell as BeatState))
    if (valid) {
      grid = [...obj.grid] as BeatGrid
    }
  }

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

  return { bpm, noteDivision, grid, sound, volume, ramp, mute, duration }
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
      const divIdx = NOTE_DIVISIONS.findIndex(d => d.label === urlData.div)
      if (divIdx >= 0) merged.noteDivision = divIdx as NoteIndex
      if (urlData.grid.length > 0) merged.grid = urlData.grid
      saveSettings(merged)
      return merged
    }

    return savedSettings
  }

  // Initial use (no saved settings in localStorage):
  if (urlData) {
    const initial: UserSettings = { ...DEFAULT_USER_SETTINGS }
    initial.bpm = urlData.bpm
    const divIdx = NOTE_DIVISIONS.findIndex(d => d.label === urlData.div)
    if (divIdx >= 0) initial.noteDivision = divIdx as NoteIndex
    if (urlData.grid.length > 0) initial.grid = urlData.grid
    saveSettings(initial)
    return initial
  }

  // Default fallback
  const initial: UserSettings = { ...DEFAULT_USER_SETTINGS }
  saveSettings(initial)
  return initial
}
