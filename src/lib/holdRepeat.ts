/**
 * Press once to fire; keep holding to repeat. Used by the step buttons.
 * Pointer events drive it (so a press never double-fires with `click`);
 * Enter and Space still work from the keyboard.
 */
export function holdRepeat(node: HTMLElement, fn: () => void) {
  let handler = fn
  let delay: ReturnType<typeof setTimeout> | undefined
  let tick: ReturnType<typeof setInterval> | undefined

  const stop = () => {
    clearTimeout(delay)
    clearInterval(tick)
    delay = tick = undefined
  }
  const down = (e: PointerEvent) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    stop()
    handler()
    delay = setTimeout(() => { tick = setInterval(() => handler(), 80) }, 400)
  }
  const key = (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handler() }
  }
  const swallow = (e: Event) => e.preventDefault()

  node.addEventListener('pointerdown', down)
  node.addEventListener('keydown', key)
  node.addEventListener('click', swallow)
  window.addEventListener('pointerup', stop)
  window.addEventListener('pointercancel', stop)
  node.addEventListener('contextmenu', swallow)

  return {
    update(next: () => void) { handler = next },
    destroy() {
      stop()
      node.removeEventListener('pointerdown', down)
      node.removeEventListener('keydown', key)
      node.removeEventListener('click', swallow)
      node.removeEventListener('contextmenu', swallow)
      window.removeEventListener('pointerup', stop)
      window.removeEventListener('pointercancel', stop)
    },
  }
}
