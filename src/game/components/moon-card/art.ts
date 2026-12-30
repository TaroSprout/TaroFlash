import type { MoonKey } from '@shared/moons'
import blueMoonBack from './blue-moon-back.svg?url'
import blueMoonFront from './blue-moon-front.svg?url'
import crescentBack from './crescent-back.svg?url'
import crescentFront from './crescent-front.svg?url'
import eclipseBack from './eclipse-back.svg?url'
import eclipseFront from './eclipse-front.svg?url'
import fullMoonBack from './full-moon-back.svg?url'
import fullMoonFront from './full-moon-front.svg?url'
import newMoonBack from './new-moon-back.svg?url'
import newMoonFront from './new-moon-front.svg?url'
import waningMoonBack from './waning-moon-back.svg?url'
import waningMoonFront from './waning-moon-front.svg?url'

export type MoonArt = Readonly<{ back: string; front: string }>

export const MOON_ART: Readonly<Record<MoonKey, MoonArt>> = {
  new_moon: { back: newMoonBack, front: newMoonFront },
  crescent: { back: crescentBack, front: crescentFront },
  full_moon: { back: fullMoonBack, front: fullMoonFront },
  waning_moon: { back: waningMoonBack, front: waningMoonFront },
  eclipse: { back: eclipseBack, front: eclipseFront },
  blue_moon: { back: blueMoonBack, front: blueMoonFront }
}
