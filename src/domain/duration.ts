/** Elapsed time tracking */
export interface DurationState {
  elapsedBars: number
  elapsedSec: number
}

export function formatTime(sec: number): string {
  const m = Math.floor(sec / 60)
  const s = sec % 60
  return `${m}:${s.toFixed(1).padStart(4, '0')}`
}
