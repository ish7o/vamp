/**
 * The versioned shape every stored document (localStorage, backup files) is wrapped in.
 * Pure: no storage access here.
 *
 * `SCHEMA` goes up by one whenever a stored shape changes in a way old code can't read. Each
 * bump adds a step to `MIGRATIONS` that turns version n data into version n + 1, so data from
 * any older version is brought up to date on load. Optional new fields with defaults need no bump.
 */
export const SCHEMA = 1

/** The app version from package.json (injected by Vite); 'dev' when run outside a build. */
export const APP_VERSION: string = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : 'dev'

/** The deployed commit (7 characters) or 'local' (injected by Vite); 'dev' when run outside a build. */
export const APP_BUILD: string = typeof __APP_BUILD__ === 'string' ? __APP_BUILD__ : 'dev'

function versionParts(v: string): number[] | null {
  const m = /^(\d+)\.(\d+)\.(\d+)$/.exec(v.trim())
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null
}

/** `a` is a later `x.y.z` than `b`, compared as numbers (0.10.0 > 0.9.0). False when either isn't `x.y.z`. */
export function isNewerVersion(a: string, b: string): boolean {
  const pa = versionParts(a)
  const pb = versionParts(b)
  if (!pa || !pb) return false
  for (let i = 0; i < 3; i++) {
    if (pa[i] !== pb[i]) return pa[i] > pb[i]
  }
  return false
}

/** Stored documents, plus the kinds of backup and export file. */
export type DocKind = 'settings' | 'library' | 'device' | 'rescue' | 'backup' | 'song' | 'album'

export interface Stored<T = unknown> {
  /** Schema version that wrote it. */
  v: number
  /** App version that wrote it. */
  app: string
  /** When it was written (ISO). */
  at: string
  data: T
}

export type Unwrapped =
  | { ok: true; data: unknown; v: number }
  | { ok: false; reason: 'corrupt' | 'newer'; v?: number }

type Migration = (data: unknown) => unknown

/** `MIGRATIONS[n][kind]` turns version n data of that kind into version n + 1. Missing = unchanged. */
const MIGRATIONS: Record<number, Partial<Record<DocKind, Migration>>> = {}

export function wrap<T>(data: T, at: Date = new Date()): Stored<T> {
  return { v: SCHEMA, app: APP_VERSION, at: at.toISOString(), data }
}

export function migrate(kind: DocKind, from: number, data: unknown): unknown {
  let out = data
  for (let v = from; v < SCHEMA; v++) {
    const step = MIGRATIONS[v]?.[kind]
    if (step) out = step(out)
  }
  return out
}

/** The data brought up to the current schema, or why it can't be read. */
export function unwrap(kind: DocKind, raw: unknown): Unwrapped {
  if (!raw || typeof raw !== 'object') return { ok: false, reason: 'corrupt' }
  const o = raw as Record<string, unknown>
  if (typeof o.v !== 'number' || !Number.isInteger(o.v) || o.v < 1 || !('data' in o)) {
    return { ok: false, reason: 'corrupt' }
  }
  if (o.v > SCHEMA) return { ok: false, reason: 'newer', v: o.v }
  try {
    return { ok: true, data: migrate(kind, o.v, o.data), v: o.v }
  } catch (_) {
    return { ok: false, reason: 'corrupt', v: o.v }
  }
}
