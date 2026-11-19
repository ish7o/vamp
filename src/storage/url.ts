import type { BeatGrid } from '../domain/beatGrid.ts'
import { createBeat } from '../domain/beatGrid.ts'
import type { BeatState } from '../domain/constants.ts'
import { MAX_BLOCKS, MAX_CLICKS } from '../domain/constants.ts'
import { clampBpm } from '../domain/bpm.ts'

export interface EncodedState {
  bpm: number
  /** Empty when the URL carried no usable grid. */
  grid: BeatGrid
}

/** The URL pieces that describe a bar; shared by `?b=&g=&c=&k=` and share links. */
export interface GridParts {
  /** One digit per beat: 0 silent, 1 accent, 2 normal, 3 ghost. */
  g: string
  /** Click counts: "3" when every beat has 3, else "1.2.3.1". Empty = every beat has 1. */
  c: string
  /** Muted clicks: per-beat 1/0 strings joined by "." (one token = same for every beat). Empty = none muted. */
  k: string
}

export function encodeToUrl(state: EncodedState): string {
  const params = new URLSearchParams()
  params.set('b', String(state.bpm))
  const parts = encodeGridParts(state.grid)
  params.set('g', parts.g)
  if (parts.c) params.set('c', parts.c)
  if (parts.k) params.set('k', parts.k)
  return `?${params.toString()}`
}

export function hasUrlParams(search: string): boolean {
  if (!search) return false
  const params = new URLSearchParams(search)
  return ['b', 'bpm', 'g', 'c', 'k'].some(k => params.has(k))
}

export interface DecodedState {
  /** Null when the URL has no usable tempo (`?b=` missing, empty or not a number). */
  bpm: number | null
  /** Empty when the URL carried no usable grid. */
  grid: BeatGrid
}

export function decodeFromUrl(search: string): DecodedState | null {
  if (!hasUrlParams(search)) return null
  const params = new URLSearchParams(search)

  const rawBpm = (params.get('b') ?? params.get('bpm') ?? '').trim()
  const bpmNum = rawBpm ? Number(rawBpm) : NaN
  const bpm = Number.isFinite(bpmNum) ? clampBpm(bpmNum) : null

  const grid = decodeGridParts({
    g: params.get('g') ?? '',
    c: params.get('c') ?? '',
    k: params.get('k') ?? '',
  })

  return { bpm, grid }
}

const STATE_MAP: Record<string, BeatState> = {
  '0': 'silent', '1': 'accent', '2': 'normal', '3': 'ghost',
}
const REV_MAP: Record<BeatState, string> = {
  silent: '0', accent: '1', normal: '2', ghost: '3',
}

export function encodeGridParts(grid: BeatGrid): GridParts {
  const g = grid.map(b => REV_MAP[b.state]).join('')

  const counts = grid.map(b => b.clicks.length)
  const c = counts.every(n => n === 1)
    ? ''
    : counts.every(n => n === counts[0]) ? String(counts[0]) : counts.join('.')

  const masks = grid.map(b => b.clicks.map(on => (on ? '1' : '0')).join(''))
  const k = grid.every(b => b.clicks.every(Boolean))
    ? ''
    : masks.every(m => m === masks[0]) ? masks[0] : masks.join('.')

  return { g, c, k }
}

/** Tolerant: unknown state codes become `normal`; bad counts/masks fall back to one open click. */
export function decodeGridParts(parts: GridParts): BeatGrid {
  const states = parts.g.split('').slice(0, MAX_BLOCKS).map(ch => STATE_MAP[ch] ?? 'normal')
  if (states.length === 0) return []

  const counts = splitPerBeat(parts.c, states.length)
  const masks = splitPerBeat(parts.k, states.length)

  return states.map((state, i) => {
    const n = clampCount(Number(counts[i]))
    const beat = createBeat(state, n)
    const mask = masks[i] ?? ''
    if (/^[01]+$/.test(mask)) {
      beat.clicks = beat.clicks.map((_, s) => mask[s] !== '0')
    }
    return beat
  })
}

/** One token applies to every beat; otherwise tokens are per beat. */
function splitPerBeat(raw: string, beatCount: number): string[] {
  if (!raw) return new Array(beatCount).fill('')
  const tokens = raw.split('.')
  return tokens.length === 1 ? new Array(beatCount).fill(tokens[0]) : tokens
}

function clampCount(n: number): number {
  return Number.isInteger(n) && n >= 1 ? Math.min(n, MAX_CLICKS) : 1
}
