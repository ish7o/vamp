---
name: vamp
description: A flat, square-edged, monospace metronome console: amber signal on near-black, sized for a drummer's thumb.
colors:
  stage-black: "#09090b"
  panel: "#121216"
  panel-raised: "#1a1a20"
  hairline: "#2e2e34"
  hairline-strong: "#52525b"
  paper-white: "#ffffff"
  text-secondary: "#d4d4d8"
  text-dim: "#a1a1aa"
  text-muted: "#71717a"
  signal-amber: "#f59e0b"
  signal-amber-hi: "#fbbf24"
  signal-ink: "#000000"
  ok-green: "#4ade80"
  warn-red: "#ef4444"
  select-lilac: "#c4b5fd"
  day-select-lilac: "#8b5cf6"
  day-bg: "#f4f4f5"
  day-panel: "#ffffff"
  day-text: "#111113"
  day-signal: "#b45309"
typography:
  readout:
    fontFamily: "ui-monospace, 'SF Mono', 'Roboto Mono', 'Cascadia Mono', 'Liberation Mono', Menlo, Consolas, monospace"
    fontSize: "clamp(2.2rem, min(8vh, 15vw), 4.2rem)"
    fontWeight: 900
    lineHeight: 0.95
  title:
    fontFamily: "ui-monospace, 'SF Mono', 'Roboto Mono', 'Cascadia Mono', 'Liberation Mono', Menlo, Consolas, monospace"
    fontSize: "1.4rem"
    fontWeight: 900
    letterSpacing: "0.12em"
  body:
    fontFamily: "ui-monospace, 'SF Mono', 'Roboto Mono', 'Cascadia Mono', 'Liberation Mono', Menlo, Consolas, monospace"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.3
  label:
    fontFamily: "ui-monospace, 'SF Mono', 'Roboto Mono', 'Cascadia Mono', 'Liberation Mono', Menlo, Consolas, monospace"
    fontSize: "0.8rem"
    fontWeight: 800
    letterSpacing: "0.04em"
  tag:
    fontFamily: "ui-monospace, 'SF Mono', 'Roboto Mono', 'Cascadia Mono', 'Liberation Mono', Menlo, Consolas, monospace"
    fontSize: "0.7rem"
    fontWeight: 800
    letterSpacing: "0.12em"
rounded:
  none: "0px"
spacing:
  xs: "4px"
  sm: "6px"
  md: "10px"
  lg: "14px"
components:
  button:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.paper-white}"
    rounded: "{rounded.none}"
    padding: "0 14px"
    height: "44px"
  button-primary:
    backgroundColor: "{colors.signal-amber}"
    textColor: "{colors.signal-ink}"
    rounded: "{rounded.none}"
    padding: "0 14px"
    height: "44px"
  button-on:
    backgroundColor: "{colors.paper-white}"
    textColor: "{colors.stage-black}"
    rounded: "{rounded.none}"
  panel:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.paper-white}"
    rounded: "{rounded.none}"
    padding: "12px"
  text-input:
    backgroundColor: "{colors.stage-black}"
    textColor: "{colors.paper-white}"
    rounded: "{rounded.none}"
    padding: "0 12px"
    height: "44px"
---

# Design System: vamp

## Overview

**Creative North Star: "The Stage Console"**

A flat mixing-desk panel read at a glance in a dim practice room, with one hand free and the other on a stick. Everything is a labelled rectangle on a near-black ground: square corners, 1px hairlines, uppercase monospace labels, and colour that says what a control changes (one amber for everything in the original palette). Nothing is decorative; colour and shape carry state only.

Density is moderate and size is generous. Touch targets scale from one knob (`--u`, `--hit` = 44px at default, scaled by screen size on the Deck), so the system stays usable one-handed on a phone and holds up with large-type mode. The Deck never scrolls; other screens may.

The system is theme-capable: tokens live as CSS variables, with a day (light) set for the original colours and four dark Wada palettes (see Colors). Themes may change colour, never the structure. The brutalist, square-edged identity carries across all of them.

**Key Characteristics:**
- Flat: depth comes from tonal surfaces and 1px lines, never shadows.
- Zero radius everywhere.
- Monospace only, heavy weights, uppercase labels with tracking.
- One colour per job: tempo, bar and run (all amber in the original palette).
- Hit size is a token, not a per-component decision.

## Colors

The original palette: near-black stage with cool grey text steps and one hot amber signal; green and red appear only for status. The Wada palettes follow below.

