import { describe, test, expect } from 'vite-plus/test'
import { FlashcardCover } from '@tests/support/game/components/flashcard-cover/flashcard-cover'

describe('flashcard cover', () => {
  test.each(['teal', 'rust', 'plum'])('is medium, upside down and %s all over', (color) => {
    const cover = FlashcardCover.mount({ props: { color } })
    const colors = cover.face.classes().filter((name) => name.includes('cover-'))

    expect(cover.attr('style')).toContain('width: 134px')
    expect(colors).toEqual([`bg-cover-${color}`, `text-cover-${color}-blob`])
    expect(cover.face.classes()).toContain('rotate-180')
  })
})
