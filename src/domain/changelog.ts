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

/**
 * Reads `## ` headings and `- ` bullets; an indented line continues the bullet above it. Everything
 * else (the title, prose) is ignored. Newest first, as written.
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
