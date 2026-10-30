<script lang="ts">
  import { useCtrl } from './ctrl.ts'
  const ctrl = useCtrl()
</script>

{#if ctrl.view.modified}
  <div class="changed" role="group" aria-label="Changed from the saved song">
    <span class="msg">● Changed</span>
    <button type="button" class="b primary" onclick={ctrl.act.updateSong}>Update</button>
    <button type="button" class="b" onclick={ctrl.act.saveSongAsNew}>Save as new</button>
    <button type="button" class="b" onclick={ctrl.act.revertSong}>Revert</button>
  </div>
{/if}

<style>
  .changed { display: grid; grid-template-columns: auto repeat(3, 1fr); gap: 4px; align-items: center; border: 2px solid var(--signal); padding: 2px 2px 2px 8px; background: var(--surface); }
  .msg { font-size: 0.62rem; font-weight: 900; letter-spacing: 0.06em; text-transform: uppercase; color: var(--signal); padding-right: 4px; }
  .b { min-height: var(--hit); border: 1px solid var(--line-hi); font-size: 0.64rem; font-weight: 800; letter-spacing: 0.02em; text-transform: uppercase; padding: 0 2px; }
  .b.primary { background: var(--signal); color: var(--signal-ink); border-color: var(--signal-hi); }
</style>
