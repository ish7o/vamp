import type { Album, Song } from '../domain/library.ts'
import { validateAlbum, validateSong } from '../domain/library.ts'
import type { Practice } from '../domain/practice.ts'
import { SCHEMA } from './format.ts'
import { decodeGridParts, encodeGridParts } from './url.ts'

/**
 * A share link carries one song or one album in the fragment: `<base>#s=<payload>`.
 * The fragment never reaches the server, so long albums can't hit URL length limits.
 */
export const SHARE_HASH = 's'

export type SharedPayload =
  | { kind: 'song'; song: Song }
  | { kind: 'album'; album: Album }

export type ShareProblem = 'corrupt' | 'too-large' | 'newer' | 'unsupported'

export type ShareResult = { ok: true; payload: SharedPayload } | { ok: false; reason: ShareProblem }

/** Decompressed JSON larger than this is refused, so a tiny link cannot inflate into memory. */
const MAX_JSON_BYTES = 512 * 1024
const MAX_DATA_LENGTH = 100_000

// song  = [title, bpm, g, c, k, meterName, practice?]; a song's best tempo and notes are personal and never go in a link
// album = [name, song[]]
// `practice` is present when the song saved practice settings, and holds only the values that
// differ from LINK_DEFAULTS: { r?: ramp, m?: mute, l?: subdivision ladder, d?: duration, a?: 1 (auto-advance) }.
type PracticeDiff = { r?: Record<string, unknown>; m?: Record<string, unknown>; l?: Record<string, unknown>; d?: Record<string, unknown>; a?: 1 }
type SongTuple = [string, number, string, string, string, string, PracticeDiff?]
type AlbumTuple = [string, SongTuple[]]
type Envelope = { v: number; t: 's'; d: SongTuple } | { v: number; t: 'a'; d: AlbumTuple }

/**
 * Frozen: what a value left out of a link means. These must never change once released, even
 * when the app's own defaults do; a new field gets a new key instead.
 */
const LINK_DEFAULTS = {
  r: { active: false, step: 2, unit: 'bars', every: 4, targetBpm: 140, toMax: false, then: 'stay' },
  m: { active: false, barsOn: 4, barsOff: 2, random: false, chance: 25 },
  d: { active: false, value: 4, unit: 'bars' },
  l: { active: false, from: 1, to: 4, every: 2, then: 'stay' },
} as const

function diff(value: object, defaults: Record<string, unknown>): Record<string, unknown> | undefined {
  const out: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(value)) {
    if (v !== undefined && v !== defaults[k]) out[k] = v
  }
  return Object.keys(out).length > 0 ? out : undefined
}

function practiceToDiff(p: Practice): PracticeDiff {
  const out: PracticeDiff = {}
  const r = diff(p.ramp, LINK_DEFAULTS.r)
  const m = diff(p.mute, LINK_DEFAULTS.m)
  const d = diff(p.duration, LINK_DEFAULTS.d)
  const l = diff(p.ladder, LINK_DEFAULTS.l)
  if (r) out.r = r
  if (m) out.m = m
  if (l) out.l = l
  if (d) out.d = d
  if (p.autoAdvance) out.a = 1
  return out
}

function diffToPractice(raw: unknown): unknown {
  if (!raw || typeof raw !== 'object') return undefined
  const o = raw as Record<string, unknown>
  const part = (key: 'r' | 'm' | 'd' | 'l') => ({ ...LINK_DEFAULTS[key], ...(o[key] && typeof o[key] === 'object' ? o[key] as object : {}) })
  return { ramp: part('r'), mute: part('m'), ladder: part('l'), duration: part('d'), autoAdvance: o.a === 1 }
}

function songToTuple(song: Song): SongTuple {
  const parts = encodeGridParts(song.grid)
  const tuple: SongTuple = [song.title, song.bpm, parts.g, parts.c, parts.k, song.meterName ?? '']
  if (song.practice) tuple.push(practiceToDiff(song.practice))
  return tuple
}

function tupleToSong(raw: unknown): Song | null {
  if (!Array.isArray(raw) || raw.length < 6) return null
  const [title, bpm, g, c, k, meterName, practice] = raw
  if (typeof g !== 'string' || typeof c !== 'string' || typeof k !== 'string') return null
  return validateSong({
    title,
    bpm,
    meterName: typeof meterName === 'string' ? meterName : undefined,
    practice: diffToPractice(practice),
    grid: decodeGridParts({ g, c, k }),
  })
}

