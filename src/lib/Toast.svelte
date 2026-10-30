<script lang="ts">
  import { useCtrl } from './ctrl.ts'
  const ctrl = useCtrl()

  function undo() {
    const fn = ctrl.ui.toast?.undo
    ctrl.act.dismissToast()
    fn?.()
  }
</script>

{#if ctrl.ui.toast}
  <div class="toast" role="status">
    <span>{ctrl.ui.toast.message}</span>
    {#if ctrl.ui.toast.undo}
      <button type="button" class="undo" onclick={undo}>Undo</button>
    {/if}
  </div>
{/if}

<style>
  .toast {
    position: absolute; left: 10px; right: 10px;
    bottom: calc(var(--hit) * 1.3 + 64px);
    display: flex; align-items: center; justify-content: space-between; gap: 10px;
    background: var(--text); color: var(--bg);
    padding: 0 4px 0 14px; min-height: var(--hit);
    font-weight: 800; font-size: 0.8rem; z-index: 30;
    border: 2px solid var(--signal);
  }
  .undo {
    min-height: var(--hit); padding: 0 16px;
    background: var(--signal); color: var(--signal-ink);
    font-weight: 900; text-transform: uppercase; letter-spacing: 0.06em;
  }
</style>
