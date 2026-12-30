import { describe, test, expect } from 'vite-plus/test'
import frame from '@/game/components/animal-card/frame.svg?url'
import theBat from '@/game/components/animal-card/the-bat.svg?url'
import theBeetle from '@/game/components/animal-card/the-beetle.svg?url'
import theCrow from '@/game/components/animal-card/the-crow.svg?url'
import theFox from '@/game/components/animal-card/the-fox.svg?url'
import theHare from '@/game/components/animal-card/the-hare.svg?url'
import theHeron from '@/game/components/animal-card/the-heron.svg?url'
import theMoth from '@/game/components/animal-card/the-moth.svg?url'
import theOwl from '@/game/components/animal-card/the-owl.svg?url'
import thePike from '@/game/components/animal-card/the-pike.svg?url'
import theSnake from '@/game/components/animal-card/the-snake.svg?url'
import theStag from '@/game/components/animal-card/the-stag.svg?url'
import theToad from '@/game/components/animal-card/the-toad.svg?url'
import { AnimalCard } from '@tests/support/game/components/animal-card/animal-card'

describe('animal card', () => {
  test.each([
    ['the_hare', 'The Hare', theHare],
    ['the_toad', 'The Toad', theToad],
    ['the_crow', 'The Crow', theCrow],
    ['the_beetle', 'The Beetle', theBeetle],
    ['the_heron', 'The Heron', theHeron],
    ['the_snake', 'The Snake', theSnake],
    ['the_fox', 'The Fox', theFox],
    ['the_bat', 'The Bat', theBat],
    ['the_moth', 'The Moth', theMoth],
    ['the_stag', 'The Stag', theStag],
    ['the_owl', 'The Owl', theOwl],
    ['the_pike', 'The Pike', thePike]
  ])('draws %s with its name, the shared frame and its own drawing twice', (animal, name, art) => {
    const card = AnimalCard.mount({ props: { animal } })

    expect(card.name.text()).toBe(name)
    expect(card.frame.attributes('src')).toBe(frame)
    expect(card.drawing.attributes('src')).toBe(art)
    expect(card.drawing_inverted.attributes('src')).toBe(art)
  })

  test('turns only the second drawing upside down', () => {
    const card = AnimalCard.mount({ props: { animal: 'the_hare' } })

    expect(card.drawing.classes()).not.toContain('rotate-180')
    expect(card.drawing_inverted.classes()).toContain('rotate-180')
  })

  test('is as wide as a large card', () => {
    const card = AnimalCard.mount({ props: { animal: 'the_hare' } })

    expect(card.attr('style')).toContain('width: 314px')
  })

  test.each([
    ['resting', false, 'shadow-dealt'],
    ['raised', true, 'shadow-raised']
  ])('casts only its %s shadow', (_, is_raised, shadow) => {
    const { root } = AnimalCard.mount({ props: { animal: 'the_hare', is_raised } })

    expect(root.classes().filter((name) => name.startsWith('shadow-'))).toEqual([shadow])
  })
})
