/** One `## version (date)` section of CHANGELOG.md. */
export interface Release {
  /** `0.1.0`, or `Unreleased`. */
  version: string
  /** `YYYY-MM-DD`, or null when the heading has none. */
  date: string | null
  items: string[]
}

export const UNRELEASED = 'Unreleased'

const HEADING = /^##\s+(.+?)(?:\s+\((\d{4}-\d{2}-\d{2})\))?\s*$/
const BULLET = /^[-*]\s+(.*)$/

function versionNumbers(version: string): number[] | null {
  const m = /^(\d+)\.(\d+)\.(\d+)/.exec(version)
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null
}

/** Newest first, whatever order the file is in: Unreleased, then versions from highest; anything else last. */
export function sortReleases(releases: Release[]): Release[] {
  const rank = (r: Release) => (r.version === UNRELEASED ? 0 : versionNumbers(r.version) ? 1 : 2)
  return [...releases].sort((a, b) => {
    const ra = rank(a)
    const rb = rank(b)
    if (ra !== rb || ra !== 1) return ra - rb
    const va = versionNumbers(a.version)!
    const vb = versionNumbers(b.version)!
    for (let i = 0; i < 3; i++) if (va[i] !== vb[i]) return vb[i] - va[i]
    return 0
  })
}

/**
 * Reads `## ` headings and `- ` bullets; an indented line continues the bullet above it. Everything
 * else (the title, prose) is ignored. In file order; `sortReleases` puts the newest first.
 */
export function parseChangelog(text: string): Release[] {
  const releases: Release[] = []
  let current: Release | null = null
  let continuing = false
  for (const line of text.split(/\r?\n/)) {
    const heading = HEADING.exec(line)
    if (heading) {
      current = { version: heading[1], date: heading[2] ?? null, items: [] }
      releases.push(current)
      continuing = false
      continue
    }
    if (!current) continue
    const bullet = BULLET.exec(line)
    if (bullet) {
      current.items.push(bullet[1].trim())
      continuing = true
    } else if (continuing && /^\s+\S/.test(line)) {
      current.items[current.items.length - 1] += ' ' + line.trim()
    } else {
      continuing = false
    }
  }
  return releases
}
