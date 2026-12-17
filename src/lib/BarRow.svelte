<script lang="ts">
  import { MAX_BLOCKS, MIN_BLOCKS } from '../domain/constants.ts'
  import { useCtrl, type BarModel } from './ctrl.ts'
  const ctrl = useCtrl()

  /** The bar to edit: the Deck's live bar unless a preset draft is passed in. */
  let { bar = ctrl.deck }: { bar?: BarModel } = $props()

  const WORD: Record<string, string> = { accent: 'Acc', normal: 'Norm', ghost: 'Quiet', silent: 'Off' }
  const FULL: Record<string, string> = { accent: 'Accent', normal: 'Normal', ghost: 'Quiet', silent: 'Off' }

  const full = $derived(bar.grid.length >= MAX_BLOCKS)
  const single = $derived(bar.grid.length <= MIN_BLOCKS)

  // At most two rows of beats, eight to a row; nine or more split evenly (9 -> 5 + 4).
  const PER_ROW = 8
  const DOT = 8
  const DOT_GAP = 2
  const beats = $derived(bar.grid.length)
  const cols = $derived(beats <= PER_ROW ? beats : Math.ceil(beats / 2))
  const beatRows = $derived(beats <= PER_ROW ? 1 : 2)
  let cellsW = $state(0)
  let cellsH = $state(0)

  // Space for the dots inside one cell, estimated so we can pick how to group them; the CSS then sizes
  // the dots exactly from the real box (container units).
  const room = $derived.by(() => {
    const w = (cellsW - (cols - 1) * 4) / cols - 6
    const h = (cellsH - (beatRows - 1) * 4) / beatRows - 14 - 14 - (beatRows === 1 ? 12 : 0)
    return { w: Math.max(w, 1), h: Math.max(h, 1) }
  })

  // Hold a beat: toggle its selection the moment the hold completes (the lift then does nothing); the
  // first selected beat starts selection mode. Tap: in selection mode toggle the selection, otherwise the
  // next sound for that beat. Moving or a cancelled press does neither.
  const HOLD_MS = 350
  const SLOP = 10
  let press: { i: number; id: number; x: number; y: number; timer: ReturnType<typeof setTimeout>; held: boolean } | null = null
  let holding = $state(-1)

  function cancelPress() {
    if (press) clearTimeout(press.timer)
    press = null
    holding = -1
  }

  function down(e: PointerEvent, i: number) {
    if (e.button !== 0) return
    cancelPress()
    const timer = setTimeout(() => {
      if (!press) return
      press.held = true
      holding = -1
      bar.toggleSelect(i)
    }, HOLD_MS)
    press = { i, id: e.pointerId, x: e.clientX, y: e.clientY, timer, held: false }
    // In selection mode a tap already toggles the selection, so the hold has nothing to show.
    holding = bar.selection.length > 0 ? -1 : i
  }

  function move(e: PointerEvent) {
    if (press && e.pointerId === press.id && Math.hypot(e.clientX - press.x, e.clientY - press.y) > SLOP) cancelPress()
  }

  function up(e: PointerEvent, i: number) {
    if (!press || e.pointerId !== press.id) return
    const p = press
    cancelPress()
    if (!p.held && p.i === i) bar.tapBeat(i)
  }

  // Keyboard and assistive tech: activating the button is a tap; Shift+Enter or Shift+Space is a hold.
  function key(e: KeyboardEvent, i: number) {
    if (e.shiftKey && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault()
      bar.toggleSelect(i)
    }
  }

  // Indices 0..n-1 split into r rows whose lengths differ by at most one (7 in 3 rows -> 3 + 2 + 2).
  function split(n: number, r: number): number[][] {
    const base = Math.floor(n / r)
    const extra = n % r
    let next = 0
    return Array.from({ length: r }, (_, k) => {
      const len = base + (k < extra ? 1 : 0)
      return Array.from({ length: len }, () => next++)
    })
  }

  // Group n clicks into balanced rows (4 -> 2 + 2, 5 -> 3 + 2) and keep the grouping that gives the largest dots.
  function group(n: number): { c: number; r: number } {
    let best = { c: n, r: 1 }
    let bestSize = -1
    for (let r = 1; r <= 4; r++) {
      const c = Math.ceil(n / r)
      if (r > 1 && Math.ceil(n / (r - 1)) === c) continue
      const size = Math.min(DOT, (room.w - (c - 1) * DOT_GAP) / c, (room.h - (r - 1) * DOT_GAP) / r)
      if (size > bestSize + 0.01) { best = { c, r }; bestSize = size }
    }
    return best
  }
</script>

