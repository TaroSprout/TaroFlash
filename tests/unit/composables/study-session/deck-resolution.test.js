import { describe, test, expect } from 'vite-plus/test'
import { createApp, defineComponent, h, nextTick, ref } from 'vue'
import {
  buildDeckResolution,
  provideDeckResolution,
  useDeckResolution
} from '@/views/study-session/deck-resolution'
import { indexDecks } from '@/views/study-session/deck-index'

function makeDeck(overrides = {}) {
  return {
    id: 1,
    title: 'Deck',
    starting_side: 'front',
    shuffle: false,
    cover_config: null,
    card_attributes: null,
    desired_retention: 90,
    learning_steps: ['1m', '10m'],
    relearning_steps: ['10m'],
    leech_threshold: 8,
    max_interval: null,
    ...overrides
  }
}

function withDecks(decks) {
  let result
  const decks_ref = ref(decks)

  const Child = defineComponent({
    setup() {
      result = useDeckResolution()
      return () => null
    }
  })

  const Parent = defineComponent({
    setup() {
      provideDeckResolution(buildDeckResolution(decks_ref))
    },
    render() {
      return h(Child)
    }
  })

  const app = createApp(Parent)
  app.mount(document.createElement('div'))

  return { resolution: result, decks_ref }
}

describe('buildDeckResolution', () => {
  test('reads every accessor from the deck index', () => {
    const cover = { bg_color: 'blue-500' }
    const { resolution, decks_ref } = withDecks([
      makeDeck({ id: 1, cover_config: cover, starting_side: 'back', leech_threshold: 4 })
    ])
    const index = indexDecks(decks_ref.value)

    expect(resolution.appearanceFor(1)).toEqual(index.appearanceFor(1))
    expect(resolution.schedulerFor(1)).toBe(index.schedulerFor(1))
    expect(resolution.startingSideFor(1)).toBe('back')
    expect(resolution.thresholdFor(1)).toBe(4)
    expect(resolution.covers.value).toEqual([cover])
  })

  test('follows the decks when they arrive after mount', async () => {
    const cover = { bg_color: 'red-500' }
    const { resolution, decks_ref } = withDecks([])

    expect(resolution.startingSideFor(1)).toBe('front')

    decks_ref.value = [makeDeck({ id: 1, cover_config: cover, starting_side: 'back' })]
    await nextTick()

    expect(resolution.startingSideFor(1)).toBe('back')
    expect(resolution.covers.value).toEqual([cover])
  })
})

describe('useDeckResolution without a provider', () => {
  test('throws a descriptive error', () => {
    const Orphan = defineComponent({
      setup() {
        useDeckResolution()
        return () => null
      }
    })
    const app = createApp(Orphan)

    expect(() => app.mount(document.createElement('div'))).toThrow(
      'No DeckResolution provided above this component'
    )
  })
})
