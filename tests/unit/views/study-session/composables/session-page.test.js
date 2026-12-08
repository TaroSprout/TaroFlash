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
const SETTINGS = study('studying', { kind: 'settings' })
const PAYOUT = summary({ kind: 'payout' })
const STATS = summary({ kind: 'stats' })

function chromeOf(start = STUDYING, decks = [{ title: 'Deck A' }]) {
  const position = ref(start)
  const sessionDecks = ref(decks)
  const { result, unmount } = withSetup(() => useSessionChrome(position, sessionDecks))
  unmount()
  return { position, sessionDecks, ...result }
}

describe('useSessionChrome / live values', () => {
  test.each([
    ['studying', STUDYING, 'studying', 'menu', 'rating'],
    ['editing', EDITING, 'studying', 'menu', 'edit'],
    ['settings', SETTINGS, 'settings', 'back', 'settings-reset'],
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

  test('is the settings title on the settings page', () => {
    expect(chromeOf(SETTINGS).title.value).toBe('study-session.settings.title')
  })

  test('is the category title on a category page', () => {
    const chrome = chromeOf(category({ kind: 'browsing' }, 'stuck'))

    expect(chrome.title.value).toBe('session-summary.category.stuck-title')
  })

  test('is the deck title for a single deck', () => {
    expect(chromeOf().title.value).toBe('Deck A')
  })

  test('is an empty string for a single untitled deck', () => {
    expect(chromeOf(STUDYING, [{}]).title.value).toBe('')
  })

  test('is the multiple-decks title for several or no decks', () => {
    const many = chromeOf(STUDYING, [{ title: 'A' }, { title: 'B' }])
    const none = chromeOf(STUDYING, [])

    expect(many.title.value).toBe('study-session.multiple-decks-title')
    expect(none.title.value).toBe('study-session.multiple-decks-title')
  })
})

describe('useSessionChrome / chrome_hidden', () => {
  test('is hidden only on the payout page', () => {
    expect(chromeOf().chrome_hidden.value).toBe(false)
    expect(chromeOf(PAYOUT).chrome_hidden.value).toBe(true)
    expect(chromeOf(STATS).chrome_hidden.value).toBe(false)
  })

  test('header_page, nav_mode, title and toolbar keep their pre-payout values while on the payout', () => {
    const chrome = chromeOf(EDITING)
    expect(chrome.header_page.value).toBe('studying')
    expect(chrome.nav_mode.value).toBe('menu')
    expect(chrome.title.value).toBe('Deck A')
    expect(chrome.toolbar_variant.value).toBe('edit')

    chrome.position.value = PAYOUT
    chrome.sessionDecks.value = [{ title: 'Deck B' }, { title: 'Deck C' }]

    expect(chrome.current_page.value).toBe('payout')
    expect(chrome.header_page.value).toBe('studying')
    expect(chrome.nav_mode.value).toBe('menu')
    expect(chrome.title.value).toBe('Deck A')
    expect(chrome.toolbar_variant.value).toBe('edit')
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
    expect(chrome.toolbar_variant.value).toBe('rating')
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
