export type Layer = 'strings' | 'piano' | 'tune'

type Sounding = { layer: Layer; key: number; at: number; loudness: number }

export type PianoTone = { key: number; ring: number }

export type PianoNote = Sounding & PianoTone & { instrument: 'piano'; pan: number }

export type StringSwell = Sounding & { instrument: 'low-strings'; lasts: number }

export type Note = PianoNote | StringSwell

export type Step<Sound extends { at: number } = Note> = {
  notes: readonly Sound[]
  lasts: number
}
