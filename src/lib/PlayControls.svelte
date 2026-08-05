<script lang="ts">
  let { running, onPlay, onTap }: {
    running: boolean
    onPlay: () => void
    onTap: () => void
  } = $props()
</script>

<div class="play-row">
  <button class="btn-tap" onclick={onTap}>Tap</button>
  <button class="btn-play" class:stopped={!running} onclick={onPlay}>
    {running ? '■' : '▶'}
  </button>
</div>

<style>
  .play-row {
    display: flex; justify-content: center; gap: 1rem; align-items: center;
  }
  .btn-play {
    width: 72px; height: 72px; border-radius: 50%;
    border: none; background: #b3352b; color: #f4e7c9;
    font-family: Georgia, 'Times New Roman', serif;
    font-size: 1.3rem; cursor: pointer;
    display: flex; align-items: center; justify-content: center;
    box-shadow: 0 3px 0 #6e1f18, inset 0 1px 0 rgba(244,231,201,0.3);
    transition: background 0.15s, transform 0.1s, box-shadow 0.1s;
  }
  .btn-play:hover { background: #c84438; }
  .btn-play:active { transform: scale(0.95); box-shadow: 0 1px 0 #6e1f18; }
  .btn-play.stopped { background: #b3352b; }
  .btn-tap {
    padding: 0.6rem 1.4rem; border-radius: 999px; border: 1px solid #3a322a;
    background: none; color: #a3967a; font-family: inherit; font-size: 0.9rem; cursor: pointer;
    transition: background 0.15s, color 0.15s, border-color 0.15s;
  }
  .btn-tap:hover { background: #1c1915; color: #e8e4da; border-color: #6a5c42; }
</style>
