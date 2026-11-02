<script lang="ts">
  import { useCtrl } from './ctrl.ts'
  const ctrl = useCtrl()

  const meta = $derived(
    ctrl.view.cueIndex >= 0
      ? `${ctrl.view.cueAlbumName} · ${ctrl.view.cueIndex + 1} of ${ctrl.view.cueTotal}`
      : `${ctrl.view.cueAlbumName} · ${ctrl.view.cueTotal} song${ctrl.view.cueTotal === 1 ? '' : 's'}`,
  )
</script>

<div class="cue">
  <button
    type="button"
    class="nav"
    disabled={!ctrl.view.cuePrev}
    aria-label={ctrl.view.cuePrev ? `Previous song: ${ctrl.view.cuePrev.title}` : 'Previous song'}
    onclick={() => ctrl.act.cue(-1)}
  >◀</button>
  <div class="info">
    <span class="meta">{meta}</span>
    <span class="title" class:none={!ctrl.view.current}>{ctrl.view.current ? ctrl.view.current.title : 'No song loaded'}</span>
  </div>
  {#if ctrl.view.current}
    <button type="button" class="eject" aria-label="Unload {ctrl.view.current.title}" onclick={ctrl.act.unloadSong}>✕</button>
  {:else}
    <span></span>
  {/if}
  <button
    type="button"
    class="nav"
    disabled={!ctrl.view.cueNext}
    aria-label={ctrl.view.cueNext ? `Next song: ${ctrl.view.cueNext.title}` : 'Next song'}
    onclick={() => ctrl.act.cue(1)}
  >▶</button>
</div>

<style>
  .cue { display: grid; grid-template-columns: calc(var(--hit) * 1.1) minmax(0, 1fr) auto calc(var(--hit) * 1.1); border: 2px solid var(--line-hi); background: var(--surface); }
  /* Unload: inside the row so it adds no height; red only while pressed (red reports danger, it does not decorate). */
  .eject { width: var(--hit); min-height: calc(var(--hit) * 1.05); border-left: 1px solid var(--line); font-size: 0.95rem; font-weight: 900; color: var(--dim); }
  .eject:hover { color: var(--text); }
  .eject:active { color: var(--warn); }
  .nav { min-height: calc(var(--hit) * 1.05); font-size: 1.1rem; font-weight: 900; }
  .nav:first-child { border-right: 1px solid var(--line); }
  .nav:last-child { border-left: 1px solid var(--line); }
  .nav:hover:not(:disabled) { color: var(--signal); }
  .info { display: flex; flex-direction: column; justify-content: center; gap: 1px; min-width: 0; padding: 2px 10px; }
  .meta { font-size: 0.6rem; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase; color: var(--dim); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .title { font-size: 0.95rem; font-weight: 900; color: var(--signal-hi); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; text-transform: uppercase; }
  .title.none { color: var(--muted); }
</style>
