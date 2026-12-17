import type { BeatGrid } from './beatGrid.ts'
import { cloneGrid, validateGrid } from './beatGrid.ts'
import { clampBpm } from './bpm.ts'
import { buildGrid } from './timeSignatures.ts'
import type { Practice } from './practice.ts'
import { clonePractice, practiceKey, validatePractice } from './practice.ts'

export interface Song {
  id: string
  title: string
  bpm: number
  grid: BeatGrid
  /** Name of the meter preset last used (the "6/8" label); the label is never a control. */
  meterName?: string
  /** Practice setup saved with the song (ramp, subdivision ladder, gap click, duration, auto-advance). */
  practice?: Practice
  /** The fastest tempo played cleanly, set by hand or from a ramp. Personal: never in share links. */
  bestBpm?: number
  /** Free notes. Personal: never in share links. */
  notes?: string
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
export const MAX_NOTES_LENGTH = 1000
/** Per list: each album, and the loose songs. Loading keeps only this many, so adding stops here. */
export const MAX_SONGS_PER_LIST = 200
export const MAX_ALBUMS = 100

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
  meterName: string | undefined,
  clicks: boolean[] = [true],
): Song {
  const grid = buildGrid(groups).map(b => ({ ...b, clicks: [...clicks] }))
  return { id, title, bpm, grid, ...(meterName ? { meterName } : {}) }
}

export const DEFAULT_LIBRARY: Library = {
  songs: [],
  albums: [
    {
      id: 'album-europe-2026',
      name: 'EUROPE TOUR 2026',
      songs: [
        demoSong('song-war-pigs', 'WAR PIGS', 92, [4], '4/4'),
        demoSong('song-tom-sawyer', 'TOM SAWYER', 176, [2, 2, 3], '7/8'),
        demoSong('song-rosanna', 'ROSANNA', 84, [4], '12/8', [true, false, true]),
        demoSong('song-whiplash', 'WHIPLASH', 215, [2, 2, 3], '7/8'),
      ],
    },
    {
      id: 'album-warmups',
      name: 'RUDIMENT WARMUPS',
      songs: [
        demoSong('warmup-single-stroke', 'SINGLE STROKE ROLL', 130, [4], '4/4', [true, true, true, true]),
        demoSong('warmup-paradiddle', 'PARADIDDLE-DIDDLE', 110, [3, 3], undefined),
        demoSong('warmup-flam', 'FLAM ACCENTS', 95, [3], '3/4', [true, true, true]),
      ],
    },
    {
      id: 'album-jazz',
      name: 'JAZZ TRIO REHEARSAL',
      songs: [
        demoSong('jazz-take-five', 'TAKE FIVE', 174, [3, 2], '5/4'),
        demoSong('jazz-all-blues', 'ALL BLUES', 140, [2], '6/8', [true, false, true]),
        demoSong('jazz-autumn-leaves', 'AUTUMN LEAVES', 160, [4], '4/4', [true, true]),
      ],
    },
  ],
}

