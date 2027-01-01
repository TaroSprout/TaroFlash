export type Layer = 'strings' | 'piano' | 'tune'

type Sounding = { layer: Layer; key: number; at: number; loudness: number }

export type PianoNote = Sounding & { instrument: 'piano'; pan: number }

export type StringSwell = Sounding & { instrument: 'low-strings'; lasts: number }

export type Note = PianoNote | StringSwell

export type Step = { notes: readonly Note[]; lasts: number }
