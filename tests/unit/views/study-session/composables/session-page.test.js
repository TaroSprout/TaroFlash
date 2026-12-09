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

describe('useSessionChrome / live values', () => {
  test.each([
    ['studying', STUDYING, 'studying', 'menu', 'none'],
    ['editing', EDITING, 'studying', 'menu', 'edit'],
    ['stats', STATS, 'stats', 'back', 'summary-close'],
    ['category', category({ kind: 'browsing' }), 'summary-category', 'back', 'category-close'],
    ['selecting', category({ kind: 'selecting' }), 'summary-category', 'back', 'bulk'],
    [
      'summary editing',
      category({ kind: 'editing', card_id: 2, side: 'front' }),
      'summary-category',
      'back',
      'summary-edit'
    ],
    ['cover', study('cover'), 'round', 'close', 'deal'],
    ['hand', study('hand'), 'hand', 'back', 'begin']
  ])('%s → page, nav mode, toolbar', (_name, position, page, nav_mode, toolbar) => {
    const chrome = chromeOf(position)

    expect(chrome.current_page.value).toBe(page)
    expect(chrome.header_page.value).toBe(page)
    expect(chrome.nav_mode.value).toBe(nav_mode)
    expect(chrome.toolbar_variant.value).toBe(toolbar)
  })

  test('nav mode is close on the cover', () => {
    expect(chromeOf(study('cover')).nav_mode.value).toBe('close')
  })

  test('the header shows the round page on the cover', () => {
    expect(chromeOf(study('cover')).header_page.value).toBe('round')
  })
})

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
})

describe('useSessionChrome / chrome_hidden', () => {
  test('is hidden only on the payout page', () => {
    expect(chromeOf().chrome_hidden.value).toBe(false)
    expect(chromeOf(PAYOUT).chrome_hidden.value).toBe(true)
    expect(chromeOf(STATS).chrome_hidden.value).toBe(false)
  })

  test('header_page, nav_mode, title and toolbar keep their pre-payout values while on the payout', () => {
    const chrome = chromeOf(HAND)
    expect(chrome.header_page.value).toBe('hand')
    expect(chrome.nav_mode.value).toBe('back')
    expect(chrome.title.value).toBe('study-session.hand.title')
    expect(chrome.toolbar_variant.value).toBe('begin')

    chrome.position.value = PAYOUT

    expect(chrome.current_page.value).toBe('payout')
    expect(chrome.header_page.value).toBe('hand')
    expect(chrome.nav_mode.value).toBe('back')
    expect(chrome.title.value).toBe('study-session.hand.title')
    expect(chrome.toolbar_variant.value).toBe('begin')
  })

  test('the held values release once the payout is left', () => {
    const chrome = chromeOf()
    expect(chrome.header_page.value).toBe('studying')
    chrome.position.value = PAYOUT
    expect(chrome.header_page.value).toBe('studying')

    chrome.position.value = STATS

    expect(chrome.header_page.value).toBe('stats')
    expect(chrome.nav_mode.value).toBe('back')
  })

  test('a payout reached with no earlier value derives from the live position', () => {
    const chrome = chromeOf(PAYOUT)

    expect(chrome.header_page.value).toBe('payout')
    expect(chrome.nav_mode.value).toBe('close')
    expect(chrome.toolbar_variant.value).toBe('none')
  })
})

describe('useSessionChrome / show_summary_select_button', () => {
  test.each([
    ['category browsing', category({ kind: 'browsing' }), true],
    ['category selecting', category({ kind: 'selecting' }), true],
    ['category editing', category({ kind: 'editing', card_id: 1, side: 'front' }), false],
    ['stats', STATS, false],
    ['studying', STUDYING, false]
  ])('%s → %s', (_name, position, shown) => {
    expect(chromeOf(position).show_summary_select_button.value).toBe(shown)
  })
})

describe('useSessionChrome / screen and move', () => {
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
