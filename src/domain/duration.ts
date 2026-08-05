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
