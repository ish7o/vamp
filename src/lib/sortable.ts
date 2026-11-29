import { tick } from 'svelte'
import { motionMs } from './motion.ts'

/**
 * Drag to reorder: a Svelte action on a list whose rows carry `data-sort-item` (direct children) and a
 * `data-sort-handle` button inside. Pressing a handle lifts its row, which follows the pointer while the
 * others slide aside; near the scrolling screen's edges the list scrolls by itself. On release the row
 * settles into its slot and only then `onMove(from, to)` runs, with rows counted among the
 * `data-sort-item` ones. ↑/↓ on a focused handle moves its row one place the same way.
 *
 * During a drag only `transform`s move; nothing re-renders until the drop.
 */
export interface SortableOptions {
  onMove: (from: number, to: number) => void
  /** Runs before a drag measures the rows, e.g. to close an open panel; awaited. */
  onStart?: () => void | Promise<void>
  disabled?: boolean
}

const SETTLE_MS = 160
/** How close to the scroller's top or bottom edge the list starts scrolling, and its top speed. */
const EDGE = 56
const MAX_SPEED = 14

interface Drag {
  pointerId: number | null
  handle: HTMLElement
  rows: HTMLElement[]
  from: number
  to: number
  /** Row tops and bottoms in the scroller's content coordinates at the start. */
  tops: number[]
  bottoms: number[]
  /** How far a row moves to make room: the dragged row's height plus the gap. */
  room: number
  startY: number
  lastY: number
  scroller: HTMLElement | null
  startScroll: number
  raf: number
}

function scrollParent(el: HTMLElement): HTMLElement | null {
  for (let p = el.parentElement; p; p = p.parentElement) {
    const { overflowY } = getComputedStyle(p)
    if (overflowY === 'auto' || overflowY === 'scroll') return p
  }
  return null
}

