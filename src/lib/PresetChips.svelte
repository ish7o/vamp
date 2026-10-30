<script lang="ts">
  import { METER_PRESETS } from '../domain/timeSignatures.ts'
  import { useCtrl } from './ctrl.ts'
  const ctrl = useCtrl()
</script>

<div class="presets" role="group" aria-label="Time signature presets">
  {#each METER_PRESETS as preset (preset.name)}
    <button
      type="button"
      class="preset"
      class:on={ctrl.view.label === preset.name}
      aria-pressed={ctrl.view.label === preset.name}
      onclick={() => ctrl.act.applyPreset(preset)}
    >{preset.name}</button>
  {/each}
</div>

<style>
  .presets { display: grid; grid-template-columns: repeat(4, 1fr); gap: 4px; }
  .preset {
    min-height: var(--hit);
    border: 1px solid var(--line-hi); background: var(--surface);
    font-weight: 900; font-size: 0.85rem;
  }
  .preset.on { background: var(--text); color: var(--bg); border-color: var(--text); }
</style>
