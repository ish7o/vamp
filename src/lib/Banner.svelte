<script lang="ts">
  let {
    text,
    tone,
    action,
    onDismiss,
  }: {
    text: string
    /** `warn`: something went wrong (red). `info`: news, in the normal panel colours. */
    tone: 'warn' | 'info'
    action?: { label: string; run: () => void }
    onDismiss: () => void
  } = $props()
</script>

<div class="banner {tone}" role={tone === 'warn' ? 'alert' : 'status'}>
  <span class="text">{text}</span>
  {#if action}<button type="button" class="act" onclick={action.run}>{action.label}</button>{/if}
  <button type="button" class="x" aria-label="Dismiss" onclick={onDismiss}>×</button>
</div>

<style>
  .banner {
    display: flex; align-items: center; gap: 8px;
    padding: 0 4px 0 12px; min-height: var(--hit);
    font-weight: 800; font-size: 0.8rem;
  }
  .text { flex: 1; }
  .warn { background: var(--warn); color: #fff; }
  .info { background: var(--surface); color: var(--text); border-bottom: 1px solid var(--line-hi); }
  .act {
    min-height: calc(var(--hit) - 12px); padding: 0 12px;
    border: 1px solid var(--line-hi); color: var(--text);
    font-weight: 800; font-size: 0.8rem;
  }
  .x { min-width: var(--hit); min-height: var(--hit); font-size: 1.4rem; color: inherit; }
</style>
