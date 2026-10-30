export interface DurationConfig {
  active: boolean
  value: number
  unit: 'bars' | 'sec' | 'min'
}

export const DURATION_DEFAULT: DurationConfig = { active: false, value: 4, unit: 'bars' }

const UNITS: DurationConfig['unit'][] = ['bars', 'sec', 'min']

export function validateDuration(raw: unknown): DurationConfig {
  if (!raw || typeof raw !== 'object') return { ...DURATION_DEFAULT }
  const d = raw as Record<string, unknown>
  return {
    active: Boolean(d.active),
    value: typeof d.value === 'number' && Number.isFinite(d.value) && d.value >= 1 ? d.value : DURATION_DEFAULT.value,
    unit: typeof d.unit === 'string' && UNITS.includes(d.unit as DurationConfig['unit']) ? (d.unit as DurationConfig['unit']) : DURATION_DEFAULT.unit,
  }
}

/** Elapsed time tracking */
export interface DurationState {
  elapsedBars: number
  elapsedSec: number
}

export function formatTime(sec: number): string {
  const m = Math.floor(sec / 60)
  const s = sec % 60
  return `${m}:${s.toFixed(2).padStart(5, '0')}`
}