### Primary
- **Signal Amber** (#f59e0b): primary buttons, selected segments, accented beats, scrub state, the tempo status line. **Signal Amber Hi** (#fbbf24) is its border/focus partner (3px focus outline).

### Neutral
- **Stage Black** (#09090b): app background and input wells.
- **Panel** (#121216) and **Panel Raised** (#1a1a20): button, segment and panel fills.
- **Hairline** (#2e2e34) and **Hairline Strong** (#52525b): dividers and control borders; strong is the default control border.
- **Paper White** (#ffffff): primary text and the inverted "on" fill.
- **Text Secondary / Dim / Muted** (#d4d4d8 / #a1a1aa / #71717a): label, hint, and disabled-ish text steps.
- **Status:** OK Green (#4ade80), Warn Red (#ef4444) for danger/blocked states only.
- **Select Lilac** (#c4b5fd; day #8b5cf6, `--select`): the outline of selected beats, and nothing else.
- **Day set:** Day Bg (#f4f4f5), Day Panel (#ffffff), Day Text (#111113), Day Signal (#b45309); applied by `data-theme="light"` or auto.

### The colour language: one colour per job
Every control takes the colour of what it changes, so a new control explains itself by its colour:
- **Tempo** (`--time`): the readout's arrows and tempo word, −5 −1 +1 +5, half, double, Tap, the Tempo ramp, the BPM in the pinned bar.
- **Bar** (`--pattern`): the beats, adding and removing beats, the clicks and their count, the presets, Subdivision ladder, Gap click, and in Settings the click sound and the presets section.
- **Run** (`--run`): Play and Stop, Count-in, Auto stop, the sounding click, the playing beat's marker, the beat flash, the song (and album) that is on the Deck.
- **Neutral** (the text colour): everything about keeping and arranging (Library, Settings switches, tabs, the Changed bar) and all text.

A region that changes one thing carries a tone class (`tone-time`, `tone-pattern`, `tone-run`, or `tone` on `PracticeSection`): inside it the shared primitives (switch, segments, primary button, slider, focus ring) use that colour. Resting controls show their colour in the label only; solid colour is for what is on: a loud beat, a lit switch, the selected segment, Play. Beat loudness is colour strength: accent is the full colour, normal a faint wash, quiet a dashed outline, off a hatch.

In the original palette all three jobs are the one amber, labels stay white and Stop stays red, so it looks as it always has.

### Palettes
Chosen in Settings → Appearance (`palette`, saved with the settings, `data-palette` on `<html>`). The four Wada palettes are dark only; choosing one sets the dark theme. Every colour is a Wada Sanzo pigment (*A Dictionary of Color Combinations*) paired with its ground in the book, pushed for contrast: ground and text 70% of the way to black and white, the three job colours 15% toward white. Surfaces, lines and secondary text are the ground mixed with the text; normal beats are the bar colour at 14% over a raised surface.

| Palette | Ground | Text | Tempo | Bar | Run | From combinations |
|---|---|---|---|---|---|---|
| Original | Stage Black | Paper White | Signal Amber | Signal Amber | Signal Amber | (not Wada) |
| Stage | Black #050606 | Sulpher Yellow #fcf9ed | Yellow Orange #faac3d | Sea Green #26bfaa | Peach Red #f3734f | #288, #340, #52 |
| Pop | Black #050606 | Seashell Pink #fef2eb | Orange #f58941 | Eosine Pink #f592a4 | Yellow Green #bbda87 | #276, #256 |
| Velvet | Dull Violet Black #090413 | Grayish Lavender A #e9e8f3 | Cream Yellow #fdc97f | Old Rose #da838e | Light Green Yellow #cfd869 | #295, #265, #289, #307 |
| Slate | Deep Slate Green #050e0d | Naples Yellow #fef8e3 | Orange #f58941 | Green Blue #2ea2a7 | Eugenia Red #e06c75 | #149, #271, #325 |

In the Wada palettes the old amber (`--signal`) is the text colour, Stop is the run colour, the selection outline is the text colour, and each has its own delete red (`--warn`).

### Named Rules
**The One Colour Per Job Rule.** A colour says what a control changes: tempo, bar or run. Never use a job colour to decorate or to mean "active" in general; if a control changes nothing of the three, it is neutral.

**The Status-Only Colour Rule.** Green and red never decorate; they report ok, danger, or blocked.

**The Selection Colour Rule.** The selection outline (Select Lilac in the original, the text colour in the Wada palettes) means "this beat is selected for click editing" and is used for nothing else. Selection is always an outline, never a fill, because a beat's fill already shows its sound.

## Typography

**Font:** system monospace stack (`ui-monospace`, SF Mono, Roboto Mono, Cascadia Mono, Menlo, Consolas). No webfonts: nothing to load, works offline.

**Character:** A hardware-label voice. Weight 800-900 for everything interactive; regular weight only for body hints.

### Hierarchy
- **Readout** (900, clamp(2.2rem, min(8vh, 15vw), 4.2rem), 0.95): the BPM number; tabular, centred, the largest thing on screen.
- **Title** (900, 1.4rem, tracking 0.12em, uppercase): transport/primary words.
- **Label** (800, 0.8rem, tracking 0.04em, uppercase): buttons, switches.
- **Tag** (800, 0.7rem, tracking 0.12em, uppercase): section tags with a trailing hairline.
- **Body/Hint** (400, 14px / 0.75rem, 1.3-1.4): helper copy; numbers use tabular figures.

### Named Rules
**The Tabular Rule.** Any number that changes while playing uses tabular figures so it never jitters.

## Layout

Single column, max 480px, centred, with 1px side borders on wider screens; bottom tab bar only (no swipe navigation, because swipes drive BPM). Screens pad 10px 12px, 14px vertical gap. Grids are used for beats (up to two rows of eight, 4px gaps) and tempo buttons (a column on each side of the readout, readout exactly centred). `DeckScreen` measures content and steps `--hit` down, then shrinks the presets to thin rows, then tightens touch targets, so nothing scrolls; presets are never removed. Spacing rhythm: 4 / 6 / 10 / 14px.

## Elevation & Depth

Flat by default. There are no drop shadows. Depth is tonal (bg, panel, panel-raised) plus 1px borders. The only "ring" is beat selection: a 2px Select Lilac outline, 1px off the cell.

### Named Rules
**The Flat Rule.** No shadows for elevation; if something must lift, invert it or border it.

## Shapes

Radius is 0 everywhere. Borders are 1px hairlines; dashed borders mean "ghost/quiet", a diagonal hatch means "silent". The playing beat is emphasised by a 1.04 scale and a brightness lift, with no outline, so it never hides the selection outline. Anything round would break the identity.

## Components

Colours below are the original palette's. In a Wada palette, "amber" is the job colour of the control (tempo, bar or run) or, outside the three jobs, the text colour.

### Buttons
- **Shape:** rectangle, 0 radius, min-height `--hit` (44px), 1px Hairline Strong border.
- **Default:** Panel fill, white uppercase label (800, 0.8rem); hover brightens the border to white.
- **Primary:** Signal Amber fill, black text, Amber Hi border.
- **On:** inverted: white fill, black text. **Danger:** red border and text. Disabled: 35% opacity.

### Segmented control / Switch / Stepper
- Segments share one border with 1px dividers; selected segment is amber. A switch shows one mark everywhere (`.mark`): a square track with a square knob that moves right and fills amber when on. In a switch row (full-width bar, label on the left) it sits at the right; a Practice section header carries the same mark. Stepper is a -/value/+ row, buttons separated by hairlines.

### Beat cell (signature)
- A square-edged cell per beat in the bar row. Accent = amber fill; normal = panel; ghost = dashed on bg; silent = diagonal hatch. Selected adds the Select Lilac outline; the current beat scales to 1.04 and brightens (both show when they land on one cell). Click dots sit inside, grouped into balanced rows.
- **Hold** (350 ms) toggles the beat's selection the moment the hold completes; lifting afterwards does nothing. Holding the first beat enters **selection mode**. A thin bar fills along the cell's bottom edge while holding.
- **Tap** outside selection mode cycles that one beat's sound: accent → normal → quiet → off → accent. In selection mode a tap toggles the beat's selection instead.
- Selection mode lasts while any beat is selected; deselecting the last one leaves it. Moving more than ~10px, or a cancelled press, does nothing. Keyboard: Enter/Space is a tap, Shift+Enter/Space is a hold.
- Nothing is selected by default or after a song or preset loads; removing the last beat also drops it from the selection.
- Cells block text selection, long-press callouts and the context menu.

### Click editor
- Shows the clicks of the earliest selected beat. Changing the count or muting/unmuting a click copies that beat's whole click pattern to every selected beat; selecting alone never changes a beat. There is no sound/scope row: sound is set by tapping beats.
- With no beat selected it shows beat 1 and edits every beat: - / + change every beat's click count (each keeps its own muted clicks), and a click tile sets that click in every beat.
- Until the user has held a beat once (remembered across sessions), "Hold a beat to edit its clicks" sits above the tiles. Its line keeps its space while it can still appear, so it hides without shifting anything.

### Preset chips and the preset editor
- The Deck's preset chips are the user's own presets (0 to 8), always four to a row; with none there is no preset row. On short screens the rows thin to 0.62 × `--hit`.
- A preset name is up to 8 characters and shrinks to fit its chip (never clipped): monospace, so the font size follows the name's length and the chip's width.
- Settings lists the presets (name over a dim summary such as "7 beats · 2+2+3 · 1 click", Edit, and a drag handle). Edit or New opens the editor inline under the row, never as a sheet: name field with a chip preview, the same bar row and click editor as the Deck, Copy the Deck's bar, Delete, then Accept (amber) or Cancel. Nothing is saved before Accept; a duplicate or empty name disables Accept and says why.

### Drag handle
- Songs in an album, albums (not Loose songs) and presets are reordered by a handle at the right end of the row: three short grey lines in a `--hit` square. Only the handle drags, so the rest of the row still scrolls the list.
- Pressing it lifts the row (a 2px outline in the text colour, no shadow), which follows the finger while the others slide aside (160 ms); near the screen's top or bottom edge the list scrolls. Letting go settles the row into the gap. ↑/↓ on a focused handle moves the row one place. No handles while the album search is in use, or while a preset is open in the editor.

### Song row
- ◀ / album and title / ▶ under the presets. While a song is loaded a ✕ sits beside ▶ (inside the row, no extra height; dim, red only while pressed): it unloads the song and leaves a plain metronome at the same tempo and bar. The Changed bar goes with the song.

### Tempo readout (signature)
- Bordered well with a huge tabular BPM number, small up/down arrow glyphs, scrub state turning the border amber. Dragging scrubs; tap types.
- Under the tempo word, while playing, one short line per thing (0.7rem, 800): "Bar 4" (or "Count-in"), the ramp ("212 to 240 BPM", "At 240 BPM", "230 back to 212 BPM" on the way back, "230 BPM, no limit") in the tempo colour, the auto stop ("0:57 left") in the run colour. Nothing while stopped.
- Ramp progress: a 4px line along the bottom edge fills from the start tempo to the goal in the tempo colour (and empties again on the way back); with auto stop on, a 3px line under it in the run colour empties as the time or bars run out. Both sit on a Hairline track and only show while playing. The pinned transport on the other tabs carries the ramp line under its tempo.

### Panels, fields, inputs
- Panel: Panel fill, 1px hairline, 12px padding, 10px gap, small dim uppercase heading. Field rows are a 1 : 1.2 label/control grid.
- The click sound is the one dropdown: a native select in a field row, square, Panel fill, Hairline Strong border, uppercase label, and a ▾ in the region's tone at the right. Inputs sit on Stage Black with a strong border and 3px Amber Hi focus outline.

### Navigation
- Bottom tab bar with four text-labelled tabs (Deck, Practice, Library, Settings), the current tab filled in the text colour; no popovers, drawers or sheets. `<dialog>` is used only for naming, delete confirmation, import, and the What's new popup (a card with the title and ✕ on top and the notes scrolling below; the running version's heading in amber, the others dim; a tap outside closes it).

### Deck tour
- A black scrim (72%) over the whole app with a square hole over one real control, ringed by a 2px Signal Amber outline 3px outside it; only the control in the hole can be touched. The last step has no hole.
- A coach card in the half of the screen away from the hole: Panel fill, 1px Hairline Strong, 12px padding, no shadow. One instruction (800, 0.95rem, sentence case), then a dim tag-style counter ("3 of 10") and Skip, or Done (primary) on the last step.
- The card and ring fade in for each step (150 ms, none under reduced motion).

## Do's and Don'ts

### Do:
- **Do** size every touch target from `--hit`; scale type and targets together with `--u`.
- **Do** keep tokens as CSS variables so new themes only swap values.
- **Do** honour `prefers-reduced-motion`.
- **Do** pair every state colour with a shape or text change (dashed, hatch, label).

### Don't:
- **Don't** make it a skeuomorphic metronome: no pendulum, wood, or brass.
- **Don't** round corners or adopt a friendly-app look, in any theme.
- **Don't** use decorative gradients or shadows; colour and shape carry state only.
- **Don't** use dropdowns, popovers, drawers or sheets for editing, or swipe navigation.
