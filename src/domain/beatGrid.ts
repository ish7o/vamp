import type { BeatState } from './constants.ts'
import { BEAT_STATES, MAX_BLOCKS, MAX_CLICKS, MIN_BLOCKS, MIN_CLICKS, NEXT_STATE } from './constants.ts'

/**
 * One beat (a pulse of the bar). `state` is the sound of its first click;
 * `clicks` is its own subdivision: length = click count, false = muted click.
 */
export interface Beat {
  state: BeatState
  clicks: boolean[]
}

export type BeatGrid = Beat[]

/** What tapping a beat in the grid does: cycle its sound, or select it for click editing. */
export type GridMode = 'state' | 'clicks'

export type ClickMacro = 'all' | 'dotted' | 'shuffle' | 'upbeat'

/**
 * The selected beats an edit applies to, ascending; the first one is the beat whose clicks are shown.
 * Empty = no selection = every beat.
 */
export type BeatScope = readonly number[]

export function createBeat(state: BeatState = 'normal', clickCount = 1): Beat {
  return { state, clicks: new Array(clamp(clickCount, MIN_CLICKS, MAX_CLICKS)).fill(true) }
}

export function createGrid(cellCount: number, clickCount = 1): BeatGrid {
  const grid: BeatGrid = Array.from({ length: cellCount }, () => createBeat('normal', clickCount))
  // accent the first block by default
  if (grid.length > 0) grid[0] = createBeat('accent', clickCount)
  return grid
}

export function cloneGrid(grid: BeatGrid): BeatGrid {
  return grid.map(b => ({ state: b.state, clicks: [...b.clicks] }))
}

export function cycleCell(grid: BeatGrid, index: number): BeatGrid {
  if (index < 0 || index >= grid.length) return grid
  return grid.map((b, i) => (i === index ? { ...b, state: NEXT_STATE[b.state] } : b))
}

/** New beats inherit the click pattern of the last one so a bar stays uniform by default. */
export function appendBlock(grid: BeatGrid): BeatGrid {
  if (grid.length >= MAX_BLOCKS) return grid
  const last = grid[grid.length - 1]
  return [...grid, { state: 'normal', clicks: last ? [...last.clicks] : [true] }]
}

export function removeLastBlock(grid: BeatGrid): BeatGrid {
  if (grid.length <= MIN_BLOCKS) return grid
  return grid.slice(0, -1)
}

function mapScope(grid: BeatGrid, scope: BeatScope, fn: (b: Beat) => Beat): BeatGrid {
  return grid.map((b, i) => (scope.length === 0 || scope.includes(i) ? fn(b) : b))
}

/** Every scoped beat gets a copy of `clicks`. */
function withClicks(grid: BeatGrid, scope: BeatScope, clicks: boolean[]): BeatGrid {
  return mapScope(grid, scope, b => ({ ...b, clicks: [...clicks] }))
}

/**
 * Selected beats: resize the first one's click pattern (existing toggles kept, new clicks on) and give
 * every selected beat that full pattern. No selection: every beat is resized, keeping its own toggles.
 */
export function setClickCount(grid: BeatGrid, scope: BeatScope, count: number): BeatGrid {
  const n = clamp(Math.round(count), MIN_CLICKS, MAX_CLICKS)
  const resize = (clicks: boolean[]) => Array.from({ length: n }, (_, s) => clicks[s] ?? true)
  if (scope.length === 0) return grid.map(b => ({ ...b, clicks: resize(b.clicks) }))
  const ref = grid[scope[0]]
  if (!ref) return grid
  return withClicks(grid, scope, resize(ref.clicks))
}

/**
 * Selected beats: flip one click of the first one and give every selected beat that full pattern.
 * No selection: that click is set in every beat to the opposite of beat 1's value.
 */
export function toggleClick(grid: BeatGrid, scope: BeatScope, clickIndex: number): BeatGrid {
  const ref = grid[scope[0] ?? 0]
  if (!ref || clickIndex < 0 || clickIndex >= ref.clicks.length) return grid
  if (scope.length > 0) return withClicks(grid, scope, ref.clicks.map((on, s) => (s === clickIndex ? !on : on)))
  const next = !ref.clicks[clickIndex]
  return grid.map(b =>
    clickIndex < b.clicks.length ? { ...b, clicks: b.clicks.map((on, s) => (s === clickIndex ? next : on)) } : b,
  )
}

