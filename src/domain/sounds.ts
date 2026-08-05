export type SoundName = 'woodblock' | 'rimshot' | 'cowbell' | 'beep'

export interface SoundConfig {
  name: SoundName
  /** Frequency for oscillator (null = noise only) */
  freq: number | null
  /** Filter frequency for noise burst */
  noiseFreq: number
  decay: number
}

export const SOUNDS: SoundConfig[] = [
  { name: 'woodblock', freq: 800, noiseFreq: 2000, decay: 0.06 },
  { name: 'rimshot', freq: null, noiseFreq: 4000, decay: 0.04 },
  { name: 'cowbell', freq: 600, noiseFreq: 1500, decay: 0.08 },
  { name: 'beep', freq: 1000, noiseFreq: 0, decay: 0.1 },
]