export function sortable(list: HTMLElement, initial: SortableOptions) {
  let opts = initial
  let drag: Drag | null = null
  let busy = false

  const rowsOf = () => [...list.querySelectorAll<HTMLElement>(':scope > [data-sort-item]')]
  const scrollTop = (d: Drag) => d.scroller?.scrollTop ?? 0

  async function begin(handle: HTMLElement, y: number, pointerId: number | null): Promise<Drag | null> {
    busy = true
    await opts.onStart?.()
    await tick()
    const row = handle.closest<HTMLElement>('[data-sort-item]')
    const rows = rowsOf()
    const from = row ? rows.indexOf(row) : -1
    if (from < 0 || !handle.isConnected) { busy = false; return null }
    const scroller = scrollParent(list)
    const offset = scroller?.scrollTop ?? 0
    const rects = rows.map((r) => r.getBoundingClientRect())
    const tops = rects.map((r) => r.top + offset)
    const bottoms = rects.map((r) => r.bottom + offset)
    const gap = rows.length > 1 ? (from + 1 < rows.length ? tops[from + 1] - bottoms[from] : tops[from] - bottoms[from - 1]) : 0
    const ms = motionMs(SETTLE_MS)
    for (const r of rows) if (r !== row) r.style.transition = ms ? `transform ${ms}ms ease` : 'none'
    return {
      pointerId, handle, rows, from, to: from, tops, bottoms,
      room: bottoms[from] - tops[from] + gap,
      startY: y, lastY: y, scroller, startScroll: offset, raf: 0,
    }
  }

  // Where the other rows go for the dragged row's current slot.
  function shift(d: Drag) {
    d.rows.forEach((r, i) => {
      if (i === d.from) return
      const by = i > d.from && i <= d.to ? -d.room : i < d.from && i >= d.to ? d.room : 0
      r.style.transform = by ? `translateY(${by}px)` : ''
    })
  }

  function follow(d: Drag) {
    const last = d.rows.length - 1
    let dy = d.lastY - d.startY + scrollTop(d) - d.startScroll
    // keep the row inside the list
    dy = Math.max(d.tops[0] - d.tops[d.from], Math.min(d.bottoms[last] - d.bottoms[d.from], dy))
    d.rows[d.from].style.transform = `translateY(${dy}px)`
    const centre = (d.tops[d.from] + d.bottoms[d.from]) / 2 + dy
    let to = d.from
    // inclusive, so a row held against the end of the list (clamped above) takes the last slot
    for (let i = d.from + 1; i <= last; i++) if (centre >= (d.tops[i] + d.bottoms[i]) / 2) to = i
    for (let i = d.from - 1; i >= 0; i--) if (centre <= (d.tops[i] + d.bottoms[i]) / 2) to = i
    if (to !== d.to) {
      d.to = to
      shift(d)
    }
  }

  function autoScroll(d: Drag) {
    if (d.scroller) {
      const r = d.scroller.getBoundingClientRect()
      const up = r.top + EDGE - d.lastY
      const down = d.lastY - (r.bottom - EDGE)
      const speed = up > 0 ? -Math.min(1, up / EDGE) * MAX_SPEED : down > 0 ? Math.min(1, down / EDGE) * MAX_SPEED : 0
      if (speed) {
        d.scroller.scrollTop += speed
        follow(d)
      }
    }
    d.raf = requestAnimationFrame(() => autoScroll(d))
  }

  // Remove every inline style without animating back (the rows are already where they belong).
  function clear(rows: HTMLElement[]) {
    for (const r of rows) {
      r.style.transition = 'none'
      r.style.transform = ''
      r.classList.remove('sort-lifted')
    }
    void list.offsetHeight
    for (const r of rows) r.style.transition = ''
  }

  async function settle(d: Drag, commit: boolean) {
    cancelAnimationFrame(d.raf)
    const row = d.rows[d.from]
    // The list changed under the drag (another tab, a delete): put everything back, move nothing.
    const intact = d.rows.every((r) => r.isConnected) && rowsOf().length === d.rows.length
    if (!commit || !intact) d.to = d.from
    shift(d)
    const target = d.to > d.from ? d.bottoms[d.to] - d.bottoms[d.from] : d.tops[d.to] - d.tops[d.from]
    const ms = motionMs(SETTLE_MS)
    row.style.transition = ms ? `transform ${ms}ms ease` : 'none'
    row.style.transform = target ? `translateY(${target}px)` : ''
    if (ms) await new Promise((r) => setTimeout(r, ms))
    const { from, to } = d
    if (from !== to) {
      opts.onMove(from, to)
      await tick()
    }
    clear(d.rows)
    drag = null
    busy = false
  }

  function onPointerDown(e: PointerEvent) {
    const handle = (e.target as HTMLElement).closest<HTMLElement>('[data-sort-handle]')
    if (!handle || !list.contains(handle) || opts.disabled || busy || e.button !== 0) return
    if ((handle as HTMLButtonElement).disabled) return
    e.preventDefault()
    handle.setPointerCapture(e.pointerId)
    void begin(handle, e.clientY, e.pointerId).then((d) => {
      if (!d) return
      // The pointer may already be up (a quick tap): then there is nothing to drag.
      if (!handle.hasPointerCapture(e.pointerId)) { clear(d.rows); busy = false; return }
      drag = d
      d.rows[d.from].classList.add('sort-lifted')
      navigator.vibrate?.(8)
      follow(d)
      d.raf = requestAnimationFrame(() => autoScroll(d))
    })
  }

  function onPointerMove(e: PointerEvent) {
    if (!drag || e.pointerId !== drag.pointerId) return
    drag.lastY = e.clientY
    follow(drag)
  }

  function onPointerEnd(e: PointerEvent) {
    if (!drag || e.pointerId !== drag.pointerId) return
    void settle(drag, e.type === 'pointerup')
  }

  function onKeyDown(e: KeyboardEvent) {
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return
    const handle = (e.target as HTMLElement).closest<HTMLElement>('[data-sort-handle]')
    if (!handle || !list.contains(handle) || opts.disabled || busy) return
    e.preventDefault()
    void begin(handle, 0, null).then(async (d) => {
      if (!d) return
      const to = d.from + (e.key === 'ArrowUp' ? -1 : 1)
      if (to < 0 || to >= d.rows.length) { clear(d.rows); busy = false; return }
      drag = d
      d.to = to
      await settle(d, true)
      // the row's node moved, which drops focus
      if (handle.isConnected) handle.focus()
    })
  }

  list.addEventListener('pointerdown', onPointerDown)
  list.addEventListener('pointermove', onPointerMove)
  list.addEventListener('pointerup', onPointerEnd)
  list.addEventListener('pointercancel', onPointerEnd)
  list.addEventListener('keydown', onKeyDown)

  return {
    update(next: SortableOptions) { opts = next },
    destroy() {
      if (drag) cancelAnimationFrame(drag.raf)
      list.removeEventListener('pointerdown', onPointerDown)
      list.removeEventListener('pointermove', onPointerMove)
      list.removeEventListener('pointerup', onPointerEnd)
      list.removeEventListener('pointercancel', onPointerEnd)
      list.removeEventListener('keydown', onKeyDown)
    },
  }
}