/** True when the scoped beats (all beats without a selection) do not share one click pattern. */
export function scopeClicksDiffer(grid: BeatGrid, scope: BeatScope): boolean {
  const idx = scope.length > 0 ? scope : grid.map((_, i) => i)
  const first = grid[idx[0]]?.clicks.join()
  return idx.some(i => grid[i] && grid[i].clicks.join() !== first)
}

export function applyClickMacro(grid: BeatGrid, scope: BeatScope, macro: ClickMacro): BeatGrid {
  return mapScope(grid, scope, b => ({ ...b, clicks: macroPattern(b.clicks.length, macro) }))
}

export function macroPattern(n: number, macro: ClickMacro): boolean[] {
  const all = new Array<boolean>(n).fill(true)
  switch (macro) {
    case 'all':
      return all
    case 'dotted':
      return n >= 4 ? all.map((_, i) => i % 4 === 0 || i % 4 === 3) : all.map((_, i) => i === 0)
    case 'shuffle':
      if (n === 3 || n === 6) return all.map((_, i) => i % 3 !== 1)
      return n >= 4 ? all.map((_, i) => i % 4 === 0 || i % 4 === 2) : all.map((_, i) => i === 0)
    case 'upbeat':
      return all.map((_, i) => i !== 0)
  }
}

/** Null when `raw` is not a usable grid. */
export function validateGrid(raw: unknown): BeatGrid | null {
  if (!Array.isArray(raw) || raw.length < MIN_BLOCKS) return null
  const grid: BeatGrid = []
  for (const item of raw.slice(0, MAX_BLOCKS)) {
    if (!item || typeof item !== 'object') return null
    const o = item as Record<string, unknown>
    if (typeof o.state !== 'string' || !BEAT_STATES.includes(o.state as BeatState)) return null
    const clicks = Array.isArray(o.clicks) && o.clicks.length >= MIN_CLICKS && o.clicks.length <= MAX_CLICKS && o.clicks.every(x => typeof x === 'boolean')
      ? [...o.clicks] as boolean[]
      : [true]
    grid.push({ state: o.state as BeatState, clicks })
  }
  return grid
}

/** Gives every beat the click pattern of beat `from`. */
export function copyBeatClicks(grid: BeatGrid, from: number): BeatGrid {
  const src = grid[from]
  if (!src) return grid
  return grid.map(b => ({ ...b, clicks: [...src.clicks] }))
}

/** The click count every beat shares, or null when beats differ ("Mixed"). */
export function uniformClickCount(grid: BeatGrid): number | null {
  if (grid.length === 0) return null
  const n = grid[0].clicks.length
  return grid.every(b => b.clicks.length === n) ? n : null
}

export type AccentStyle = 'groups' | 'first' | 'every' | 'none'

/** Start index of every accent group, e.g. [2, 2, 3] -> [0, 2, 4]. */
function groupStarts(groups: number[]): Set<number> {
  const starts = new Set<number>()
  let at = 0
  for (const size of groups) { starts.add(at); at += size }
  return starts
}

function accentFor(style: AccentStyle, i: number, starts: Set<number>): BeatState {
  if (style === 'every') return 'accent'
  if (style === 'none') return 'normal'
  if (style === 'first') return i === 0 ? 'accent' : 'normal'
  return starts.has(i) ? 'accent' : 'normal'
}

/** Rewrites every beat's sound to an accent style; clicks are untouched. */
export function applyAccentStyle(grid: BeatGrid, style: AccentStyle, groups: number[]): BeatGrid {
  const starts = groupStarts(groups)
  return grid.map((b, i) => ({ ...b, state: accentFor(style, i, starts) }))
}

/** Which accent style the bar currently follows, or 'custom' when none fits. */
export function detectAccentStyle(grid: BeatGrid, groups: number[]): AccentStyle | 'custom' {
  const starts = groupStarts(groups)
  const matches = (style: AccentStyle) => grid.every((b, i) => b.state === accentFor(style, i, starts))
  // "beat 1 only" and "group starts" coincide for a single group; report the simpler one
  for (const style of ['none', 'every', 'first', 'groups'] as AccentStyle[]) if (matches(style)) return style
  return 'custom'
}

function clamp(n: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, n))
}
