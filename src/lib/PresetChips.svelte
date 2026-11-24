<script lang="ts">
  import { useCtrl } from './ctrl.ts'
  const ctrl = useCtrl()

  /** Thin rows: the Deck's fallback on short screens instead of dropping the presets. */
  let { compact = false }: { compact?: boolean } = $props()
</script>

{#if ctrl.state.presets.length > 0}
  <div class="presets tone-pattern" class:compact data-tour="presets" role="group" aria-label="Time signature presets">
    {#each ctrl.state.presets as preset (preset.name)}
      <button
        type="button"
        class="preset name-chip"
        class:on={ctrl.view.label === preset.name}
        aria-pressed={ctrl.view.label === preset.name}
        onclick={() => ctrl.act.applyPreset(preset)}
      ><span class="name-fit" style="--len: {preset.name.length}">{preset.name}</span></button>
    {/each}
  </div>
{/if}

<style>
  /* Always four to a row, so each chip has room for an 8-character name. */
  .presets { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 4px; }
  .preset {
    min-height: var(--hit); padding: 0 4px;
    border: 1px solid var(--line-hi); background: var(--surface);
    font-weight: 900; color: var(--tone-text, var(--text));
  }
  .preset.on { background: var(--pattern-on, var(--text)); color: var(--pattern-on-ink, var(--bg)); border-color: var(--pattern-on, var(--text)); }
  .presets.compact { gap: 3px; }
  .presets.compact .preset { min-height: calc(var(--hit) * 0.62); }
</style>
