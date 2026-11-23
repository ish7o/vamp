import { MAX_CLICKS } from '../domain/constants.ts'
import type { BeatGrid } from '../domain/beatGrid.ts'

/** What the Deck looks like now; each step compares it with the snapshot taken when the step started. */
export interface TourSnap {
  bpm: number
  grid: BeatGrid
  selection: number[]
  /** The beat whose clicks the editor shows. */
  focus: number
  label: string
  presetNames: string[]
  running: boolean
}

export interface TourStep {
  /** The `data-tour` name of the one control left touchable; null shows the card alone. */
  target: string | null
  text: string
  /** In selection mode a tap toggles the selection, so steps about the sound start without one. */
  clearSelection?: boolean
  needsPresets?: boolean
  done: (now: TourSnap, start: TourSnap) => boolean
}

const clicksOf = (s: TourSnap, beat: number): boolean[] => s.grid[beat]?.clicks ?? []

export const TOUR_STEPS: TourStep[] = [
  {
    target: 'bpm',
    text: 'Drag the number up or down to set the tempo. Tap it to type one.',
    done: (now, start) => now.bpm !== start.bpm,
  },
  {
    target: 'beats',
    text: 'Tap a beat to change its sound: accent, normal, quiet, off.',
    clearSelection: true,
    done: (now, start) => now.grid.some((b, i) => start.grid[i] !== undefined && b.state !== start.grid[i].state),
  },
  {
    target: 'beats',
    text: 'Hold a beat to select it.',
    done: (now) => now.selection.length > 0,
  },
  {
    target: 'click-count',
    text: 'Add clicks to the selected beat with +.',
    // A beat already at the most clicks has nothing to add.
    done: (now, start) =>
      clicksOf(start, start.focus).length >= MAX_CLICKS || clicksOf(now, start.focus).length > clicksOf(start, start.focus).length,
  },
  {
    target: 'clicks',
    text: 'Tap a click to mute it.',
    done: (now, start) => clicksOf(now, start.focus).some((on, j) => on !== clicksOf(start, start.focus)[j]),
  },
  {
    target: 'beats',
    text: 'Tap the selected beat to unselect it. With nothing selected, click edits change every beat.',
    done: (now) => now.selection.length === 0,
  },
  {
    target: 'presets',
    text: 'Presets set a whole bar in one tap.',
    needsPresets: true,
    done: (now, start) => now.grid !== start.grid && now.presetNames.includes(now.label),
  },
  {
    target: 'play',
    text: 'Press Play.',
    done: (now) => now.running,
  },
  {
    target: 'play',
    text: 'Press Stop.',
    done: (now) => !now.running,
  },
  {
    target: null,
    text: 'Practice: ramps, gap click, auto stop. Library: your songs and albums. Settings: presets, sound, backup.',
    done: () => false,
  },
]

/** The steps this tour shows, in order (the presets step needs presets). */
export function tourSteps(presetCount: number): TourStep[] {
  return TOUR_STEPS.filter((s) => !s.needsPresets || presetCount > 0)
}
