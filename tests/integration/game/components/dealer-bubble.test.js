import { describe, test, expect } from 'vite-plus/test'
import { DealerBubble } from '@tests/support/game/components/dealer-bubble/dealer-bubble'

const TARGET_COLOUR = 'text-dealer-target'

const thoughts = [
  [{ text: 'The Toad asked ' }, { text: '300', tone: 'target' }, { text: '.' }],
  [{ text: 'It got 120.' }]
]

describe('dealer bubble', () => {
  test('gives each thought its own paragraph, spaced exactly as written', () => {
    const bubble = DealerBubble.mount({ props: { thoughts, max_width: 262 } })
    const paragraphs = bubble.thoughts.map(({ element }) => [element.tagName, element.textContent])

    expect(paragraphs).toEqual([
      ['P', 'The Toad asked 300.'],
      ['P', 'It got 120.']
    ])
  })

  test('colours only the target phrase', () => {
    const bubble = DealerBubble.mount({ props: { thoughts, max_width: 262 } })
    const coloured = bubble.phrases.filter((phrase) => phrase.classes(TARGET_COLOUR))

    expect(coloured.map((phrase) => phrase.text())).toEqual(['300'])
  })
})