<div class="bar tone-pattern" role="group" aria-label="The bar: {bar.label}">
  <div class="cells" class:two={beatRows === 2} data-tour={bar === ctrl.deck ? 'beats' : undefined} style="--cols: {cols}" bind:clientWidth={cellsW} bind:clientHeight={cellsH}>
    {#each bar.grid as beat, i (i)}
      {@const isNow = bar.playing?.beat === i}
      {@const lad = bar.ladderClicks ?? null}
      {@const n = lad ?? beat.clicks.length}
      {@const g = group(n)}
      {@const isSel = bar.selection.includes(i)}
      <button
        type="button"
        class="cell s-{beat.state}"
        class:sel={isSel}
        class:now={isNow}
        aria-pressed={isSel}
        aria-label="Beat {i + 1}, {FULL[beat.state]}, {n} click{n === 1 ? '' : 's'}"
        onpointerdown={(e) => down(e, i)}
        onpointermove={move}
        onpointerup={(e) => up(e, i)}
        onpointercancel={cancelPress}
        onpointerleave={cancelPress}
        oncontextmenu={(e) => e.preventDefault()}
        onkeydown={(e) => key(e, i)}
        onclick={(e) => { if (e.detail === 0) bar.tapBeat(i) }}
      >
        {#if holding === i}<span class="hold" aria-hidden="true"></span>{/if}
        <span class="n">{i + 1}</span>
        <span class="dots" style="--c: {g.c}; --r: {g.r}">
          {#each split(n, g.r) as row, k (k)}
            <span class="drow">
              {#each row as j (j)}
                {@const on = lad !== null || beat.clicks[j]}
                <i class:off={!on} class:tick={isNow && bar.playing?.sub === j && on}></i>
              {/each}
            </span>
          {/each}
        </span>
        <span class="w">{WORD[beat.state]}</span>
      </button>
    {/each}
  </div>
  <div class="side">
    <button type="button" aria-label="Add a beat at the end" disabled={full} onclick={() => bar.addBeat()}>+</button>
    <button type="button" aria-label="Remove the last beat" disabled={single} onclick={() => bar.removeLastBeat()}>−</button>
  </div>
</div>

<style>
  .bar { display: grid; grid-template-columns: minmax(0, 1fr) var(--hit); gap: 4px; min-height: calc(var(--hit) * 2 + 4px); }
  .side { display: grid; grid-template-rows: 1fr 1fr; gap: 4px; }
  .side button { min-height: var(--hit); border: 1px solid var(--line-hi); background: var(--surface); font-size: 1.4rem; font-weight: 900; color: var(--tone-text, var(--text)); }
  .side button:active:not(:disabled) { background: var(--text); color: var(--bg); }
  .cells { display: grid; grid-template-columns: repeat(var(--cols), minmax(0, 1fr)); gap: 4px; grid-auto-rows: minmax(calc(var(--hit) * 1.1), 1fr); }
  .cell {
    display: flex; flex-direction: column; align-items: center; justify-content: space-between;
    padding: 5px 1px; min-width: 0;
    border: 2px solid var(--line-hi); background: var(--pattern-tint, var(--surface2)); color: var(--text);
    font-weight: 900;
    position: relative;
    user-select: none; -webkit-user-select: none; -webkit-touch-callout: none;
  }
  .hold {
    position: absolute; left: 0; right: 0; bottom: 0; height: 3px;
    background: currentColor; transform-origin: left; transform: scaleX(0);
    animation: hold 350ms linear forwards;
  }
  @keyframes hold { to { transform: scaleX(1); } }
  .n { font-size: 0.9rem; line-height: 1; }
  .w { font-size: 0.55rem; letter-spacing: 0.04em; text-transform: uppercase; line-height: 1; }
  .dots {
    container-type: size; flex: 1; min-height: 0; align-self: stretch;
    display: flex; flex-direction: column; gap: 2px; align-items: center; justify-content: center;
  }
  .drow { display: flex; gap: 2px; justify-content: center; }
  .dots i {
    width: min(8px, calc((100cqw - (var(--c) - 1) * 2px) / var(--c)), calc((100cqh - (var(--r) - 1) * 2px) / var(--r)));
    aspect-ratio: 1; background: currentColor; opacity: 0.95;
  }
  .dots i.off { background: transparent; border: 1px solid currentColor; opacity: 0.55; }
  /* the sounding click belongs to the run */
  .dots i.tick { background: var(--run-hi); border-color: var(--run-hi); opacity: 1; transform: scale(1.4); }
  .cells.two .w { display: none; }

  .cell.s-accent { background: var(--signal); border-color: var(--signal-hi); color: var(--signal-ink); }
  .cell.s-ghost { background: var(--bg); border-style: dashed; border-color: var(--tone-text, var(--line-hi)); color: var(--dim); }
  .cell.s-silent { background: repeating-linear-gradient(135deg, var(--bg) 0 5px, var(--surface) 5px 10px); border-color: var(--line); color: var(--muted); }
  /* Selection is an outline in its own colour (fill is the sound); the current beat is scale + brightness,
     so a selected beat that is playing still shows both. */
  .cell.sel { outline: 2px solid var(--select); outline-offset: 1px; z-index: 1; }
  .cell.now { transform: scale(1.04); z-index: 2; }
  /* brighten the cell itself, not the selection outline drawn outside it */
  .cell.now::after {
    content: ''; position: absolute; inset: 0; pointer-events: none;
    -webkit-backdrop-filter: brightness(var(--now-lift, 1.35)); backdrop-filter: brightness(var(--now-lift, 1.35));
  }
  /* a theme can mark the playing beat with a bar in the run colour along its top */
  .cell.now::before {
    content: ''; position: absolute; left: -2px; right: -2px; top: -2px; height: 5px; pointer-events: none;
    background: var(--now-mark, transparent);
  }
</style>
