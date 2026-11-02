<script lang="ts">
  import { fly } from 'svelte/transition'
  import { motionMs } from './motion.ts'
  import { useCtrl } from './ctrl.ts'
  const ctrl = useCtrl()

  function undo() {
    const fn = ctrl.ui.toast?.undo
    ctrl.act.dismissToast()
    fn?.()
  }
</script>

{#if ctrl.ui.toast}
  <!-- Tapping the message dismisses the toast; only Undo undoes. -->
  <div class="toast" role="status" in:fly={{ y: 12, duration: motionMs(160) }} out:fly={{ y: 12, duration: motionMs(120) }}>
    <button type="button" class="msg" aria-label="{ctrl.ui.toast.message}. Dismiss" onclick={ctrl.act.dismissToast}>{ctrl.ui.toast.message}</button>
    {#if ctrl.ui.toast.undo}
      <button type="button" class="undo" onclick={undo}>Undo</button>
    {/if}
  </div>
{/if}

<style>
  .toast {
    position: absolute; left: 10px; right: 10px;
    bottom: calc(var(--hit) * 1.3 + 64px);
    display: flex; align-items: stretch; gap: 10px;
    background: var(--text); color: var(--bg);
    padding: 0 4px 0 0; min-height: var(--hit);
    font-weight: 800; font-size: 0.8rem; z-index: 30;
    border: 2px solid var(--signal);
  }
  .msg {
    flex: 1; min-width: 0; text-align: left; padding: 0 0 0 14px;
    background: none; border: 0; color: inherit; font: inherit;
  }
  .undo {
    align-self: center;
    min-height: var(--hit); padding: 0 16px;
    background: var(--signal); color: var(--signal-ink);
    font-weight: 900; text-transform: uppercase; letter-spacing: 0.06em;
  }
</style>
