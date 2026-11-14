import type { BeatGrid } from './beatGrid.ts'
import { cloneGrid, createBeat, validateGrid } from './beatGrid.ts'

/** Accent-delimited beat groups, e.g. 7/8 with accents on 1, 3, 5 -> [2, 2, 3]. */
export function groupsOf(grid: BeatGrid): number[] {
  const groups: number[] = []
  grid.forEach((beat, i) => {
    if (i === 0 || beat.state === 'accent') groups.push(1)
    else groups[groups.length - 1]++
  })
  return groups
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

/** A saved bar the Deck can load in one tap. The user names and edits these in Settings. */
export interface MeterPreset {
  /** The chip text and bar label, such as "6/8" or "Shuffle". Only a label. */
  name: string
  /** The exact bar: beats, accents and clicks. */
  grid: BeatGrid
}

export const MAX_PRESETS = 8
export const PRESET_NAME_MAX = 8

/** Beats (as accent groups) and clicks per beat; compound meters count a dotted beat as 3 clicks. */
const DEFAULT_TABLE: [string, number[], number][] = [
  ['4/4', [4], 1],
  ['3/4', [3], 1],
  ['2/4', [2], 1],
  ['5/4', [3, 2], 1],
  ['6/8', [2], 3],
  ['7/8', [2, 2, 3], 1],
  ['9/8', [3], 3],
  ['12/8', [4], 3],
]

export const DEFAULT_PRESETS: MeterPreset[] = DEFAULT_TABLE.map(([name, groups, clicks]) => ({
  name,
  grid: buildGrid(groups).map(b => ({ ...b, clicks: new Array<boolean>(clicks).fill(true) })),
}))

export function clonePresets(presets: MeterPreset[]): MeterPreset[] {
  return presets.map(p => ({ name: p.name, grid: cloneGrid(p.grid) }))
}

function sameGrid(a: BeatGrid, b: BeatGrid): boolean {
  return a.length === b.length && a.every((beat, i) => beat.state === b[i].state && beat.clicks.join() === b[i].clicks.join())
}

export function presetByName(name: string | null | undefined, presets: MeterPreset[]): MeterPreset | null {
  return presets.find(p => p.name === name) ?? null
}

/** True when the bar still has the preset's beats and each beat's click count (accents and muted clicks may differ). */
function fitsPreset(grid: BeatGrid, preset: MeterPreset): boolean {
  return grid.length === preset.grid.length && grid.every((b, i) => b.clicks.length === preset.grid[i].clicks.length)
}

/** The preset the bar matches exactly (sounds and clicks), if any. */
export function matchPreset(grid: BeatGrid, presets: MeterPreset[]): MeterPreset | null {
  return presets.find(p => sameGrid(grid, p.grid)) ?? null
}

/**
 * The label shown for the bar (such as "6/8"). It is only a label: the last preset tapped
 * while the bar still has that preset's beats and clicks, else an exact preset match,
 * else the beat count. Tempo is always beats per minute, whatever the label says.
 */
export function meterLabel(grid: BeatGrid, name: string | null | undefined, presets: MeterPreset[]): string {
  const last = presetByName(name, presets)
  if (last && fitsPreset(grid, last)) return last.name
  const match = matchPreset(grid, presets)
  if (match) return match.name
  return `${grid.length} beat${grid.length === 1 ? '' : 's'}`
}

/** A short description of a bar, e.g. "7 beats · 2+2+3 · 1 click" (accent groups only when there are several). */
export function barSummary(grid: BeatGrid): string {
  const beats = `${grid.length} beat${grid.length === 1 ? '' : 's'}`
  const groups = groupsOf(grid)
  const counts = new Set(grid.map(b => b.clicks.length))
  const n = grid[0]?.clicks.length ?? 1
  const clicks = counts.size > 1 ? 'mixed clicks' : `${n} click${n === 1 ? '' : 's'}`
  return [beats, groups.length > 1 ? groups.join('+') : null, clicks].filter(Boolean).join(' · ')
}

/** Trimmed and cut to the length a chip can show. */
export function cleanPresetName(raw: string): string {
  return raw.trim().slice(0, PRESET_NAME_MAX)
}

/** Why a name cannot be used (empty, or taken by another preset), or null when it is fine. */
export function presetNameProblem(name: string, presets: MeterPreset[], editing: number | null): string | null {
  const clean = cleanPresetName(name)
  if (!clean) return 'Give the preset a name.'
  if (presets.some((p, i) => i !== editing && p.name === clean)) return `A preset is already called ${clean}.`
  return null
}

/** Replace the preset at `index`, or add one at the end when `index` is null (ignored once full). */
export function upsertPreset(presets: MeterPreset[], index: number | null, preset: MeterPreset): MeterPreset[] {
  const next = { name: cleanPresetName(preset.name), grid: cloneGrid(preset.grid) }
  if (index === null) return presets.length >= MAX_PRESETS ? presets : [...presets, next]
  return presets.map((p, i) => (i === index ? next : p))
}

export function removePreset(presets: MeterPreset[], index: number): MeterPreset[] {
  return presets.filter((_, i) => i !== index)
}

export function movePreset(presets: MeterPreset[], index: number, delta: -1 | 1): MeterPreset[] {
  const to = index + delta
  if (index < 0 || index >= presets.length || to < 0 || to >= presets.length) return presets
  const next = [...presets]
  ;[next[index], next[to]] = [next[to], next[index]]
  return next
}

/**
 * At most 8 presets with unique, non-empty names and valid bars. An unusable preset is
 * skipped on its own; the defaults come back only when nothing usable is left.
 */
export function validatePresets(raw: unknown): MeterPreset[] {
  if (!Array.isArray(raw)) return clonePresets(DEFAULT_PRESETS)
  const out: MeterPreset[] = []
  for (const item of raw) {
    if (out.length >= MAX_PRESETS) break
    if (!item || typeof item !== 'object') continue
    const o = item as Record<string, unknown>
    const name = typeof o.name === 'string' ? cleanPresetName(o.name) : ''
    const grid = validateGrid(o.grid)
    if (!name || !grid || out.some(p => p.name === name)) continue
    out.push({ name, grid })
  }
  return out.length === 0 && raw.length > 0 ? clonePresets(DEFAULT_PRESETS) : out
}
