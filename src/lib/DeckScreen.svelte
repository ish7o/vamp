<script lang="ts">
  import { onMount, tick } from 'svelte'
  import BarRow from './BarRow.svelte'
  import ClickEditor from './ClickEditor.svelte'
  import ModifiedBar from './ModifiedBar.svelte'
  import PresetChips from './PresetChips.svelte'
  import SongCueRow from './SongCueRow.svelte'
  import StepGrid from './StepGrid.svelte'
  import TempoPanel from './TempoPanel.svelte'
  import TransportRow from './TransportRow.svelte'
  import { useCtrl } from './ctrl.ts'
  const ctrl = useCtrl()

  // The Deck never scrolls and keeps the tempo number in the middle: the pattern (bar, editor) sits
  // above it and the controls (steps, presets, song, Play) below. The touch size grows with the
  // screen; when one zone is taller than half the free space, the size steps down until the number
  // is centred. If it still does not fit, it gives way in this order:
  //   1) a shorter tempo readout   2) time signature presets (the Bar tab always has them)
  //   3) tighter touch targets (38 px)
  // Only if even that is not enough (a 16 x 16 bar on a very short phone) does it scroll,
  // because a clipped Play button is worse than a scrolling Deck.
  const MIN_HIT = 44
  const COMPACT_HIT = 38
  const CENTRE_SLACK = 10
  let deckEl: HTMLDivElement | undefined = $state()
  let drop = $state(0)
  let hit = $state(MIN_HIT)

  function fits(): boolean {
    const deck = deckEl
    return !deck || deck.scrollHeight <= deck.clientHeight + 1
  }

  function offCentre(): number {
    const readout = deckEl?.querySelector<HTMLElement>('.readout')
    if (!deckEl || !readout) return 0
    const r = readout.getBoundingClientRect()
    const d = deckEl.getBoundingClientRect()
    return Math.abs(r.top + r.height / 2 - (d.top + d.height / 2))
  }

  let working = false
  let again = false
  async function relayout() {
    if (working) { again = true; return }
    working = true
    do {
      again = false
      const widest = Math.round(Math.min(innerHeight * 0.07, (deckEl?.clientWidth ?? 375) * 0.13, 64))
      type Pick = { level: number; hit: number; off: number }
      let best = null as Pick | null
      search: for (const level of [0, 1, 2, 3, 4]) {
        const sizes: number[] = []
        if (level >= 3) sizes.push(COMPACT_HIT)
        else for (let h = Math.max(widest, MIN_HIT); h >= MIN_HIT; h -= 2) sizes.push(h)
        for (const size of sizes) {
          drop = level
          hit = size
          await tick()
          if (!fits()) continue
          const off = offCentre()
          if (!best || off < best.off - 0.5) best = { level, hit: size, off }
          if (off <= CENTRE_SLACK) break search
        }
        // a nearly centred fit is good enough; otherwise try giving up a row to centre the number
        if (best && best.off <= CENTRE_SLACK * 1.5) break
        // a fit with presets shown beats a centred layout without them only if it is nearly centred
        if (best && best.level === level && level >= 2) break
      }
      if (best && (drop !== best.level || hit !== best.hit)) {
        drop = best.level
        hit = best.hit
        await tick()
      } else if (!best) {
        drop = 4
        hit = COMPACT_HIT
        await tick()
      }
    } while (again)
    working = false
  }

  onMount(() => {
    const ro = new ResizeObserver(() => { void relayout() })
    if (deckEl) ro.observe(deckEl)
    return () => ro.disconnect()
  })

  // Anything that changes how tall a row is
  $effect(() => {
    void ctrl.state.grid.length
    void ctrl.state.grid.map((b) => b.clicks.length).join()
    void ctrl.view.scope
    void ctrl.view.modified
    void ctrl.state.largeType
    void relayout()
  })
</script>

<div class="screen deck" class:scrolls={drop >= 4} style="--hit: calc({hit}px * var(--u))" bind:this={deckEl}>
  <div class="zone top">
    <BarRow />
    <ClickEditor />
  </div>
  <TempoPanel tight={drop >= 1} />
  <div class="zone bottom">
    <StepGrid />
    {#if drop < 2}<PresetChips />{/if}
    <ModifiedBar />
    <SongCueRow />
    <TransportRow />
  </div>
</div>

<style>
  .deck {
    overflow: hidden; padding: 6px 10px; gap: 6px;
    display: grid; grid-template-rows: minmax(min-content, 1fr) auto minmax(min-content, 1fr);
  }
  .deck.scrolls { overflow-y: auto; }
  .zone { display: flex; flex-direction: column; gap: 6px; min-height: 0; }
  .zone.top { justify-content: flex-start; }
  .zone.bottom { justify-content: flex-end; }
  .zone.top > :global(.bar) { flex: 1 1 auto; }
  .zone.bottom > :global(.grid) { flex: 2 1 auto; grid-template-rows: 1fr 1fr; }
  .zone.bottom > :global(.transport) { flex: 1 1 auto; }
</style>
