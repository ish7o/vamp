import type { BeatGrid } from '../domain/beatGrid.ts'
import {
  appendBlock,
  clampSelection,
  cloneGrid,
  cycleCell,
  removeLastBlock,
  stepClickCount,
  toggleClick,
  toggleInSelection,
} from '../domain/beatGrid.ts'
import type { BarModel } from './ctrl.ts'

export interface DraftBar extends BarModel {
  /** Start over from another bar (selection cleared). */
  load: (grid: BeatGrid) => void
}

/**
 * A bar edited away from the Deck (a preset in Settings): same tap/hold/click rules as the Deck's bar,
 * through the same pure grid operations, but no clock, no Undo toasts and nothing playing.
 */
export function createDraftBar(initial: BeatGrid, label: () => string): DraftBar {
  let grid = $state(cloneGrid(initial))
  let picked = $state<number[]>([])
  const selection = $derived(clampSelection(picked, grid.length))

  return {
    get grid() { return grid },
    get selection() { return selection },
    get focus() { return selection[0] ?? 0 },
    get label() { return label() },
    playing: null,
    tapBeat: (index) => {
      if (selection.length > 0) picked = toggleInSelection(selection, index)
      else grid = cycleCell(grid, index)
    },
    toggleSelect: (index) => {
      if (index >= 0 && index < grid.length) picked = toggleInSelection(selection, index)
    },
    addBeat: () => { grid = appendBlock(grid) },
    removeLastBeat: () => {
      grid = removeLastBlock(grid)
      picked = clampSelection(picked, grid.length)
    },
    stepClicks: (delta) => { grid = stepClickCount(grid, selection, delta) },
    toggleClick: (index) => { grid = toggleClick(grid, selection, index) },
    load: (next) => {
      grid = cloneGrid(next)
      picked = []
    },
  }
}
