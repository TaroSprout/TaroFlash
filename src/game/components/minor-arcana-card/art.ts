import type { PowerUpKey } from '@/game/session/round'
import eyeOpen from './eye-open.svg?url'
import frameLine from './frame-line.svg?url'
import lotusBlobs from './lotus-blobs.svg?url'
import lotusHero from './lotus-hero.svg?url'
import oldWillowBlobs from './old-willow-blobs.svg?url'
import oldWillowHero from './old-willow-hero.svg?url'
import theFoolBlobs from './the-fool-blobs.svg?url'
import theFoolHero from './the-fool-hero.svg?url'
import theRamBlobs from './the-ram-blobs.svg?url'
import theRamHero from './the-ram-hero.svg?url'

export type MinorArcanaArt = Readonly<{ blobs: string; hero: string; eye: string }>

export const FRAME_LINE = frameLine

export const MINOR_ARCANA_ART: Readonly<Record<PowerUpKey, MinorArcanaArt>> = {
  the_fool: { blobs: theFoolBlobs, hero: theFoolHero, eye: eyeOpen },
  old_willow: { blobs: oldWillowBlobs, hero: oldWillowHero, eye: eyeOpen },
  lotus: { blobs: lotusBlobs, hero: lotusHero, eye: eyeOpen },
  the_ram: { blobs: theRamBlobs, hero: theRamHero, eye: eyeOpen }
}
