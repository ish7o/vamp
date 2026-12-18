# TODO

## Release

Do these in order, one commit per step. The formats are described in `docs/formats-proposal.md`.

1. Formats (before the first release; installed copies can't be fixed later)
   - [x] Stop losing data: a damaged beat or preset no longer wipes the rest; the library limits apply when adding
   - [x] Storage keys `mtr.settings` / `mtr.library` / `mtr.device`, each with a version and a chain of migrations
   - [x] Rescue copy before overwriting broken or newer data; an older build never saves over newer data
   - [x] Share links in `#s=…` with a reason when they fail; self-describing backup files; one import for files, text and links
   - [x] Manifest `"id": "/"`
2. Versioning (planned in `docs/versioning-plan.md`)
   - [x] `npm run build` runs `check` first, so Vercel won't deploy broken code
   - [x] Version from `package.json` shown in Settings and used in the service-worker cache name
   - [x] `CHANGELOG.md`, readable in Settings
   - [x] "New version ready" banner, shown only while stopped
3. First release
   - [x] Pick the name (vamp, at vamp.ishto.me); update the domain, manifest, README and docs (before release: a new domain starts installed copies with no data)
   - [x] Tag `v0.1.0`

## Bugs

- [x] In selection mode, pressing a beat still plays the hold animation (the line along the bottom); it shouldn't while beats are selected
- [x] Two open tabs overwrite each other's library edits
- [x] Full or blocked storage fails silently; say so when saving doesn't work

## Deck

- [x] First-visit tutorial: learn the Deck by doing it (`docs/tutorial-plan.md`)
- [ ] Remove the song row from the Deck completely
- [ ] Rethink the count-in display (maybe light the beats up white)
- [x] Show ramp progress: a line along the bottom of the BPM readout that fills from the start tempo to the target (the same line can show the auto stop timer)
- [ ] Show the elapsed time in the BPM button on the Main screen
- [ ] Swing
- [ ] Per-click volume

## Practice

- [x] Tempo ramp: no limit, stop at the goal, or back and forth between the start tempo and the goal
- [x] Subdivision ladder: every beat steps through more clicks, bar after bar
- [ ] Speed trainer that raises the tempo after a clean run

## Library

- [x] Drag to reorder songs, like Apple Music: a handle of a few grey horizontal lines, with a smooth animation
- [x] Merge a backup into the library instead of replacing it, choosing which songs and albums to bring in
- [ ] Export songs and albums as a file: one, or several picked in a select mode
- [ ] QR code or short link for sharing
- [x] Notes on a song, and a best tempo (say, top paradiddle speed) with a "use current tempo" button; a ramp run could offer to save the tempo it reached
- [ ] Idea: practice log (date, song, tempo, time played) in its own storage key, with a small progress line per song

## Tuner

- [ ] Idea: a tuner from the microphone, either chromatic or for drums (the strongest low peak after a hit). Needs its own audio context with the metronome stopped, and a decision on where it lives in the tabs

## Settings

- [x] Confirm before deleting a preset
- [x] Animate preset reordering
- [x] Remove the in-ear side setting (the mono click already reaches a single earbud)
- [x] Rename "Left-handed layout" to "Mirror"
- [x] Fold the presets section like the Practice sections (closed by default)
- [x] Install button
- [ ] Light versions of the Stage, Pop, Velvet and Slate themes
- [ ] Language support

## Polish

- [x] Make shared controls look the same on every tab (the Practice switches differ from the Settings ones)
- [x] Remove the leftover labels at the bottom of Practice and Settings
- [x] Remove the keyboard shortcuts (←/→ and PageUp/PageDown step through songs); a pocket metronome doesn't need them
- [x] Don't lose the last edit when the tab is closed right after it
