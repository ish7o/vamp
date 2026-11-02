<script lang="ts">
  import { parseGroups } from '../domain/timeSignatures.ts'
  import type { AccentStyle, ClickMacro } from '../domain/beatGrid.ts'
  import BarRow from './BarRow.svelte'
  import PresetChips from './PresetChips.svelte'
  import { useCtrl } from './ctrl.ts'
  const ctrl = useCtrl()

  const STYLES: { id: AccentStyle; label: string }[] = [
    { id: 'groups', label: 'Group starts' },
    { id: 'first', label: 'Beat 1 only' },
    { id: 'every', label: 'Every beat' },
    { id: 'none', label: 'None' },
  ]
  const MACROS: { id: ClickMacro; label: string }[] = [
    { id: 'all', label: 'All' },
    { id: 'dotted', label: 'Dotted' },
    { id: 'shuffle', label: 'Shuffle' },
    { id: 'upbeat', label: 'Upbeat' },
  ]

  let groupsText = $state('')
  let groupsBad = $state(false)
  // Follow the bar while the field is not being edited
  $effect(() => {
    groupsText = ctrl.view.groupsText
    groupsBad = false
  })

  function commitGroups() {
    const g = parseGroups(groupsText)
    if (!g) { groupsBad = true; return }
    groupsBad = false
    if (g.join('+') !== ctrl.view.groupsText) ctrl.act.setGroups(g)
  }

  const sel = $derived(ctrl.view.selection)
  const scopeName = $derived(
    sel.length === 0 ? 'all beats' : sel.length === 1 ? `beat ${sel[0] + 1}` : `beats ${sel.map((i) => i + 1).join(', ')}`,
  )
</script>

<div class="screen">
  <div>
    <div class="section-tag">The bar <span class="val">{ctrl.view.label}</span></div>
    <BarRow />
    <p class="hint">Tap a beat to change its sound; hold it to select beats, then tap to add or remove. The click pattern below applies to {scopeName}.</p>
  </div>

  <div>
    <div class="section-tag">Time signature</div>
    <PresetChips />
    <p class="hint">A preset sets the beats, the clicks in each beat and the accents. The tempo always counts beats.</p>
  </div>

  <div class="panel">
    <h2>Accents</h2>
    <div class="seg" role="group" aria-label="Accent style">
      {#each STYLES as s (s.id)}
        <button type="button" class:on={ctrl.view.accentStyle === s.id} aria-pressed={ctrl.view.accentStyle === s.id} onclick={() => ctrl.act.setAccentStyle(s.id)}>{s.label}</button>
      {/each}
    </div>
    <div class="field">
      <label for="groups">Accent groups</label>
      <input
        id="groups"
        class="text-input"
        class:bad={groupsBad}
        type="text"
        inputmode="text"
        autocomplete="off"
        placeholder="2+2+3"
        bind:value={groupsText}
        onblur={commitGroups}
        onkeydown={(e) => { if (e.key === 'Enter') { e.preventDefault(); commitGroups() } }}
      />
    </div>
    <p class="hint {groupsBad ? 'warn' : ''}">
      {groupsBad ? 'Use numbers joined by +, like 2+2+3. The total is the number of beats (1 to 16).' : 'The numbers add up to the beats in the bar: 2+2+3 is 7 beats with accents on 1, 3 and 5.'}
    </p>
  </div>

  <div class="panel">
    <h2>Click pattern <span class="scope">for {scopeName}</span></h2>
    <div class="chips grid4">
      {#each MACROS as m (m.id)}
        <button type="button" class="btn" onclick={() => ctrl.act.applyMacro(m.id)}>{m.label}</button>
      {/each}
    </div>
    <button type="button" class="btn wide" disabled={sel.length === 0} onclick={ctrl.act.copyClicksToAll}>
      {sel.length === 0 ? "Copy a beat's clicks to every beat (hold a beat first)" : `Copy beat ${sel[0] + 1}'s clicks to every beat`}
    </button>
  </div>
</div>

<style>
  .scope { color: var(--signal); letter-spacing: 0; text-transform: none; margin-left: 6px; }
  .text-input.bad { border-color: var(--warn); }
</style>
