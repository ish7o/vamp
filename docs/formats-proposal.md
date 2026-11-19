# Data and link formats (proposal)

Status: proposal for the release steps in `TODO.md`. This is a summary rebuilt from the
original write-up (2026-11-12), whose full text was lost; details still need working out
when each step is built.

## Decisions already made

- Storage key prefix: `mtr.` (no app name, so a rename doesn't touch saved data).
- Existing share links have no users to protect: the share format can change freely before release.
- Library limits: 200 songs per list (each album, and the loose songs), 100 albums; enforced when
  adding (done in `07e4a74`).
- Merging a backup (choosing what to bring in) is a separate feature, not part of this work.

## One version for everything

- A single `SCHEMA` integer and one chain of pure migrate functions (`src/storage/migrations.ts`).
  localStorage, backup files and share links all decode to the same JSON, then migrate, then go
  through the existing validators (`validateSong`, `validateAlbum`, `validateLibrary`, ...).
- Every stored document carries two numbers: `v` (the schema version that wrote it) and `r` (the
  oldest version that can read it). Optional new fields don't raise `r`; a breaking change does,
  and only for documents that use it.
- An older build refuses anything it can't read with a clear "made with a newer version" message,
  and never writes over a newer document.

## localStorage

- Four keys: `mtr.settings`, `mtr.library`, `mtr.device`, `mtr.rescue`.
- Each is wrapped as `{ v, r, app, at, data }` (`app` = app version, `at` = save time).
- `mtr.device` replaces the small per-device keys (`cliknoet_practice_closed`,
  `cliknoet_settings_open`, ...) and the last library search.
- Settings are grouped into deck, practice, presets, prefs and cue.
- Data that is unreadable, too new, or would lose content when rewritten is copied to
  `mtr.rescue` before anything overwrites it. The demo library never replaces a broken one.

## Live-deck URL (`?b=&g=&c=&k=`)

- Keep it as is, without a version param. Param names are frozen once released, unknown params
  are ignored, and a new meaning gets a new letter.
- Fix: `?b=` with no value is currently read as the minimum BPM; it should be ignored.

## Share links

- Move to the fragment: `#s=<payload>`. The server never sees it and long albums can't hit
  host URL length limits.
- Keep the compact tuples, plus a named extension for practice and future fields that only
  writes values differing from frozen defaults. Tuples are 1.5-2.5x shorter than backup-style
  JSON (68 vs 170 characters for one song).
- Decoding returns a reason on failure (corrupt, too large, newer version) instead of `null`.

## Backup and export files

- Self-describing envelope: `{ format, v, r, kind: 'backup' | 'song' | 'album', app, createdAt, data }`.
- One import function accepts a file, pasted text or a share link.
- A full import asks first, keeps a rescue copy, and restores everything it exported (today it
  restores only part of the settings, and any JSON, even `{}`, reports success).
- Song and album files go through the existing `SharedInbox` flow.

## Renaming / moving domain

- Set `"id": "/"` in `public/manifest.webmanifest` now, so the installed app keeps its identity.
- localStorage is per origin: a domain change needs a page on the old origin that packs its
  storage into an `#s=` transfer link to the new one; the backup file is the fallback.

## Room to grow

Everything in `TODO.md` (swing, per-click volume, ramp that comes back down, speed trainer, song
reorder, themes, languages) fits as optional fields with defaults. Per-click volume should be a
separate optional array next to `clicks`, not turn `clicks` into numbers.

## Other weak spots found (not yet fixed)

- A broken library is replaced by the demo library, which is saved over it on the next edit.
- An older build strips unknown fields and saves within 150 ms.
- Two open tabs overwrite each other's library edits.
- Full or blocked storage fails silently; closing the tab right after an edit can lose it.

## Decided (2026-11-19)

- Only one version number `v` per document; no `r`. The service worker updates old copies
  quickly, so newer data is loaded but never saved over.
- Settings keep their current flat shape in schema 1; regroup later through a migration if wanted.
- A "Copy rescued data" button in Settings → Backup, shown only when something was rescued.
- A full backup restores everything it exported, preferences included.
- Backup files use `format: 'mtr'`.
- Share links use the fragment (`#s=`).

## Implementation plan

One commit per step; each ends with `npm run check`, a script that runs the new code on good and
broken data, and an `AGENTS.md` update.

1. **Storage keys, versions, migrations.** `src/storage/format.ts` (pure): `SCHEMA`, the
   `{ v, app, at, data }` wrapper, `migrate()` chain (v0 = the old `version: 3` backup), `unwrap()`
   returning the data or why it can't be read. `persistence.ts` moves to `mtr.settings`,
   `mtr.library`, `mtr.device` (folded sections, hold learned, last query). Old `cliknoet_*` keys are
   ignored. Vite injects the `package.json` version as `__APP_VERSION__`.
2. **Never lose data on load.** Broken data → raw text to `mtr.rescue`, empty library (not the demo),
   banner. Newer data → loaded, never saved over, banner. Validation that would drop songs or albums →
   copy to `mtr.rescue` first. "Copy rescued data" button in Settings → Backup.
3. **Share links and backups.** `#s=` links with a named practice block (only non-default values) and
   a failure reason. Backup file `{ format: 'mtr', v, kind, app, createdAt, data }`. One
   `importText()` for backups, song/album files, share links and old v3 backups. A full import asks
   first, rescues the current data, and restores everything. Not-a-backup text says so. `?b=` with no
   value is ignored.
4. **Manifest `"id": "/"`.**

## Open questions

- Whether a song without practice settings keeps meaning "don't touch practice".
- Whether to write the final format as a spec (`FORMATS.md`).
