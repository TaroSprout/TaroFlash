import { describe, test, expect, vi } from 'vite-plus/test'
import { ref } from 'vue'
import { useSessionChrome } from '@/views/study-session/composables/session-page'
import { withSetup } from '@tests/helpers/mount-composable'

vi.mock('vue-i18n', async () => {
  const { echoT } = await import('@tests/helpers/echo-t')
  return { useI18n: () => ({ t: echoT }) }
})

const study = (stage, overlay = null) => ({ phase: 'study', stage, overlay })
const summary = (view) => ({ phase: 'summary', view })
const category = (mode, name = 'new') => summary({ kind: 'category', category: name, mode })

const STUDYING = study('studying')
const EDITING = study('studying', { kind: 'edit', card_id: 1 })
const HAND = study('hand')
const PAYOUT = summary({ kind: 'payout' })
const STATS = summary({ kind: 'stats' })

function chromeOf(start = STUDYING) {
  const position = ref(start)
  const { result, unmount } = withSetup(() => useSessionChrome(position))
  unmount()
  return { position, ...result }
}

describe('useSessionChrome / title', () => {
  test('is the round title on the round page', () => {
    expect(chromeOf(study('cover')).title.value).toBe('study-session.round.title')
  })

  test('is the hand title on the hand page', () => {
    expect(chromeOf(study('hand')).title.value).toBe('study-session.hand.title')
  })

  test('is the category title on a category page', () => {
    const chrome = chromeOf(category({ kind: 'browsing' }, 'stuck'))

    expect(chrome.title.value).toBe('session-summary.category.stuck-title')
  })

  test('is the round title while a session resumes', () => {
    expect(chromeOf(study('resuming')).title.value).toBe('study-session.round.title')
  })

  test('is the stats title on the stats page', () => {
    expect(chromeOf(STATS).title.value).toBe('session-summary.stats-title')
  })

  test('is empty while studying', () => {
    expect(chromeOf().title.value).toBe('')
  })

  test('keeps its pre-payout value while on the payout', () => {
    const chrome = chromeOf(HAND)
    expect(chrome.title.value).toBe('study-session.hand.title')

    chrome.position.value = PAYOUT

    expect(chrome.title.value).toBe('study-session.hand.title')
  })

  test('is empty when the payout is the first screen', () => {
    expect(chromeOf(PAYOUT).title.value).toBe('')
  })
})

describe('useSessionChrome / screen and move', () => {
  test.each([
    ['studying', STUDYING, 'studying'],
    ['editing', EDITING, 'studying-edit'],
    ['hand', HAND, 'hand'],
    ['payout', PAYOUT, 'payout'],
    ['stats', STATS, 'stats'],
    ['category', category({ kind: 'browsing' }), 'category']
  ])('%s → screen %s', (_name, position, name) => {
    expect(chromeOf(position).screen.value.name).toBe(name)
  })

  test('screen follows the live position', () => {
    const chrome = chromeOf(HAND)
    expect(chrome.screen.value.name).toBe('hand')

    chrome.position.value = PAYOUT

    expect(chrome.screen.value.name).toBe('payout')
  })

  test('the first move comes from nowhere', () => {
    const chrome = chromeOf(study('cover'))

    expect(chrome.move.value.from).toBeNull()
    expect(chrome.move.value.to.name).toBe('round')
  })

  test('the move pairs the previous screen with the current one', () => {
    const chrome = chromeOf(study('cover'))
    expect(chrome.move.value.to.name).toBe('round')

    chrome.position.value = HAND

    expect(chrome.move.value.from.name).toBe('round')
    expect(chrome.move.value.to.name).toBe('hand')
  })

  test('the first change pairs with the opening screen even when nothing read the move before it', () => {
    const chrome = chromeOf(study('cover'))

    chrome.position.value = HAND

    expect(chrome.move.value.from.name).toBe('round')
    expect(chrome.chrome_move.value.from.name).toBe('round')
    expect(chrome.chrome_move.value.to.name).toBe('hand')
  })

  test('the move does not advance on a same-screen position change', () => {
    const chrome = chromeOf(study('cover'))
    expect(chrome.move.value.to.name).toBe('round')
    chrome.position.value = HAND
    expect(chrome.move.value.to.name).toBe('hand')

    chrome.position.value = study('hand', { kind: 'pouch' })

    expect(chrome.move.value.from.name).toBe('round')
    expect(chrome.move.value.to.name).toBe('hand')
  })
})

describe('useSessionChrome / chrome_screen', () => {
  test('holds the last shown screen while on the payout', () => {
    const chrome = chromeOf(HAND)
    expect(chrome.chrome_screen.value.name).toBe('hand')

    chrome.position.value = PAYOUT

    expect(chrome.chrome_screen.value.name).toBe('hand')
  })

  test('releases once the payout is left', () => {
    const chrome = chromeOf()
    expect(chrome.chrome_move.value.to.name).toBe('studying')
    chrome.position.value = PAYOUT
    expect(chrome.chrome_move.value.to.name).toBe('studying')

    chrome.position.value = STATS

    expect(chrome.chrome_screen.value.name).toBe('stats')
    expect(chrome.chrome_move.value.from.name).toBe('studying')
  })

  test('is the payout itself when the payout is the first screen', () => {
    expect(chromeOf(PAYOUT).chrome_screen.value.name).toBe('payout')
  })
})
