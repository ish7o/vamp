# vamp

A free, offline browser metronome for drummers. It installs as a PWA, works one-handed on a
phone, and keeps everything on the device: no account, no backend, no network.

## Features

- **Tempo**: drag the readout to scrub, tap tempo, ±1 / ±5 / half / double.
- **Bar editing**: 1-16 beats, each with its own sound (accent, normal, quiet, off) and
  1-13 clicks that can be muted one by one, so any meter, subdivision or groove can be built.
- **Presets**: named meters you edit in Settings.
- **Practice**: tempo ramps toward a target BPM, a subdivision ladder (every beat steps through
  more clicks), gap click (bars heard / silent, or random),
  auto stop after bars or time, auto-advance to the next song.
- **Library**: songs and albums, with share links for a song or a whole album, plus JSON backups.

## Engineering highlights

- **Accurate timing**: clicks are scheduled ahead on the Web Audio clock, driven by a Web
  Worker ticker, so timing holds up even when the tab is in the background (main-thread
  timers get throttled there).
- **iOS audio unlock**: a gesture-bound sequence (audio session, silent buffer, resume)
  that gets sound working reliably on iOS WebKit.
- **Pure domain layer**: tempo, grid, ramp, mute and library logic in `src/domain/` has no
  DOM, audio or storage, and its grid ops are immutable.
- **Compact share links**: song and album data is packed into tuples, deflated, base64url
  encoded, then size-capped and fully re-validated when decoded.
- **Offline-first**: a service worker and localStorage; the live configuration is mirrored
  in the URL.

## Stack

Svelte 5 (runes), TypeScript, Vite, Web Audio API, Web Workers.

## Getting started

Requires Node 18+ and npm.

```sh
npm install
npm run dev
```

## Project layout

```
src/domain/   pure logic: beat grid, tempo, ramps, presets, library
src/audio/    MetronomeClock and the scheduler worker
src/storage/  localStorage, URL state, share links
src/lib/      screens (Deck, Practice, Library, Settings) and their parts
```

See [AGENTS.md](AGENTS.md) for architecture and contracts, and [DESIGN.md](DESIGN.md) for
the design system.
