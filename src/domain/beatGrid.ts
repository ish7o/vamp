import type { BeatState } from './constants.ts'
import { NEXT_STATE } from './constants.ts'

/** A block = one beat, with one of 4 states: silent/accent/normal/ghost. */
export type BeatGrid = BeatState[]

export function createGrid(cellCount: number): BeatGrid {
  const grid: BeatGrid = new Array(cellCount).fill('normal')
  // accent the first block by default
  if (grid.length > 0) grid[0] = 'accent'
  return grid
}

export function cycleCell(grid: BeatGrid, index: number): BeatGrid {
  if (index < 0 || index >= grid.length) return grid
  const next = [...grid]
  next[index] = NEXT_STATE[next[index]]
  return next
}

export function prependBlock(grid: BeatGrid): BeatGrid {
  return ['normal', ...grid]
}

export function appendBlock(grid: BeatGrid): BeatGrid {
  return [...grid, 'normal']
}

export function removeFirstBlock(grid: BeatGrid): BeatGrid {
  if (grid.length <= 1) return grid
  return grid.slice(1)
}

export function removeLastBlock(grid: BeatGrid): BeatGrid {
  if (grid.length <= 1) return grid
  return grid.slice(0, -1)
}
