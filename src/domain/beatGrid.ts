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

/** Which beat an edit applies to; null = every beat. */
export type BeatScope = number | null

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

export function prependBlock(grid: BeatGrid): BeatGrid {
  if (grid.length >= MAX_BLOCKS) return grid
  return [createBeat('normal', grid[0]?.clicks.length ?? 1), ...grid]
}

/** New beats inherit the click pattern of the last one so a bar stays uniform by default. */
export function appendBlock(grid: BeatGrid): BeatGrid {
  if (grid.length >= MAX_BLOCKS) return grid
  const last = grid[grid.length - 1]
  return [...grid, { state: 'normal', clicks: last ? [...last.clicks] : [true] }]
}

export function removeFirstBlock(grid: BeatGrid): BeatGrid {
  if (grid.length <= MIN_BLOCKS) return grid
  return grid.slice(1)
}

export function removeLastBlock(grid: BeatGrid): BeatGrid {
  if (grid.length <= MIN_BLOCKS) return grid
  return grid.slice(0, -1)
}

function mapScope(grid: BeatGrid, scope: BeatScope, fn: (b: Beat) => Beat): BeatGrid {
  return grid.map((b, i) => (scope === null || scope === i ? fn(b) : b))
}

/** Resize the click pattern of the scoped beats; existing toggles are kept, new clicks are on. */
export function setClickCount(grid: BeatGrid, scope: BeatScope, count: number): BeatGrid {
  const n = clamp(Math.round(count), MIN_CLICKS, MAX_CLICKS)
  return mapScope(grid, scope, b => ({
    ...b,
    clicks: Array.from({ length: n }, (_, s) => b.clicks[s] ?? true),
  }))
}

/** Flip one click; with scope null every beat is set to the opposite of the first beat's value. */
export function toggleClick(grid: BeatGrid, scope: BeatScope, clickIndex: number): BeatGrid {
  const ref = grid[scope ?? 0]
  if (!ref || clickIndex < 0 || clickIndex >= ref.clicks.length) return grid
  const next = !ref.clicks[clickIndex]
  return mapScope(grid, scope, b =>
    clickIndex < b.clicks.length
      ? { ...b, clicks: b.clicks.map((on, s) => (s === clickIndex ? next : on)) }
      : b,
  )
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

/** Accept the current shape and the legacy `BeatState[]` shape; null when unusable. */
export function validateGrid(raw: unknown): BeatGrid | null {
  if (!Array.isArray(raw) || raw.length < MIN_BLOCKS || raw.length > MAX_BLOCKS) return null
  const grid: BeatGrid = []
  for (const item of raw) {
    if (typeof item === 'string') {
      if (!BEAT_STATES.includes(item as BeatState)) return null
      grid.push(createBeat(item as BeatState))
      continue
    }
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
