<script lang="ts">
  import { useCtrl, type Tab } from './ctrl.ts'
  const ctrl = useCtrl()

  const TABS: { id: Tab; label: string }[] = [
    { id: 'deck', label: 'Deck' },
    { id: 'bar', label: 'Bar' },
    { id: 'practice', label: 'Practice' },
    { id: 'library', label: 'Library' },
    { id: 'settings', label: 'Settings' },
  ]
</script>

<div class="tabbar mirror" role="tablist" aria-label="Sections">
  {#each TABS as t (t.id)}
    <button
      type="button"
      role="tab"
      class="tab"
      aria-selected={ctrl.ui.tab === t.id}
      onclick={() => ctrl.act.setTab(t.id)}
    >{t.label}</button>
  {/each}
</div>

<style>
  .tabbar {
    display: flex;
    border-top: 2px solid var(--text);
    background: var(--bg);
    padding-bottom: env(safe-area-inset-bottom);
    flex: none;
  }
  .tab {
    flex: 1;
    min-height: calc(var(--hit) * 1.2);
    border-right: 1px solid var(--line);
    color: var(--dim);
    font-weight: 800; font-size: 0.7rem; letter-spacing: 0.04em; text-transform: uppercase;
  }
  .tab:last-child { border-right: 0; }
  .tab[aria-selected="true"] { background: var(--text); color: var(--bg); }
</style>
