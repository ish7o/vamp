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

  // The Deck never scrolls. If everything does not fit, it gives way in this order:
  //   1) halve / double   2) time signature presets (the Bar tab always has them)
  //   3) tighter touch targets (44 px to 38 px)
  // Only if even that is not enough (a 16 x 16 bar on a very short phone) does it scroll,
  // because a clipped Play button is worse than a scrolling Deck.
  const MIN_READOUT = 76
  let deckEl: HTMLDivElement | undefined = $state()
  let drop = $state(0)

  function fits(): boolean {
    const deck = deckEl
    if (!deck) return true
    const tempo = deck.querySelector<HTMLElement>('.tempo')
    const readout = deck.querySelector<HTMLElement>('.readout')
    if (deck.scrollHeight > deck.clientHeight + 1) return false
    // the tempo section may shrink below its own content and spill onto the rows below
    if (tempo && tempo.scrollHeight > tempo.clientHeight + 1) return false
    return !readout || readout.getBoundingClientRect().height >= MIN_READOUT
  }

  let working = false
  let again = false
  async function relayout() {
    if (working) { again = true; return }
    working = true
    do {
      again = false
      for (const level of [0, 1, 2, 3, 4]) {
        drop = level
        await tick()
        if (fits()) break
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

<div class="screen deck" class:compact={drop >= 3} class:scrolls={drop >= 4} bind:this={deckEl}>
  <SongCueRow />
  <ModifiedBar />
  <TempoPanel showHalfDouble={drop < 1} />
  <BarRow />
  <ClickEditor />
  {#if drop < 2}<PresetChips />{/if}
  <TransportRow />
</div>

<style>
  .deck { overflow: hidden; gap: 4px; padding: 6px 10px; }
  .deck.compact { --hit: calc(38px * var(--u)); }
  .deck.scrolls { overflow-y: auto; }
  .deck.scrolls > :global(.tempo) { flex: none; }
  .deck > :global(*) { flex: none; }
  .deck > :global(.tempo) { flex: 1 1 auto; }
</style>
