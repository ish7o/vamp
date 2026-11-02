<script lang="ts">
  import { PRESET_NAME_MAX, cleanPresetName, presetNameProblem, type MeterPreset } from '../domain/timeSignatures.ts'
  import BarRow from './BarRow.svelte'
  import ClickEditor from './ClickEditor.svelte'
  import { createDraftBar } from './draftBar.svelte.ts'
  import { useCtrl } from './ctrl.ts'
  const ctrl = useCtrl()

  /**
   * Edits one preset inline in Settings with the same bar row and click editor as the Deck. Nothing is
   * saved until Accept. `index` null = a new preset.
   */
  let { index, start, onClose }: { index: number | null; start: MeterPreset; onClose: () => void } = $props()

  // The editor is created for one preset (keyed by its caller), so the starting values are read once.
  // svelte-ignore state_referenced_locally
  let name = $state(start.name)
  // svelte-ignore state_referenced_locally
  const draft = createDraftBar(start.grid, () => cleanPresetName(name) || 'New preset')

  const problem = $derived(presetNameProblem(name, ctrl.state.presets, index))
  const shown = $derived(cleanPresetName(name))

  function accept() {
    if (problem) return
    ctrl.act.savePreset(index, { name, grid: draft.grid })
    onClose()
  }

  function remove() {
    if (index === null) return
    ctrl.act.deletePreset(index)
    onClose()
  }
</script>

<section class="editor-panel" aria-label={index === null ? 'New preset' : `Edit preset ${start.name}`}>
  <div class="name-row">
    <label for="preset-name-{index ?? 'new'}" class="lbl">Name</label>
    <input
      id="preset-name-{index ?? 'new'}"
      class="text-input"
      class:bad={problem}
      type="text"
      maxlength={PRESET_NAME_MAX}
      autocomplete="off"
      bind:value={name}
      onkeydown={(e) => { if (e.key === 'Enter') { e.preventDefault(); accept() } }}
    />
    <span class="chip name-chip" aria-hidden="true"><span class="name-fit" style="--len: {Math.max(shown.length, 1)}">{shown || '?'}</span></span>
  </div>
  {#if problem}<p class="hint warn">{problem}</p>{/if}

  <BarRow bar={draft} />
  <ClickEditor bar={draft} hint={false} />
  <p class="hint">Tap a beat to change its sound; hold to select beats for the clicks below.</p>

  <div class="tools">
    <button type="button" class="btn" onclick={() => draft.load(ctrl.state.grid)}>Copy the Deck's bar</button>
    {#if index !== null}<button type="button" class="btn danger" onclick={remove}>Delete</button>{/if}
  </div>
  <div class="actions">
    <button type="button" class="btn primary" disabled={!!problem} onclick={accept}>Accept</button>
    <button type="button" class="btn" onclick={onClose}>Cancel</button>
  </div>
</section>

<style>
  .editor-panel {
    display: flex; flex-direction: column; gap: 8px;
    padding: 10px; border: 1px solid var(--line-hi); background: var(--bg);
  }
  .name-row { display: grid; grid-template-columns: auto minmax(0, 1fr) calc(var(--hit) * 1.8); gap: 8px; align-items: center; }
  .lbl { font-size: 0.7rem; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase; color: var(--dim); }
  .text-input.bad { border-color: var(--warn); }
  .chip {
    min-height: var(--hit); display: flex; align-items: center; justify-content: center; padding: 0 4px;
    border: 1px solid var(--line-hi); background: var(--surface); font-weight: 900;
  }
  .tools { display: flex; gap: 8px; }
  .tools .btn { flex: 1; }
  .actions { display: grid; grid-template-columns: 2fr 1fr; gap: 8px; }
</style>
