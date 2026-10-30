import type { Album, Song } from '../domain/library.ts'
import { validateAlbum, validateSong } from '../domain/library.ts'
import { decodeGridParts, encodeGridParts } from './url.ts'

/** `?shared=true&data=<payload>` carries one song or one album. */
export const SHARE_FLAG = 'shared'
export const SHARE_DATA = 'data'

export type SharedPayload =
  | { kind: 'song'; song: Song }
  | { kind: 'album'; album: Album }

/** Decompressed JSON larger than this is refused, so a tiny link cannot inflate into memory. */
const MAX_JSON_BYTES = 512 * 1024
const MAX_DATA_LENGTH = 100_000

// song  = [title, bpm, g, c, k, meterName, practice?]
// album = [name, song[]]
type SongTuple = [string, number, string, string, string, string, unknown?]
type AlbumTuple = [string, SongTuple[]]
type Envelope = { v: 1; t: 's'; d: SongTuple } | { v: 1; t: 'a'; d: AlbumTuple }

function songToTuple(song: Song): SongTuple {
  const parts = encodeGridParts(song.grid)
  const tuple: SongTuple = [song.title, song.bpm, parts.g, parts.c, parts.k, song.meterName ?? '']
  if (song.practice) tuple.push(song.practice)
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
    practice,
    grid: decodeGridParts({ g, c, k }),
  })
}

export async function encodeShareLink(base: string, payload: SharedPayload): Promise<string> {
  const envelope: Envelope = payload.kind === 'song'
    ? { v: 1, t: 's', d: songToTuple(payload.song) }
    : { v: 1, t: 'a', d: [payload.album.name, payload.album.songs.map(songToTuple)] }
  const data = await pack(new TextEncoder().encode(JSON.stringify(envelope)))
  const params = new URLSearchParams({ [SHARE_FLAG]: 'true', [SHARE_DATA]: data })
  return `${base}?${params.toString()}`
}

export function hasShareParams(search: string): boolean {
  const params = new URLSearchParams(search)
  return params.get(SHARE_FLAG) === 'true' && params.has(SHARE_DATA)
}

/** Null for any link that is malformed, oversized or contains nothing usable. */
export async function decodeShareParams(search: string): Promise<SharedPayload | null> {
  if (!hasShareParams(search)) return null
  const data = new URLSearchParams(search).get(SHARE_DATA) ?? ''
  if (data.length > MAX_DATA_LENGTH) return null
  try {
    const envelope = JSON.parse(new TextDecoder().decode(await unpack(data))) as Envelope
    if (!envelope || envelope.v !== 1) return null
    if (envelope.t === 's') {
      const song = tupleToSong(envelope.d)
      return song ? { kind: 'song', song } : null
    }
    if (envelope.t === 'a' && Array.isArray(envelope.d) && Array.isArray(envelope.d[1])) {
      const songs = envelope.d[1].map(tupleToSong).filter((s): s is Song => s !== null)
      const album = validateAlbum({ name: envelope.d[0], songs })
      return album && album.songs.length > 0 ? { kind: 'album', album } : null
    }
  } catch (_) {}
  return null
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
  throw new Error('unsupported share encoding')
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
      throw new Error('share payload too large')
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
