import { describe, test, expect } from 'vite-plus/test'
import eyeOpen from '@/game/components/minor-arcana-card/eye-open.svg?url'
import frameLine from '@/game/components/minor-arcana-card/frame-line.svg?url'
import lotusBlobs from '@/game/components/minor-arcana-card/lotus-blobs.svg?url'
import lotusHero from '@/game/components/minor-arcana-card/lotus-hero.svg?url'
import oldWillowBlobs from '@/game/components/minor-arcana-card/old-willow-blobs.svg?url'
import oldWillowHero from '@/game/components/minor-arcana-card/old-willow-hero.svg?url'
import theFoolBlobs from '@/game/components/minor-arcana-card/the-fool-blobs.svg?url'
import theFoolHero from '@/game/components/minor-arcana-card/the-fool-hero.svg?url'
import theRamBlobs from '@/game/components/minor-arcana-card/the-ram-blobs.svg?url'
import theRamHero from '@/game/components/minor-arcana-card/the-ram-hero.svg?url'
import { MinorArcanaCard } from '@tests/support/game/components/minor-arcana-card/minor-arcana-card'

describe('minor arcana card', () => {
  test.each([
    ['the_fool', 'The Fool', theFoolBlobs, theFoolHero],
    ['old_willow', 'Old Willow', oldWillowBlobs, oldWillowHero],
    ['lotus', 'Lotus', lotusBlobs, lotusHero],
    ['the_ram', 'The Ram', theRamBlobs, theRamHero]
  ])('draws %s with its name and its own art, back to front', (power_up, name, blobs, hero) => {
    const card = MinorArcanaCard.mount({ props: { power_up } })
    const layers = card.art.map((layer) => layer.attributes('src'))

    expect(card.name.text()).toBe(name)
    expect(layers).toEqual([blobs, frameLine, hero, eyeOpen])
  })

  test('is as wide as a medium card', () => {
    const card = MinorArcanaCard.mount({ props: { power_up: 'lotus' } })

    expect(card.attr('style')).toContain('width: 134px')
  })
})
