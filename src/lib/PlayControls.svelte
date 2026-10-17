<script lang="ts">
  let { running, onPlay }: {
    running: boolean
    onPlay: () => void
  } = $props()
</script>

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

<style>
  .btn-play {
    width: var(--play-size, 88px); height: var(--play-size, 88px); border-radius: 50%;
    border: none; background: var(--accent); color: var(--on-accent);
    font-family: Georgia, 'Times New Roman', serif;
    font-size: 1.3rem; cursor: pointer;
    display: flex; align-items: center; justify-content: center;
    box-shadow: 0 3px 0 var(--accent-dark), inset 0 1px 0 rgba(255,255,255,0.25);
    transition: background 0.15s, transform 0.1s, box-shadow 0.1s;
    -webkit-user-select: none; user-select: none; touch-action: manipulation;
    -webkit-touch-callout: none;
  }
  .btn-play:hover { background: var(--accent-hi); }
  .btn-play:active { transform: scale(0.95); box-shadow: 0 1px 0 var(--accent-dark); }
  .btn-play.stopped { background: var(--accent); }
  .ico { fill: currentColor; width: 28px; height: 28px; display: block; pointer-events: none; }
  .ico-stop rect { width: 14px; height: 14px; }
</style>
