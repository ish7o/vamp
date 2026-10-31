<script lang="ts">
  import { MAX_BLOCKS, MIN_BLOCKS } from '../domain/constants.ts'
  import { useCtrl } from './ctrl.ts'
  const ctrl = useCtrl()

  const WORD: Record<string, string> = { accent: 'Acc', normal: 'Norm', ghost: 'Quiet', silent: 'Off' }
  const FULL: Record<string, string> = { accent: 'Accent', normal: 'Normal', ghost: 'Quiet', silent: 'Off' }

  const live = $derived(ctrl.state.running)
  const full = $derived(ctrl.state.grid.length >= MAX_BLOCKS)
  const single = $derived(ctrl.state.grid.length <= MIN_BLOCKS)

  // At most two rows of beats, eight to a row; nine or more split evenly (9 -> 5 + 4).
  const PER_ROW = 8
  const DOT = 8
  const DOT_GAP = 2
  const beats = $derived(ctrl.state.grid.length)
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

<div class="bar" role="group" aria-label="The bar: {ctrl.view.label}">
  <div class="cells" class:two={beatRows === 2} style="--cols: {cols}" bind:clientWidth={cellsW} bind:clientHeight={cellsH}>
    {#each ctrl.state.grid as beat, i (i)}
      {@const isNow = live && ctrl.ui.currentBeat === i}
      {@const g = group(beat.clicks.length)}
      <button
        type="button"
        class="cell s-{beat.state}"
        class:sel={ctrl.view.scope === i}
        class:now={isNow}
        aria-pressed={ctrl.view.scope === i}
        aria-label="Beat {i + 1}, {FULL[beat.state]}, {beat.clicks.length} click{beat.clicks.length === 1 ? '' : 's'}"
        onclick={() => ctrl.act.selectBeat(i)}
      >
        <span class="n">{i + 1}</span>
        <span class="dots" style="--c: {g.c}; --r: {g.r}">
          {#each split(beat.clicks.length, g.r) as row, k (k)}
            <span class="drow">
              {#each row as j (j)}
                <i class:off={!beat.clicks[j]} class:tick={isNow && ctrl.ui.currentSub === j && beat.clicks[j]}></i>
              {/each}
            </span>
          {/each}
        </span>
        <span class="w">{WORD[beat.state]}</span>
      </button>
    {/each}
  </div>
  <div class="side">
    <button type="button" aria-label="Add a beat at the end" disabled={full} onclick={ctrl.act.addBeat}>+</button>
    <button type="button" aria-label="Remove the last beat" disabled={single} onclick={ctrl.act.removeLastBeat}>−</button>
  </div>
</div>

<style>
  .bar { display: grid; grid-template-columns: minmax(0, 1fr) var(--hit); gap: 4px; min-height: calc(var(--hit) * 2 + 4px); }
  .side { display: grid; grid-template-rows: 1fr 1fr; gap: 4px; }
  .side button { min-height: var(--hit); border: 1px solid var(--line-hi); background: var(--surface); font-size: 1.4rem; font-weight: 900; }
  .side button:active:not(:disabled) { background: var(--text); color: var(--bg); }
  .cells { display: grid; grid-template-columns: repeat(var(--cols), minmax(0, 1fr)); gap: 4px; grid-auto-rows: minmax(calc(var(--hit) * 1.1), 1fr); }
  .cell {
    display: flex; flex-direction: column; align-items: center; justify-content: space-between;
    padding: 5px 1px; min-width: 0;
    border: 2px solid var(--line-hi); background: var(--surface2); color: var(--text);
    font-weight: 900;
  }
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
  .dots i.tick { background: var(--signal-hi); border-color: var(--signal-hi); opacity: 1; transform: scale(1.4); }
  .cells.two .w { display: none; }

  .cell.s-accent { background: var(--signal); border-color: var(--signal-hi); color: var(--signal-ink); }
  .cell.s-ghost { background: var(--bg); border-style: dashed; color: var(--dim); }
  .cell.s-silent { background: repeating-linear-gradient(135deg, var(--bg) 0 5px, var(--surface) 5px 10px); border-color: var(--line); color: var(--muted); }
  .cell.sel { box-shadow: 0 0 0 2px var(--bg), 0 0 0 4px var(--text); z-index: 1; }
  .cell.now { outline: 3px solid var(--text); outline-offset: 0; transform: scale(1.04); z-index: 2; }
</style>
