import type { AnimalKey } from '@/game/session/run'
import frame from './frame.svg?url'
import theBat from './the-bat.svg?url'
import theBeetle from './the-beetle.svg?url'
import theCrow from './the-crow.svg?url'
import theFox from './the-fox.svg?url'
import theHare from './the-hare.svg?url'
import theHeron from './the-heron.svg?url'
import theMoth from './the-moth.svg?url'
import theOwl from './the-owl.svg?url'
import thePike from './the-pike.svg?url'
import theSnake from './the-snake.svg?url'
import theStag from './the-stag.svg?url'
import theToad from './the-toad.svg?url'

export const ANIMAL_FRAME = frame

export const ANIMAL_ART: Readonly<Record<AnimalKey, string>> = {
  the_hare: theHare,
  the_toad: theToad,
  the_crow: theCrow,
  the_beetle: theBeetle,
  the_heron: theHeron,
  the_snake: theSnake,
  the_fox: theFox,
  the_bat: theBat,
  the_moth: theMoth,
  the_stag: theStag,
  the_owl: theOwl,
  the_pike: thePike
}
