import type { BeatGrid } from '../domain/beatGrid.ts'
import type { BeatState } from '../domain/constants.ts'
import { BPM_DEFAULT, clampBpm } from '../domain/bpm.ts'
import { NOTE_DIVISIONS } from '../domain/constants.ts'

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

export function hasUrlParams(search: string): boolean {
  if (!search) return false
  const params = new URLSearchParams(search)
  return params.has('b') || params.has('bpm') || params.has('d') || params.has('g')
}

export function decodeFromUrl(search: string): EncodedState | null {
  if (!hasUrlParams(search)) return null
  const params = new URLSearchParams(search)

  const rawBpm = params.get('b') ?? params.get('bpm')
  const bpmNum = rawBpm !== null ? Number(rawBpm) : NaN
  const bpm = !isNaN(bpmNum) ? clampBpm(bpmNum) : BPM_DEFAULT

  const rawDiv = params.get('d')
  const div = rawDiv && NOTE_DIVISIONS.some(d => d.label === rawDiv) ? rawDiv : 'Quarter'

  const rawGrid = params.get('g')
  const grid = rawGrid ? decodeGrid(rawGrid) : []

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
