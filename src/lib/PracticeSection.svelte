<script lang="ts">
  import type { Snippet } from 'svelte'
  import { slide } from 'svelte/transition'
  import { motionMs } from './motion.ts'

  let {
    id,
    title,
    description,
    summary,
    active,
    open,
    onActive,
    onOpen,
    tone,
    children,
  }: {
    id: string
    title: string
    description: string
    /** Shown instead of the description while the section is closed. */
    summary: string
    /** Leave out `active`/`onActive` for a section without an on/off switch. */
    active?: boolean
    open: boolean
    onActive?: (on: boolean) => void
    onOpen: (open: boolean) => void
    /** What the section's tool changes; its title, switch and controls take that colour. */
    tone?: 'time' | 'pattern' | 'run'
    children: Snippet
  } = $props()
</script>

<section class="panel section {tone ? `tone-${tone}` : ''}" class:on={active}>
  <div class="head">
    <button type="button" class="title" aria-expanded={open} aria-controls="{id}-body" onclick={() => onOpen(!open)}>
      <h2>{title}</h2>
      <span class="sub">{open ? description : active !== false ? summary : 'Off'}</span>
    </button>
    {#if onActive}
      <button type="button" class="toggle" role="switch" aria-checked={!!active} aria-label="{title} on" onclick={() => onActive(!active)}>
        <span class="track"><span class="knob"></span></span>
      </button>
    {:else}
      <span></span>
    {/if}
    <button type="button" class="fold" aria-expanded={open} aria-controls="{id}-body" aria-label={open ? `Hide ${title}` : `Show ${title}`} onclick={() => onOpen(!open)}>
      {open ? '−' : '+'}
    </button>
  </div>
  {#if open}
    <div class="body" id="{id}-body" transition:slide={{ duration: motionMs(180) }}>
      {@render children()}
    </div>
  {/if}
</section>

<style>
  .section { padding: 0; gap: 0; }
  .section.on { border-color: var(--signal-hi); }
  .head { display: grid; grid-template-columns: minmax(0, 1fr) auto var(--hit); align-items: center; }
  .title {
    min-height: var(--hit); padding: 10px 12px; text-align: left;
    display: flex; flex-direction: column; gap: 3px; min-width: 0;
  }
  .title h2 { font-size: .85rem; font-weight: 900; letter-spacing: .08em; text-transform: uppercase; color: var(--tone-text, var(--text)); }
  .sub { font-size: .75rem; color: var(--dim); line-height: 1.35; }
  .on .sub { color: var(--text-2); }
  .toggle { align-self: stretch; min-height: var(--hit); padding: 0 8px; display: flex; align-items: center; }
  .track {
    width: 46px; height: 26px; padding: 2px; border-radius: 13px;
    border: 1px solid var(--line-hi); background: var(--bg);
    display: flex; align-items: center;
  }
  .knob { width: 20px; height: 20px; border-radius: 50%; background: var(--muted); transition: transform 120ms, background 120ms; }
  .toggle[aria-checked="true"] .track { background: var(--signal); border-color: var(--signal-hi); }
  .toggle[aria-checked="true"] .knob { transform: translateX(20px); background: var(--signal-ink); }
  .fold { align-self: stretch; min-height: var(--hit); font-size: 1.3rem; font-weight: 900; border-left: 1px solid var(--line); }
  .body { padding: 0 12px 12px; display: flex; flex-direction: column; gap: 10px; }
</style>
