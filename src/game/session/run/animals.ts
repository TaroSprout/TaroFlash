export const ANIMALS = [
  'the_hare',
  'the_toad',
  'the_crow',
  'the_beetle',
  'the_heron',
  'the_snake',
  'the_fox',
  'the_bat',
  'the_moth',
  'the_stag',
  'the_owl',
  'the_pike'
] as const

export type AnimalKey = (typeof ANIMALS)[number]
