<script lang="ts">
  import { onMount, tick } from 'svelte'
  import BarRow from './BarRow.svelte'
  import ClickEditor from './ClickEditor.svelte'
  import ModifiedBar from './ModifiedBar.svelte'
  import PresetChips from './PresetChips.svelte'
  import SongCueRow from './SongCueRow.svelte'
  import TempoPanel from './TempoPanel.svelte'
  import TransportRow from './TransportRow.svelte'
  import { useCtrl } from './ctrl.ts'
  const ctrl = useCtrl()

  // The Deck never scrolls and keeps the tempo number in the middle: the pattern (bar, editor) sits
  // above it and the controls (steps, presets, song, Play) below. The touch size grows with the
  // screen; when one zone is taller than half the free space, the size steps down until the number
  // is centred. If it still does not fit, it gives way in this order:
  //   1) time signature presets shrink to one short row (they are never removed)   2) tighter touch targets (38 px)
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

  // bound sizes (bind:clientWidth) update after layout, so let a frame pass before measuring
  const settle = async () => { await tick(); await new Promise<void>((r) => requestAnimationFrame(() => r())) }

  let working = false
  let again = false
  async function relayout() {
    if (working) { again = true; return }
    working = true
    let retries = 0
    do {
      again = false
      const widest = Math.round(Math.min(innerHeight * 0.07, (deckEl?.clientWidth ?? 375) * 0.13, 64))
      type Pick = { level: number; hit: number; off: number }
      let best = null as Pick | null
      search: for (const level of [0, 1, 2, 3]) {
        const sizes: number[] = []
        if (level >= 2) sizes.push(COMPACT_HIT)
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
        // a nearly centred fit is good enough; otherwise try compacting the presets to centre the number
        if (best && best.off <= CENTRE_SLACK * 1.5) break
        // once compacted, a fit at this level beats going smaller still
        if (best && best.level === level && level >= 1) break
      }
      if (best && (drop !== best.level || hit !== best.hit)) {
        drop = best.level
        hit = best.hit
        await tick()
      } else if (!best) {
        drop = 3
        hit = COMPACT_HIT
        await tick()
      }
      // the click editor and bar regroup from bound widths, which update a frame later: check once more
      await settle()
      if (!fits() && drop < 3 && retries++ < 2) again = true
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
    void ctrl.deck.focus
    void ctrl.state.presets.length
    void ctrl.view.modified
    void ctrl.state.largeType
    void relayout()
  })
</script>

<div class="screen deck" class:scrolls={drop >= 3} style="--hit: calc({hit}px * var(--u))" bind:this={deckEl}>
  <div class="zone top">
    <BarRow />
    <ClickEditor />
  </div>
  <TempoPanel />
  <div class="zone bottom">
    <PresetChips compact={drop >= 1} />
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
  .zone.bottom > :global(.transport) { flex: 1 1 auto; }
</style>
