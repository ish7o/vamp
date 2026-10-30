import type { BeatGrid } from './beatGrid.ts'
import { createBeat, uniformClickCount } from './beatGrid.ts'
import { MAX_BLOCKS } from './constants.ts'

/**
 * The note the BPM counts. A beat lasts one pulse; the time signature shown to
 * the user is derived from the pulse and the number of beats (2 dotted quarters = 6/8).
 */
export interface Pulse {
  note: number
  dotted: boolean
}

export const PULSE_NOTES = [2, 4, 8, 16] as const
export const DEFAULT_PULSE: Pulse = { note: 4, dotted: false }

export function validatePulse(raw: unknown): Pulse {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_PULSE }
  const o = raw as Record<string, unknown>
  const note = (PULSE_NOTES as readonly number[]).includes(o.note as number) ? (o.note as number) : DEFAULT_PULSE.note
  return { note, dotted: o.dotted === true }
}

export function formatTimeSig(beatCount: number, pulse: Pulse): string {
  return pulse.dotted ? `${beatCount * 3}/${pulse.note * 2}` : `${beatCount}/${pulse.note}`
}

export function formatPulse(pulse: Pulse): string {
  return `1/${pulse.note}${pulse.dotted ? '.' : ''}`
}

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
  name: string
  groups: number[]
  pulse: Pulse
  /** Clicks in every beat; compound meters count dotted beats split in 3. */
  clicks: number
}

const QUARTER: Pulse = { note: 4, dotted: false }
const EIGHTH: Pulse = { note: 8, dotted: false }
const DOTTED_QUARTER: Pulse = { note: 4, dotted: true }

export const METER_PRESETS: MeterPreset[] = [
  { name: '4/4', groups: [4], pulse: QUARTER, clicks: 1 },
  { name: '3/4', groups: [3], pulse: QUARTER, clicks: 1 },
  { name: '2/4', groups: [2], pulse: QUARTER, clicks: 1 },
  { name: '5/4', groups: [3, 2], pulse: QUARTER, clicks: 1 },
  { name: '6/8', groups: [2], pulse: DOTTED_QUARTER, clicks: 3 },
  { name: '7/8', groups: [2, 2, 3], pulse: EIGHTH, clicks: 1 },
  { name: '9/8', groups: [3], pulse: DOTTED_QUARTER, clicks: 3 },
  { name: '12/8', groups: [4], pulse: DOTTED_QUARTER, clicks: 3 },
]

export function presetGrid(preset: MeterPreset): BeatGrid {
  const grid = buildGrid(preset.groups)
  return grid.map(b => ({ ...b, clicks: new Array(preset.clicks).fill(true) }))
}

export function detectPreset(grid: BeatGrid, pulse: Pulse): MeterPreset | null {
  const groups = groupsOf(grid)
  return METER_PRESETS.find(p =>
    p.pulse.note === pulse.note &&
    p.pulse.dotted === pulse.dotted &&
    sameNumbers(p.groups, groups),
  ) ?? null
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