export function cloneSong(song: Song, newIdentity = false): Song {
  return {
    id: newIdentity ? newId('song') : song.id,
    title: song.title,
    bpm: song.bpm,
    grid: cloneGrid(song.grid),
    ...(song.meterName ? { meterName: song.meterName } : {}),
    ...(song.practice ? { practice: clonePractice(song.practice) } : {}),
    ...(song.bestBpm !== undefined ? { bestBpm: song.bestBpm } : {}),
    ...(song.notes ? { notes: song.notes } : {}),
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

export function isListFull(library: Library, albumId: string | null): boolean {
  return songsIn(library, albumId).length >= MAX_SONGS_PER_LIST
}

export function hasRoomForAlbum(library: Library): boolean {
  return library.albums.length < MAX_ALBUMS
}

/** Unchanged when the list is full. */
export function addSong(library: Library, albumId: string | null, song: Song): Library {
  if (isListFull(library, albumId)) return library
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

/** Unchanged when there are already MAX_ALBUMS. */
export function addAlbum(library: Library, album: Album): Library {
  if (!hasRoomForAlbum(library)) return library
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
    grid,
    ...(typeof o.meterName === 'string' && o.meterName.trim() ? { meterName: o.meterName.trim().slice(0, 12) } : {}),
    ...(validatePractice(o.practice) ? { practice: validatePractice(o.practice) as Practice } : {}),
    ...(typeof o.bestBpm === 'number' && Number.isFinite(o.bestBpm) ? { bestBpm: clampBpm(o.bestBpm) } : {}),
    ...(typeof o.notes === 'string' && o.notes.trim() ? { notes: o.notes.slice(0, MAX_NOTES_LENGTH) } : {}),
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

export type SongDestination =
  | { kind: 'loose' }
  | { kind: 'album'; albumId: string }
  | { kind: 'new-album'; name: string }

/**
 * Imports always get fresh ids so a shared copy can never overwrite or alias a local song.
 * Null when the destination has no room.
 */
export function saveImportedSong(
  library: Library,
  song: Song,
  destination: SongDestination,
): { library: Library; song: Song; albumId: string | null } | null {
  const copy = cloneSong(song, true)
  if (destination.kind === 'album' && library.albums.some(a => a.id === destination.albumId)) {
    if (isListFull(library, destination.albumId)) return null
    return { library: addSong(library, destination.albumId, copy), song: copy, albumId: destination.albumId }
  }
  if (destination.kind === 'new-album') {
    if (!hasRoomForAlbum(library)) return null
    const album: Album = {
      id: newId('album'),
      name: uniqueAlbumName(library, cleanName(destination.name, copy.title)),
      songs: [copy],
    }
    return { library: addAlbum(library, album), song: copy, albumId: album.id }
  }
  if (isListFull(library, null)) return null
  return { library: addSong(library, null, copy), song: copy, albumId: null }
}

/** Null when there is no room for another album. */
export function saveImportedAlbum(library: Library, album: Album): { library: Library; album: Album } | null {
  if (!hasRoomForAlbum(library)) return null
  const copy = cloneAlbum(album, true)
  copy.name = uniqueAlbumName(library, copy.name)
  return { library: addAlbum(library, copy), album: copy }
}

/** Same content: title, tempo, bar, meter label and practice settings (ids don't count). */
export function sameSong(a: Song, b: Song): boolean {
  return a.title === b.title
    && a.bpm === b.bpm
    && (a.meterName ?? null) === (b.meterName ?? null)
    && JSON.stringify(a.grid) === JSON.stringify(b.grid)
    && (a.practice ? practiceKey(a.practice) : null) === (b.practice ? practiceKey(b.practice) : null)
}

/** What to bring in from another library (a backup), by the ids it has there. */
export interface MergePlan {
  looseSongIds: string[]
  albums: {
    id: string
    songIds: string[]
    /**
     * `add`: a new album, named `name` (default: its own name, made unique). `merge`: its songs go into
     * the existing album of the same name. `replace`: that album's songs are swapped for these.
     */
    action: 'add' | 'merge' | 'replace'
    name?: string
  }[]
}

export interface MergeResult {
  library: Library
  /** Songs added, and albums added or replaced. */
  songs: number
  albums: number
  replaced: number
  /** Songs that were already there (merge and loose songs only). */
  skipped: number
  /** Songs, or whole albums, left out because a list or the album list was full. */
  leftOut: number
}

/** Everything comes in with fresh ids. `library` is never changed in place. */
export function mergeLibrary(library: Library, incoming: Library, plan: MergePlan): MergeResult {
  let lib = library
  let songs = 0, albums = 0, replaced = 0, skipped = 0, leftOut = 0

  // Songs from `from` into the list `albumId`, skipping ones already in it.
  const addInto = (albumId: string | null, from: Song[]) => {
    for (const song of from) {
      if (songsIn(lib, albumId).some(s => sameSong(s, song))) { skipped++; continue }
      if (isListFull(lib, albumId)) { leftOut++; continue }
      lib = addSong(lib, albumId, cloneSong(song, true))
      songs++
    }
  }
  const pick = (list: Song[], ids: string[]) => list.filter(s => ids.includes(s.id))

  addInto(null, pick(incoming.songs, plan.looseSongIds))

  for (const item of plan.albums) {
    const source = incoming.albums.find(a => a.id === item.id)
    if (!source) continue
    const picked = pick(source.songs, item.songIds)
    const existing = lib.albums.find(a => a.name === source.name)
    if (existing && item.action === 'merge') {
      addInto(existing.id, picked)
    } else if (existing && item.action === 'replace') {
      const kept = picked.slice(0, MAX_SONGS_PER_LIST).map(s => cloneSong(s, true))
      leftOut += picked.length - kept.length
      lib = { ...lib, albums: lib.albums.map(a => (a.id === existing.id ? { ...a, songs: kept } : a)) }
      songs += kept.length
      replaced++
    } else {
      if (!hasRoomForAlbum(lib)) { leftOut += Math.max(1, picked.length); continue }
      const kept = picked.slice(0, MAX_SONGS_PER_LIST)
      leftOut += picked.length - kept.length
      const name = uniqueAlbumName(lib, cleanName(item.name ?? source.name, source.name))
      lib = addAlbum(lib, { id: newId('album'), name, songs: kept.map(s => cloneSong(s, true)) })
      songs += kept.length
      albums++
    }
  }
  return { library: lib, songs, albums, replaced, skipped, leftOut }
}

/** Replace the song's content in place (title, id and album stay). */
export function updateSong(library: Library, songId: string, patch: Partial<Omit<Song, 'id'>>): Library {
  const apply = (s: Song): Song => (s.id === songId ? { ...s, ...patch } : s)
  return {
    songs: library.songs.map(apply),
    albums: library.albums.map(a => ({ ...a, songs: a.songs.map(apply) })),
  }
}

export function renameSong(library: Library, songId: string, title: string): Library {
  return updateSong(library, songId, { title: cleanName(title, 'UNTITLED') })
}

export function renameAlbum(library: Library, albumId: string, name: string): Library {
  const clean = cleanName(name, 'UNTITLED ALBUM')
  return { ...library, albums: library.albums.map(a => (a.id === albumId ? { ...a, name: clean } : a)) }
}

/** The item at `from` taken out and put back at `to`; the same array when either is out of range. */
export function moveItem<T>(list: T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= list.length || to >= list.length) return list
  const next = [...list]
  const [item] = next.splice(from, 1)
  next.splice(to, 0, item)
  return next
}

/** Move a song to `index` inside its own list. */
export function moveSongToIndex(library: Library, songId: string, index: number): Library {
  const move = (list: Song[]): Song[] => moveItem(list, list.findIndex(s => s.id === songId), index)
  const songs = move(library.songs)
  if (songs !== library.songs) return { ...library, songs }
  return { ...library, albums: library.albums.map(a => {
    const next = move(a.songs)
    return next === a.songs ? a : { ...a, songs: next }
  }) }
}

/** Move an album to `index` in the album list. */
export function moveAlbumToIndex(library: Library, albumId: string, index: number): Library {
  const albums = moveItem(library.albums, library.albums.findIndex(a => a.id === albumId), index)
  return albums === library.albums ? library : { ...library, albums }
}

/** Move a song to another album (null = loose songs); it lands at the end of that list. */
export function moveSongToAlbum(library: Library, songId: string, albumId: string | null): Library {
  const found = findSong(library, songId)
  if (!found || found.albumId === albumId) return library
  if (albumId !== null && !library.albums.some(a => a.id === albumId)) return library
  if (isListFull(library, albumId)) return library
  return addSong(removeSong(library, songId), albumId, found.song)
}

/** What the deck holds that a song can store. */
export interface DeckSnapshot {
  bpm: number
  grid: BeatGrid
  practice: Practice
}

/**
 * True when the deck differs from the loaded song. Practice is only compared when the
 * song stored practice settings, so older songs are not reported as changed.
 */
export function isDeckModified(deck: DeckSnapshot, song: Song): boolean {
  if (deck.bpm !== song.bpm) return true
  if (JSON.stringify(deck.grid) !== JSON.stringify(song.grid)) return true
  if (song.practice && practiceKey(deck.practice) !== practiceKey(song.practice)) return true
  return false
}
