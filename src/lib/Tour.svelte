<script lang="ts">
  import { onMount } from 'svelte'
  import { fade } from 'svelte/transition'
  import { useCtrl } from './ctrl.ts'
  import { motionMs } from './motion.ts'
  import { tourSteps } from './tour.ts'
  const ctrl = useCtrl()

  // A scrim over the whole app with a hole over the step's control: four blockers around the hole
  // leave only that control touchable. It never edits anything itself; the App moves to the next step.
  const steps = $derived(tourSteps(ctrl.state.presets.length))
  const at = $derived(ctrl.ui.tour ?? 0)
  const step = $derived(steps[at])
  const last = $derived(at === steps.length - 1)

  type Box = { x: number; y: number; w: number; h: number }
  let hole = $state<Box | null>(null)
  let vw = $state(0)
  let vh = $state(0)

  // The Deck re-lays itself out and the click editor grows, so the target is measured every frame.
  onMount(() => {
    let raf = 0
    const frame = () => {
      const w = document.documentElement.clientWidth
      const h = document.documentElement.clientHeight
      if (w !== vw) vw = w
      if (h !== vh) vh = h
      const name = step?.target
      const el = name ? document.querySelector<HTMLElement>(`[data-tour="${name}"]`) : null
      if (!el) {
        if (hole) hole = null
      } else {
        const r = el.getBoundingClientRect()
        // Only a 16 x 16 bar on a short phone makes the Deck scroll. The hole is clipped to the screen
        // area, so a control half under the tab bar never opens a way to the tabs.
        const clip = el.closest('main')?.getBoundingClientRect() ?? { left: 0, top: 0, right: w, bottom: h }
        if (r.top < clip.top - 1 || r.bottom > clip.bottom + 1) el.scrollIntoView({ block: 'nearest' })
        const x = Math.max(r.left, clip.left)
        const y = Math.max(r.top, clip.top)
        const next = { x, y, w: Math.max(Math.min(r.right, clip.right) - x, 0), h: Math.max(Math.min(r.bottom, clip.bottom) - y, 0) }
        if (!hole || hole.x !== next.x || hole.y !== next.y || hole.w !== next.w || hole.h !== next.h) hole = next
      }
      raf = requestAnimationFrame(frame)
    }
    frame()
    return () => cancelAnimationFrame(raf)
  })

  // The card sits in the half of the screen away from the control.
  const cardTop = $derived(hole !== null && hole.y + hole.h / 2 > vh / 2)
</script>

<div class="tour">
  {#if hole}
    <div class="block" style="left: 0; top: 0; width: 100%; height: {Math.max(hole.y, 0)}px"></div>
    <div class="block" style="left: 0; top: {hole.y + hole.h}px; width: 100%; bottom: 0"></div>
    <div class="block" style="left: 0; top: {hole.y}px; width: {Math.max(hole.x, 0)}px; height: {hole.h}px"></div>
    <div class="block" style="left: {hole.x + hole.w}px; top: {hole.y}px; right: 0; height: {hole.h}px"></div>
    {#key at}
      <div
        class="ring"
        style="left: {hole.x}px; top: {hole.y}px; width: {hole.w}px; height: {hole.h}px"
        in:fade={{ duration: motionMs(150) }}
      ></div>
    {/key}
  {:else}
    <div class="block" style="inset: 0"></div>
  {/if}

  {#key at}
    <div
      class="card"
      class:top={cardTop}
      class:middle={hole === null}
      role="dialog"
      aria-label="Tour of the Deck"
      in:fade={{ duration: motionMs(150) }}
    >
      <p class="text" aria-live="polite">{step?.text}</p>
      <div class="foot">
        <span class="count">{at + 1} of {steps.length}</span>
        {#if last}
          <button type="button" class="btn primary" onclick={ctrl.act.endTour}>Done</button>
        {:else}
          <button type="button" class="btn" onclick={ctrl.act.endTour}>Skip</button>
        {/if}
      </div>
    </div>
  {/key}
</div>

<style>
  .tour { position: fixed; inset: 0; z-index: 50; pointer-events: none; }
  .block { position: absolute; background: rgb(0 0 0 / 0.72); pointer-events: auto; touch-action: none; }
  .ring { position: absolute; outline: 2px solid var(--signal); outline-offset: 3px; pointer-events: none; }
  .card {
    position: absolute; left: 0; right: 0; bottom: calc(14px + env(safe-area-inset-bottom));
    width: calc(100% - 32px); max-width: 448px; margin: 0 auto;
    display: flex; flex-direction: column; gap: 10px; padding: 12px;
    background: var(--surface); border: 1px solid var(--line-hi); color: var(--text);
    pointer-events: auto;
  }
  .card.top { top: calc(14px + env(safe-area-inset-top)); bottom: auto; }
  .card.middle { top: 50%; bottom: auto; transform: translateY(-50%); }
  .text { font-size: 0.95rem; font-weight: 800; line-height: 1.35; }
  .foot { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
  .count { font-size: 0.7rem; font-weight: 800; letter-spacing: 0.12em; text-transform: uppercase; color: var(--dim); font-variant-numeric: tabular-nums; }
  .foot .btn { min-width: calc(var(--hit, 44px) * 2); }
</style>
