import type { BeatGrid } from './beatGrid.ts'
import { cloneGrid, validateGrid } from './beatGrid.ts'
import { clampBpm } from './bpm.ts'
import { MAX_CLICKS } from './constants.ts'
import type { Pulse } from './timeSignatures.ts'
import { DEFAULT_PULSE, buildGrid, validatePulse } from './timeSignatures.ts'

export interface Song {
  id: string
  title: string
  bpm: number
  pulse: Pulse
  grid: BeatGrid
}

export interface Album {
  id: string
  name: string
  songs: Song[]
}

/** Songs can live on their own (`songs`) or inside an album. */
export interface Library {
  songs: Song[]
  albums: Album[]
}

const MAX_NAME_LENGTH = 60
const MAX_SONGS_PER_LIST = 200
const MAX_ALBUMS = 100

export function newId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`
}

function cleanName(raw: unknown, fallback: string): string {
  const s = typeof raw === 'string' ? raw.trim().slice(0, MAX_NAME_LENGTH) : ''
  return s || fallback
}

function demoSong(
  id: string,
  title: string,
  bpm: number,
  groups: number[],
  pulse: Pulse,
  clicks: boolean[] = [true],
): Song {
  const grid = buildGrid(groups).map(b => ({ ...b, clicks: [...clicks] }))
  return { id, title, bpm, pulse, grid }
}

const QUARTER: Pulse = { note: 4, dotted: false }
const EIGHTH: Pulse = { note: 8, dotted: false }
const DOTTED_QUARTER: Pulse = { note: 4, dotted: true }

export const DEFAULT_LIBRARY: Library = {
  songs: [],
  albums: [
    {
      id: 'album-europe-2026',
      name: 'EUROPE TOUR 2026',
      songs: [
        demoSong('song-war-pigs', 'WAR PIGS', 92, [4], QUARTER),
        demoSong('song-tom-sawyer', 'TOM SAWYER', 176, [2, 2, 3], EIGHTH),
        demoSong('song-rosanna', 'ROSANNA', 84, [4], DOTTED_QUARTER, [true, false, true]),
        demoSong('song-whiplash', 'WHIPLASH', 215, [2, 2, 3], EIGHTH),
      ],
    },
    {
      id: 'album-warmups',
      name: 'RUDIMENT WARMUPS',
      songs: [
        demoSong('warmup-single-stroke', 'SINGLE STROKE ROLL', 130, [4], QUARTER, [true, true, true, true]),
        demoSong('warmup-paradiddle', 'PARADIDDLE-DIDDLE', 110, [3, 3], EIGHTH),
        demoSong('warmup-flam', 'FLAM ACCENTS', 95, [3], QUARTER, [true, true, true]),
      ],
    },
    {
      id: 'album-jazz',
      name: 'JAZZ TRIO REHEARSAL',
      songs: [
        demoSong('jazz-take-five', 'TAKE FIVE', 174, [3, 2], QUARTER),
        demoSong('jazz-all-blues', 'ALL BLUES', 140, [2], DOTTED_QUARTER, [true, false, true]),
        demoSong('jazz-autumn-leaves', 'AUTUMN LEAVES', 160, [4], QUARTER, [true, true]),
      ],
    },
  ],
}

export function cloneSong(song: Song, newIdentity = false): Song {
  return {
    id: newIdentity ? newId('song') : song.id,
    title: song.title,
    bpm: song.bpm,
    pulse: { ...song.pulse },
    grid: cloneGrid(song.grid),
  }
}

export function cloneAlbum(album: Album, newIdentity = false): Album {
  return {
    id: newIdentity ? newId('album') : album.id,
    name: album.name,
    songs: album.songs.map(s => cloneSong(s, newIdentity)),
  }
}

/** The list a cue/prev/next walks: an album's songs, or the loose songs when albumId is null. */
export function songsIn(library: Library, albumId: string | null): Song[] {
  if (albumId === null) return library.songs
  return library.albums.find(a => a.id === albumId)?.songs ?? []
}

export function findSong(library: Library, songId: string): { song: Song; albumId: string | null } | null {
  const loose = library.songs.find(s => s.id === songId)
  if (loose) return { song: loose, albumId: null }
  for (const album of library.albums) {
    const song = album.songs.find(s => s.id === songId)
    if (song) return { song, albumId: album.id }
  }
  return null
}

/** Wraps around; with nothing loaded, next is the first song and previous the last. */
export function adjacentSong(songs: Song[], currentId: string | null, delta: number): Song | null {
  if (songs.length === 0) return null
  const idx = songs.findIndex(s => s.id === currentId)
  if (idx === -1) return delta >= 0 ? songs[0] : songs[songs.length - 1]
  return songs[(idx + delta + songs.length) % songs.length]
}

export function addSong(library: Library, albumId: string | null, song: Song): Library {
  if (albumId === null) return { ...library, songs: [...library.songs, song] }
  return {
    ...library,
    albums: library.albums.map(a => (a.id === albumId ? { ...a, songs: [...a.songs, song] } : a)),
  }
}

export function removeSong(library: Library, songId: string): Library {
  return {
    songs: library.songs.filter(s => s.id !== songId),
    albums: library.albums.map(a => ({ ...a, songs: a.songs.filter(s => s.id !== songId) })),
  }
}

export function addAlbum(library: Library, album: Album): Library {
  return { ...library, albums: [...library.albums, album] }
}

export function removeAlbum(library: Library, albumId: string): Library {
  return { ...library, albums: library.albums.filter(a => a.id !== albumId) }
}

/** "NAME", "NAME (2)", "NAME (3)"... so imported albums never hide an existing one. */
export function uniqueAlbumName(library: Library, name: string): string {
  const taken = new Set(library.albums.map(a => a.name))
  if (!taken.has(name)) return name
  for (let n = 2; ; n++) {
    const candidate = `${name} (${n})`
    if (!taken.has(candidate)) return candidate
  }
}

export function validateSong(raw: unknown): Song | null {
  if (!raw || typeof raw !== 'object') return null
  const o = raw as Record<string, unknown>
  if (typeof o.bpm !== 'number' || !Number.isFinite(o.bpm)) return null
  const grid = validateGrid(o.grid)
  if (!grid) return null
  return {
    id: typeof o.id === 'string' && o.id ? o.id : newId('song'),
    title: cleanName(o.title, 'UNTITLED'),
    bpm: clampBpm(o.bpm),
    pulse: validatePulse(o.pulse),
    grid,
  }
}

function validateSongList(raw: unknown, seen: Set<string>): Song[] {
  if (!Array.isArray(raw)) return []
  const songs: Song[] = []
  for (const item of raw.slice(0, MAX_SONGS_PER_LIST)) {
    const song = validateSong(item)
    if (!song) continue
    if (seen.has(song.id)) song.id = newId('song')
    seen.add(song.id)
    songs.push(song)
  }
  return songs
}

export function validateAlbum(raw: unknown): Album | null {
  if (!raw || typeof raw !== 'object') return null
  const o = raw as Record<string, unknown>
  return {
    id: typeof o.id === 'string' && o.id ? o.id : newId('album'),
    name: cleanName(o.name, 'UNTITLED ALBUM'),
    songs: validateSongList(o.songs, new Set()),
  }
}

/** Null when `raw` is not a library at all, so callers can fall back to defaults. */
export function validateLibrary(raw: unknown): Library | null {
  if (!raw || typeof raw !== 'object') return null
  const o = raw as Record<string, unknown>
  if (!Array.isArray(o.songs) && !Array.isArray(o.albums)) return null
  const seenSongs = new Set<string>()
  const seenAlbums = new Set<string>()
  const albums: Album[] = []
  for (const item of (Array.isArray(o.albums) ? o.albums : []).slice(0, MAX_ALBUMS)) {
    const album = validateAlbum(item)
    if (!album) continue
    album.songs = album.songs.map(s => {
      if (seenSongs.has(s.id)) s.id = newId('song')
      seenSongs.add(s.id)
      return s
    })
    if (seenAlbums.has(album.id)) album.id = newId('album')
    seenAlbums.add(album.id)
    albums.push(album)
  }
  const songs = validateSongList(o.songs, seenSongs)
  return { songs, albums }
}

/**
 * Pre-library storage was an array of "setlists" whose songs had a BeatState[] grid,
 * one global clicksPerBeat/subClickMask pair and a "n/d" signature string.
 */
export function migrateLegacySetlists(raw: unknown): Library | null {
  if (!Array.isArray(raw)) return null
  const albums: Album[] = []
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue
    const o = item as Record<string, unknown>
    const songs: Song[] = []
    for (const s of Array.isArray(o.songs) ? o.songs : []) {
      const song = migrateLegacySong(s)
      if (song) songs.push(song)
    }
    albums.push({
      id: typeof o.id === 'string' && o.id ? o.id : newId('album'),
      name: cleanName(o.name, 'UNTITLED ALBUM'),
      songs,
    })
  }
  return albums.length > 0 ? { songs: [], albums } : null
}

function migrateLegacySong(raw: unknown): Song | null {
  if (!raw || typeof raw !== 'object') return null
  const o = raw as Record<string, unknown>
  const grid = validateGrid(o.grid)
  if (!grid || typeof o.bpm !== 'number' || !Number.isFinite(o.bpm)) return null
  const count = typeof o.clicksPerBeat === 'number' && Number.isInteger(o.clicksPerBeat)
    ? Math.max(1, Math.min(MAX_CLICKS, o.clicksPerBeat))
    : 1
  const mask = Array.isArray(o.subClickMask) && o.subClickMask.every(x => typeof x === 'boolean')
    ? (o.subClickMask as boolean[])
    : []
  const clicks = Array.from({ length: count }, (_, i) => mask[i] ?? true)
  const den = typeof o.sig === 'string' ? Number(o.sig.split('/')[1]) : NaN
  const pulse = validatePulse({ note: Number.isFinite(den) ? den : DEFAULT_PULSE.note, dotted: false })
  return {
    id: typeof o.id === 'string' && o.id ? o.id : newId('song'),
    title: cleanName(o.title, 'UNTITLED'),
    bpm: clampBpm(o.bpm),
    pulse,
    grid: grid.map(b => ({ ...b, clicks: [...clicks] })),
  }
}


export type SongDestination =
  | { kind: 'loose' }
  | { kind: 'album'; albumId: string }
  | { kind: 'new-album'; name: string }

/** Imports always get fresh ids so a shared copy can never overwrite or alias a local song. */
export function saveImportedSong(
  library: Library,
  song: Song,
  destination: SongDestination,
): { library: Library; song: Song; albumId: string | null } {
  const copy = cloneSong(song, true)
  if (destination.kind === 'album' && library.albums.some(a => a.id === destination.albumId)) {
    return { library: addSong(library, destination.albumId, copy), song: copy, albumId: destination.albumId }
  }
  if (destination.kind === 'new-album') {
    const album: Album = {
      id: newId('album'),
      name: uniqueAlbumName(library, cleanName(destination.name, copy.title)),
      songs: [copy],
    }
    return { library: addAlbum(library, album), song: copy, albumId: album.id }
  }
  return { library: addSong(library, null, copy), song: copy, albumId: null }
}

export function saveImportedAlbum(library: Library, album: Album): { library: Library; album: Album } {
  const copy = cloneAlbum(album, true)
  copy.name = uniqueAlbumName(library, copy.name)
  return { library: addAlbum(library, copy), album: copy }
}
