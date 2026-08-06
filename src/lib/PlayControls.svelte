<script lang="ts">
  let { running, onPlay, onTap }: {
    running: boolean
    onPlay: () => void
    onTap: () => void
  } = $props()
</script>

<div class="play-row">
  <button class="btn-tap" onclick={onTap}>Tap</button>
  <button class="btn-play" class:stopped={!running} onclick={onPlay} aria-label={running ? 'Stop' : 'Play'}>
    {#if running}
      <svg class="ico ico-stop" viewBox="0 0 24 24" aria-hidden="true">
        <rect x="5" y="5" width="14" height="14" />
      </svg>
    {:else}
      <svg class="ico ico-play" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M8 4.5v15l13-7.5z" />
      </svg>
    {/if}
  </button>
</div>

<style>
  .play-row {
    display: flex; justify-content: center; gap: 1rem; align-items: center;
  }
  .btn-play {
    width: 72px; height: 72px; border-radius: 50%;
    border: none; background: var(--accent); color: var(--on-accent);
    font-family: Georgia, 'Times New Roman', serif;
    font-size: 1.3rem; cursor: pointer;
    display: flex; align-items: center; justify-content: center;
    box-shadow: 0 3px 0 var(--accent-dark), inset 0 1px 0 rgba(255,255,255,0.25);
    transition: background 0.15s, transform 0.1s, box-shadow 0.1s;
  }
  .btn-play:hover { background: var(--accent-hi); }
  .btn-play:active { transform: scale(0.95); box-shadow: 0 1px 0 var(--accent-dark); }
  .btn-play.stopped { background: var(--accent); }
  .ico { fill: currentColor; width: 26px; height: 26px; display: block; }
  .ico-stop rect { width: 14px; height: 14px; }
  .btn-tap {
    padding: 0.6rem 1.4rem; border-radius: 999px; border: 1px solid var(--border);
    background: none; color: var(--muted); font-family: inherit; font-size: 0.9rem; cursor: pointer;
    transition: background 0.15s, color 0.15s, border-color 0.15s;
  }
  .btn-tap:hover { background: var(--panel-2); color: var(--text); border-color: var(--border-hi); }
</style>
