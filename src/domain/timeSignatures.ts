import type { BeatGrid } from './beatGrid.ts'
import { createBeat, uniformClickCount } from './beatGrid.ts'
import { MAX_BLOCKS } from './constants.ts'

/** Accent-delimited beat groups, e.g. 7/8 with accents on 1, 3, 5 -> [2, 2, 3]. */
export function groupsOf(grid: BeatGrid): number[] {
  const groups: number[] = []
  grid.forEach((beat, i) => {
    if (i === 0 || beat.state === 'accent') groups.push(1)
    else groups[groups.length - 1]++
  })
  return groups
}

export function formatGroups(groups: number[]): string {
  return groups.join('+')
}

/** "2+2+3" (also "2 2 3" or "2,2,3") -> [2, 2, 3]; null when invalid or too long. */
export function parseGroups(text: string): number[] | null {
  const parts = text.trim().split(/[\s+,]+/).filter(Boolean)
  if (parts.length === 0) return null
  const groups = parts.map(p => (/^\d{1,2}$/.test(p) ? Number(p) : NaN))
  if (groups.some(g => !Number.isInteger(g) || g < 1)) return null
  const total = groups.reduce((a, b) => a + b, 0)
  return total <= MAX_BLOCKS ? groups : null
}

/**
 * Lay out a bar from groups: each group starts with an accent. Click patterns are
 * kept from the existing grid by position (the last pattern fills new beats).
 */
export function buildGrid(groups: number[], clicksFrom: BeatGrid = []): BeatGrid {
  const grid: BeatGrid = []
  let i = 0
  for (const size of groups) {
    for (let k = 0; k < size; k++, i++) {
      const src = clicksFrom[i] ?? clicksFrom[clicksFrom.length - 1]
      const beat = createBeat(k === 0 ? 'accent' : 'normal', src?.clicks.length ?? 1)
      if (src) beat.clicks = [...src.clicks]
      grid.push(beat)
    }
  }
  return grid
}

export interface MeterPreset {
  /** The label shown for the bar, such as "6/8". Only a label. */
  name: string
  /** Accent groups, counted in beats. */
  groups: number[]
  /** Clicks in every beat (compound meters count a dotted beat as 3 clicks). */
  clicks: number
}

/** One tap sets beats, clicks per beat and accents. BPM always counts the beats. */
export const METER_PRESETS: MeterPreset[] = [
  { name: '4/4', groups: [4], clicks: 1 },
  { name: '3/4', groups: [3], clicks: 1 },
  { name: '2/4', groups: [2], clicks: 1 },
  { name: '5/4', groups: [3, 2], clicks: 1 },
  { name: '6/8', groups: [2], clicks: 3 },
  { name: '7/8', groups: [2, 2, 3], clicks: 1 },
  { name: '9/8', groups: [3], clicks: 3 },
  { name: '12/8', groups: [4], clicks: 3 },
]

export function presetGrid(preset: MeterPreset): BeatGrid {
  const grid = buildGrid(preset.groups)
  return grid.map(b => ({ ...b, clicks: new Array(preset.clicks).fill(true) }))
}

function sameNumbers(a: number[], b: number[]): boolean {
  return a.length === b.length && a.every((n, i) => n === b[i])
}

export function presetByName(name: string | null | undefined): MeterPreset | null {
  return METER_PRESETS.find(p => p.name === name) ?? null
}

function presetBeats(preset: MeterPreset): number {
  return preset.groups.reduce((a, b) => a + b, 0)
}

/** True when the bar still has the preset's number of beats and clicks per beat (accents may differ). */
function fitsPreset(grid: BeatGrid, preset: MeterPreset): boolean {
  return grid.length === presetBeats(preset) && uniformClickCount(grid) === preset.clicks
}

/** The preset whose beats, clicks and accents the bar matches exactly, if any. */
export function matchPreset(grid: BeatGrid): MeterPreset | null {
  const groups = groupsOf(grid)
  return METER_PRESETS.find(p => fitsPreset(grid, p) && sameNumbers(p.groups, groups)) ?? null
}

/**
 * The label shown for the bar (such as "6/8"). It is only a label: the last preset tapped
 * while the bar still has that preset's beats and clicks, else an exact preset match,
 * else the beat count. Tempo is always beats per minute, whatever the label says.
 */
export function meterLabel(grid: BeatGrid, name: string | null | undefined): string {
  const last = presetByName(name)
  if (last && fitsPreset(grid, last)) return last.name
  const match = matchPreset(grid)
  if (match) return match.name
  return `${grid.length} beat${grid.length === 1 ? '' : 's'}`
}
