import type { Album, Library, Song } from '../domain/library.ts'
import { validateAlbum, validateLibrary, validateSong } from '../domain/library.ts'
import { unwrap, wrap } from './format.ts'
import { type UserSettings, validateSettings } from './persistence.ts'
import { shareData } from './share.ts'

/**
 * A backup or export file: `{ format: 'mtr', kind, v, app, at, data }`. `kind` says what `data`
 * holds: a full backup (settings and library), one song, or one album.
 */
export const FILE_FORMAT = 'mtr'

export type FileKind = 'backup' | 'song' | 'album'

export interface BackupData {
  settings: UserSettings
  library: Library
}

export function fileText(kind: 'backup', data: BackupData): string
export function fileText(kind: 'song', data: Song): string
export function fileText(kind: 'album', data: Album): string
export function fileText(kind: FileKind, data: unknown): string {
  return JSON.stringify({ format: FILE_FORMAT, kind, ...wrap(data) }, null, 2)
}

export type ImportResult =
  | { ok: true; kind: 'backup'; data: BackupData }
  | { ok: true; kind: 'song'; song: Song }
  | { ok: true; kind: 'album'; album: Album }
  /** A pasted share link; its fragment still has to be decoded (async). */
  | { ok: true; kind: 'link'; hash: string }
  | { ok: false; reason: 'not-backup' | 'newer' | 'corrupt' }

function backupData(raw: unknown): BackupData | null {
  const o = raw && typeof raw === 'object' ? raw as Record<string, unknown> : {}
  const library = validateLibrary(o.library)
  return library ? { settings: validateSettings(o.settings), library } : null
}

/** What pasted text is: a backup or export file, a share link, an older backup, or nothing usable. */
export function readImport(text: string): ImportResult {
  const trimmed = text.trim()
  if (!trimmed.startsWith('{')) {
    const hash = trimmed.slice(trimmed.indexOf('#'))
    return trimmed.includes('#') && shareData(hash) !== null
      ? { ok: true, kind: 'link', hash }
      : { ok: false, reason: 'not-backup' }
  }
  let o: Record<string, unknown>
  try {
    o = JSON.parse(trimmed)
  } catch (_) {
    return { ok: false, reason: 'not-backup' }
  }
  if (!o || typeof o !== 'object') return { ok: false, reason: 'not-backup' }

  if (o.format === FILE_FORMAT && (o.kind === 'backup' || o.kind === 'song' || o.kind === 'album')) {
    const doc = unwrap(o.kind, o)
    if (!doc.ok) return { ok: false, reason: doc.reason }
    if (o.kind === 'backup') {
      const data = backupData(doc.data)
      return data ? { ok: true, kind: 'backup', data } : { ok: false, reason: 'corrupt' }
    }
    if (o.kind === 'song') {
      const song = validateSong(doc.data)
      return song ? { ok: true, kind: 'song', song } : { ok: false, reason: 'corrupt' }
    }
    const album = validateAlbum(doc.data)
    return album && album.songs.length > 0 ? { ok: true, kind: 'album', album } : { ok: false, reason: 'corrupt' }
  }

  // Backups written before the versioned format: { version: 3, exportedAt, settings, library }.
  if (o.version === 3) {
    const data = backupData(o)
    return data ? { ok: true, kind: 'backup', data } : { ok: false, reason: 'corrupt' }
  }
  return { ok: false, reason: 'not-backup' }
}
