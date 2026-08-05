import type { BeatGrid } from '../domain/beatGrid.ts'
import type { BeatState } from '../domain/constants.ts'
import { BPM_DEFAULT } from '../domain/bpm.ts'

export interface EncodedState {
  bpm: number
  div: string // e.g. "8th"
  grid: BeatGrid
}

export function encodeToUrl(state: EncodedState): string {
  const params = new URLSearchParams()
  params.set('b', String(state.bpm))
  params.set('d', state.div)
  params.set('g', encodeGrid(state.grid))
  return `?${params.toString()}`
}

export function decodeFromUrl(search: string): EncodedState | null {
  const params = new URLSearchParams(search)
  const bpm = Number(params.get('b')) || BPM_DEFAULT
  const div = params.get('d') || 'Quarter'
  const raw = params.get('g')
  const grid = raw ? decodeGrid(raw) : []
  return { bpm, div, grid }
}

const STATE_MAP: Record<string, BeatState> = {
  '0': 'silent', '1': 'accent', '2': 'normal', '3': 'ghost',
}
const REV_MAP: Record<BeatState, string> = {
  silent: '0', accent: '1', normal: '2', ghost: '3',
}

function encodeGrid(grid: BeatGrid): string {
  return grid.map(s => REV_MAP[s]).join('')
}

function decodeGrid(raw: string): BeatGrid {
  return raw.split('').map(c => STATE_MAP[c] ?? 'normal')
}