export async function encodeShareLink(base: string, payload: SharedPayload): Promise<string> {
  const envelope: Envelope = payload.kind === 'song'
    ? { v: SCHEMA, t: 's', d: songToTuple(payload.song) }
    : { v: SCHEMA, t: 'a', d: [payload.album.name, payload.album.songs.map(songToTuple)] }
  const data = await pack(new TextEncoder().encode(JSON.stringify(envelope)))
  return `${base}#${SHARE_HASH}=${data}`
}

/** The payload text of a `#s=` fragment (with or without the leading '#'), or null. */
export function shareData(hash: string): string | null {
  const params = new URLSearchParams(hash.replace(/^#/, ''))
  return params.get(SHARE_HASH)
}

/** Null when the fragment carries no share link; otherwise the song or album, or why not. */
export async function decodeShareHash(hash: string): Promise<ShareResult | null> {
  const data = shareData(hash)
  if (data === null) return null
  if (data.length > MAX_DATA_LENGTH) return { ok: false, reason: 'too-large' }
  let envelope: Envelope
  try {
    envelope = JSON.parse(new TextDecoder().decode(await unpack(data))) as Envelope
  } catch (e) {
    const reason = (e as Error)?.message
    return { ok: false, reason: reason === 'too-large' || reason === 'unsupported' ? reason : 'corrupt' }
  }
  if (!envelope || typeof envelope.v !== 'number') return { ok: false, reason: 'corrupt' }
  if (envelope.v > SCHEMA) return { ok: false, reason: 'newer' }
  if (envelope.t === 's') {
    const song = tupleToSong(envelope.d)
    return song ? { ok: true, payload: { kind: 'song', song } } : { ok: false, reason: 'corrupt' }
  }
  if (envelope.t === 'a' && Array.isArray(envelope.d) && Array.isArray(envelope.d[1])) {
    const songs = envelope.d[1].map(tupleToSong).filter((s): s is Song => s !== null)
    const album = validateAlbum({ name: envelope.d[0], songs })
    if (album && album.songs.length > 0) return { ok: true, payload: { kind: 'album', album } }
  }
  return { ok: false, reason: 'corrupt' }
}

// Payload = "z" + base64url(deflate-raw) when CompressionStream exists, else "r" + base64url(raw).

async function pack(bytes: Uint8Array): Promise<string> {
  if (typeof CompressionStream !== 'undefined') {
    try {
      return 'z' + toBase64Url(await pipe(bytes, new CompressionStream('deflate-raw')))
    } catch (_) {}
  }
  return 'r' + toBase64Url(bytes)
}

async function unpack(data: string): Promise<Uint8Array> {
  const bytes = fromBase64Url(data.slice(1))
  if (data[0] === 'r') return bytes
  if (data[0] === 'z' && typeof DecompressionStream !== 'undefined') {
    return pipe(bytes, new DecompressionStream('deflate-raw'), MAX_JSON_BYTES)
  }
  throw new Error(data[0] === 'z' ? 'unsupported' : 'corrupt')
}

async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream, maxBytes = Infinity): Promise<Uint8Array> {
  const writer = stream.writable.getWriter()
  const written = writer.write(bytes as BufferSource).then(() => writer.close())
  written.catch(() => {})
  const reader = stream.readable.getReader()
  const chunks: Uint8Array[] = []
  let total = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    total += value.length
    if (total > maxBytes) {
      await reader.cancel()
      throw new Error('too-large')
    }
    chunks.push(value)
  }
  const out = new Uint8Array(total)
  let offset = 0
  for (const chunk of chunks) {
    out.set(chunk, offset)
    offset += chunk.length
  }
  return out
}

function toBase64Url(bytes: Uint8Array): string {
  let bin = ''
  for (let i = 0; i < bytes.length; i += 0x8000) {
    bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function fromBase64Url(text: string): Uint8Array {
  const b64 = text.replace(/-/g, '+').replace(/_/g, '/')
  const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4))
  return Uint8Array.from(bin, ch => ch.charCodeAt(0))
}
