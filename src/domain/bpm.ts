export const BPM_MIN = 20
export const BPM_MAX = 300
export const BPM_DEFAULT = 120

export function clampBpm(n: number): number {
  return Math.max(BPM_MIN, Math.min(BPM_MAX, Math.round(n)))
}

const ITALIAN_MARKS: [number, string][] = [
  [20, 'Larghissimo'],
  [40, 'Grave'],
  [45, 'Largo'],
  [60, 'Larghetto'],
  [66, 'Adagio'],
  [76, 'Adagietto'],
  [80, 'Andante'],
  [92, 'Andantino'],
  [98, 'Marcia moderato'],
  [100, 'Moderato'],
  [112, 'Allegretto'],
  [120, 'Allegro'],
  [156, 'Vivace'],
  [168, 'Allegrissimo'],
  [176, 'Presto'],
  [200, 'Prestissimo'],
]

export function italianMark(bpm: number): string {
  for (let i = ITALIAN_MARKS.length - 1; i >= 0; i--) {
    if (bpm >= ITALIAN_MARKS[i][0]) return ITALIAN_MARKS[i][1]
  }
  return ITALIAN_MARKS[0][1]
}
