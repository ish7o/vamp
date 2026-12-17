import { MAX_CLICKS, MIN_CLICKS } from './constants.ts'

/** What the ladder does after its last step: hold it, start over, or climb back down. */
export type LadderThen = 'stay' | 'repeat' | 'bounce'

/** Steps the clicks per beat from `from` to `to`, `every` bars each; the bar's beats and sounds stay. */
export interface SubdivisionLadder {
  active: boolean
  from: number
  to: number
  every: number
  then: LadderThen
}

export const LADDER_DEFAULT: SubdivisionLadder = { active: false, from: 1, to: 4, every: 2, then: 'stay' }

export const LADDER_EVERY_MAX = 32

const THENS: readonly LadderThen[] = ['stay', 'repeat', 'bounce']

/** Clicks per beat every beat has in the bar with this 0-based index. */
export function ladderClicks(ladder: SubdivisionLadder, barIndex: number): number {
  const count = Math.abs(ladder.to - ladder.from) + 1
  const dir = ladder.to >= ladder.from ? 1 : -1
  const step = Math.floor(Math.max(0, barIndex) / ladder.every)
  let at: number
  if (ladder.then === 'repeat') at = step % count
  else if (ladder.then === 'bounce' && count > 1) {
    const period = 2 * count - 2
    const pos = step % period
    at = pos < count ? pos : period - pos
  } else at = Math.min(step, count - 1)
  return ladder.from + dir * at
}

function everyText(every: number): string {
  return every === 1 ? 'every bar' : `every ${every} bars`
}

const range = (ladder: SubdivisionLadder) => (ladder.from === ladder.to ? `${ladder.from}` : `${ladder.from} to ${ladder.to}`)

/** "1 to 4 clicks, every 2 bars, then back and forth" */
export function ladderSummary(ladder: SubdivisionLadder): string {
  const tail = { stay: '', repeat: ', then again', bounce: ', then back and forth' }[ladder.then]
  return `${range(ladder)} ${ladder.to === 1 && ladder.from === 1 ? 'click' : 'clicks'}, ${everyText(ladder.every)}${tail}`
}

/** "Every beat gets 1 click, then 2, 3 and 4. Each step lasts 2 bars." */
export function ladderSentence(ladder: SubdivisionLadder): string {
  if (ladder.from === ladder.to) return `Every beat keeps ${ladder.from} ${ladder.from === 1 ? 'click' : 'clicks'}, so nothing changes.`
  const dir = ladder.to > ladder.from ? 1 : -1
  const steps: number[] = []
  for (let n = ladder.from; n !== ladder.to + dir; n += dir) steps.push(n)
  const last = steps.pop()
  const list = `${steps.join(', ')} and ${last}`
  const tail = { stay: ' It stays on the last one.', repeat: ' Then it starts over.', bounce: ' Then it climbs back down.' }[ladder.then]
  return `Every beat gets ${list} clicks. Each step lasts ${ladder.every === 1 ? '1 bar' : `${ladder.every} bars`}.${tail}`
}

export function validateLadder(raw: unknown): SubdivisionLadder {
  if (!raw || typeof raw !== 'object') return { ...LADDER_DEFAULT }
  const l = raw as Record<string, unknown>
  const int = (v: unknown, min: number, max: number, fallback: number) =>
    typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.min(max, Math.round(v))) : fallback
  return {
    active: Boolean(l.active),
    from: int(l.from, MIN_CLICKS, MAX_CLICKS, LADDER_DEFAULT.from),
    to: int(l.to, MIN_CLICKS, MAX_CLICKS, LADDER_DEFAULT.to),
    every: int(l.every, 1, LADDER_EVERY_MAX, LADDER_DEFAULT.every),
    then: THENS.find((t) => t === l.then) ?? 'stay',
  }
}
