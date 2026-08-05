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
    border: none; background: #f04e4e; color: #fff;
    font-size: 1.4rem; cursor: pointer;
    display: flex; align-items: center; justify-content: center;
    transition: background 0.15s, transform 0.1s;
  }
  .btn-play:hover { background: #d94040; }
  .btn-play:active { transform: scale(0.95); }
  .btn-play.stopped { background: #f04e4e; }
  .btn-tap {
    padding: 0.6rem 1.4rem; border-radius: 999px; border: 1px solid #333;
    background: none; color: #aaa; font-size: 0.9rem; cursor: pointer;
    transition: background 0.15s, color 0.15s;
  }
  .btn-tap:hover { background: #1a1a1a; color: #e0e0e0; }
</style>
