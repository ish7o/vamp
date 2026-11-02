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

/** Selected beats the bar still has (a shorter bar drops the rest). */
export function clampSelection(selection: BeatScope, length: number): number[] {
  return selection.filter(i => i < length)
}

/** Add or remove a beat from the selection, kept ascending; an empty selection ends selection mode. */
export function toggleInSelection(selection: BeatScope, index: number): number[] {
  return selection.includes(index) ? selection.filter(i => i !== index) : [...selection, index].sort((a, b) => a - b)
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

/** One click more or fewer than the shown beat (the first selected, or beat 1), applied as `setClickCount` does. */
export function stepClickCount(grid: BeatGrid, scope: BeatScope, delta: number): BeatGrid {
  const base = grid[scope[0] ?? 0]?.clicks.length ?? 1
  return setClickCount(grid, scope, base + delta)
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

function clamp(n: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, n))
}
