<script lang="ts">
  import type { DialogSpec } from './ctrl.ts'

  // Only for naming, confirming a delete, and pasting or showing text. Everything else is inline.
  let { spec, onClose }: { spec: DialogSpec; onClose: () => void } = $props()

  // The dialog is re-created for every spec (keyed in App), so the initial value is read once on purpose.
  // svelte-ignore state_referenced_locally
  let value = $state(spec.value ?? '')
  let el: HTMLDialogElement | undefined = $state()

  $effect(() => {
    if (el && !el.open) el.showModal()
  })

  function submit(e: Event) {
    e.preventDefault()
    spec.onSubmit(value)
    onClose()
  }
</script>

<dialog bind:this={el} class="dialog" oncancel={onClose} aria-labelledby="dlg-title">
  <form onsubmit={submit}>
    <h2 id="dlg-title">{spec.title}</h2>
    {#if spec.kind === 'name'}
      <label for="dlg-input">{spec.label}</label>
      <!-- svelte-ignore a11y_autofocus -->
      <input id="dlg-input" class="text-input" type="text" maxlength="60" autocomplete="off" autofocus bind:value />
    {:else if spec.kind === 'text'}
      <label for="dlg-text">{spec.label}</label>
      <textarea id="dlg-text" rows="8" readonly={spec.readonly} bind:value></textarea>
    {:else}
      <p>{spec.label}</p>
    {/if}
    <div class="row">
      <button type="button" class="btn" onclick={onClose}>{spec.readonly ? 'Close' : 'Cancel'}</button>
      {#if !spec.readonly}
        <button type="submit" class="btn" class:primary={!spec.danger} class:danger={spec.danger}>{spec.confirmLabel}</button>
      {/if}
    </div>
  </form>
</dialog>

<style>
  .dialog {
    margin: auto; width: min(92vw, 420px);
    background: var(--surface); color: var(--text);
    border: 2px solid var(--text); padding: 16px;
  }
  .dialog::backdrop { background: rgb(0 0 0 / 0.75); }
  form { display: flex; flex-direction: column; gap: 12px; }
  h2 { font-size: 0.8rem; font-weight: 900; letter-spacing: 0.1em; text-transform: uppercase; color: var(--signal); }
  label, p { font-size: 0.8rem; color: var(--text-2); line-height: 1.4; }
  textarea {
    width: 100%; background: var(--bg); color: var(--text);
    border: 1px solid var(--line-hi); padding: 8px; resize: none;
    font-size: 0.75rem; user-select: text;
  }
  .row { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
  .danger { background: var(--warn); color: #fff; border-color: var(--warn); }
</style>
