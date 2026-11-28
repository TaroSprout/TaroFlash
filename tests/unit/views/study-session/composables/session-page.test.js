import { describe, test, expect, vi } from 'vite-plus/test'
import { nextTick, ref } from 'vue'
import { useSessionPage, useSessionToolbar } from '@/views/study-session/composables/session-page'
import { withSetup } from '@tests/helpers/mount-composable'

vi.mock('vue-i18n', async () => {
  const { echoT } = await import('@tests/helpers/echo-t')
  return { useI18n: () => ({ t: echoT }) }
})

function makeSources(overrides = {}) {
  return {
    state: ref('studying'),
    active_page: ref(null),
    summary_stage: ref('payout'),
    summary_category: ref(null),
    is_cover: ref(false),
    sessionDecks: ref([{ title: 'Deck A' }]),
    ...overrides
  }
}

function pageOf(sources) {
  const { result, unmount } = withSetup(() => useSessionPage(sources))
  unmount()
  return result
}

describe('useSessionPage / current_page', () => {
  test('is studying while the engine is not in summary', () => {
    expect(pageOf(makeSources()).current_page.value).toBe('studying')
  })

  test('is payout on first arrival at the summary', () => {
    const { current_page, phase } = pageOf(makeSources({ state: ref('summary') }))

    expect(phase.value).toBe('summary')
    expect(current_page.value).toBe('payout')
  })

  test('is stats once the summary stage moves to stats', () => {
    const sources = makeSources({ state: ref('summary') })
    const { current_page } = pageOf(sources)

    sources.summary_stage.value = 'stats'

    expect(current_page.value).toBe('stats')
  })

  test('is summary-category when a category is open', () => {
    const sources = makeSources({
      state: ref('summary'),
      summary_stage: ref('stats'),
      summary_category: ref('stuck')
    })

    expect(pageOf(sources).current_page.value).toBe('summary-category')
  })

  test('settings wins over every other page', () => {
    const sources = makeSources({ state: ref('summary'), active_page: ref('settings') })

    expect(pageOf(sources).current_page.value).toBe('settings')
  })
})

describe('useSessionPage / nav_mode', () => {
  test('is stop while studying mid-session', () => {
    expect(pageOf(makeSources()).nav_mode.value).toBe('stop')
  })

  test('is close on the cover', () => {
    expect(pageOf(makeSources({ is_cover: ref(true) })).nav_mode.value).toBe('close')
  })

  test('is close on the payout', () => {
    expect(pageOf(makeSources({ state: ref('summary') })).nav_mode.value).toBe('close')
  })

  test('is back on stats, a category page, and settings', () => {
    const stats = makeSources({ state: ref('summary'), summary_stage: ref('stats') })
    const category = makeSources({ state: ref('summary'), summary_category: ref('new') })
    const settings = makeSources({ active_page: ref('settings'), is_cover: ref(true) })

    expect(pageOf(stats).nav_mode.value).toBe('back')
    expect(pageOf(category).nav_mode.value).toBe('back')
    expect(pageOf(settings).nav_mode.value).toBe('back')
  })
})

describe('useSessionPage / title', () => {
  test('is the settings title on the settings page', () => {
    const sources = makeSources({ active_page: ref('settings') })

    expect(pageOf(sources).title.value).toBe('study-session.settings.title')
  })

  test('is the category title on a category page', () => {
    const sources = makeSources({ state: ref('summary'), summary_category: ref('stuck') })

    expect(pageOf(sources).title.value).toBe('session-summary.category.stuck-title')
  })

  test('is the deck title for a single deck', () => {
    expect(pageOf(makeSources()).title.value).toBe('Deck A')
  })

  test('is an empty string for a single untitled deck', () => {
    expect(pageOf(makeSources({ sessionDecks: ref([{}]) })).title.value).toBe('')
  })

  test('is the multiple-decks title for several or no decks', () => {
    const many = makeSources({ sessionDecks: ref([{ title: 'A' }, { title: 'B' }]) })
    const none = makeSources({ sessionDecks: ref([]) })

    expect(pageOf(many).title.value).toBe('study-session.multiple-decks-title')
    expect(pageOf(none).title.value).toBe('study-session.multiple-decks-title')
  })
})

describe('useSessionPage / chrome_hidden', () => {
  test('is hidden only on the payout page', () => {
    const payout = makeSources({ state: ref('summary') })
    const stats = makeSources({ state: ref('summary'), summary_stage: ref('stats') })

    expect(pageOf(makeSources()).chrome_hidden.value).toBe(false)
    expect(pageOf(payout).chrome_hidden.value).toBe(true)
    expect(pageOf(stats).chrome_hidden.value).toBe(false)
  })

  test('header_page follows current_page while the chrome is visible', () => {
    const sources = makeSources({ state: ref('summary'), summary_stage: ref('stats') })

    expect(pageOf(sources).header_page.value).toBe('stats')
  })

  test('header_page, nav_mode and title keep their pre-payout values while on the payout', () => {
    const sources = makeSources()
    const page = pageOf(sources)
    expect(page.header_page.value).toBe('studying')
    expect(page.nav_mode.value).toBe('stop')
    expect(page.title.value).toBe('Deck A')

    sources.state.value = 'summary'
    sources.sessionDecks.value = [{ title: 'Deck B' }, { title: 'Deck C' }]
    sources.is_cover.value = true

    expect(page.current_page.value).toBe('payout')
    expect(page.header_page.value).toBe('studying')
    expect(page.nav_mode.value).toBe('stop')
    expect(page.title.value).toBe('Deck A')
  })

  test('the held values release once the payout is left', () => {
    const sources = makeSources()
    const page = pageOf(sources)
    expect(page.header_page.value).toBe('studying')
    sources.state.value = 'summary'
    expect(page.header_page.value).toBe('studying')

    sources.summary_stage.value = 'stats'

    expect(page.header_page.value).toBe('stats')
    expect(page.nav_mode.value).toBe('back')
  })

  test('a payout reached with no earlier value derives from the live sources', () => {
    const page = pageOf(makeSources({ state: ref('summary') }))

    expect(page.header_page.value).toBe('payout')
    expect(page.nav_mode.value).toBe('close')
  })
})

describe('useSessionToolbar', () => {
  function toolbarOf(overrides = {}) {
    const sources = {
      current_page: ref('studying'),
      summary_editing_card: ref(null),
      is_selecting: ref(false),
      editing: ref(false),
      ...overrides
    }

    return { sources, ...useSessionToolbar(sources) }
  }

  test.each([
    ['studying', 'rating'],
    ['settings', 'settings-reset'],
    ['stats', 'summary-close'],
    ['summary-category', 'category-close']
  ])('%s page resolves the %s variant', (page, variant) => {
    expect(toolbarOf({ current_page: ref(page) }).toolbar_variant.value).toBe(variant)
  })

  test('the payout page keeps the variant resolved before it', async () => {
    const { sources, toolbar_variant } = toolbarOf()
    sources.editing.value = true
    await nextTick()
    expect(toolbar_variant.value).toBe('edit')

    sources.editing.value = false
    sources.current_page.value = 'payout'

    expect(toolbar_variant.value).toBe('edit')
  })

  test('the payout page resolves rating when no earlier variant was held', () => {
    const { toolbar_variant } = toolbarOf({ current_page: ref('payout'), editing: ref(true) })

    expect(toolbar_variant.value).toBe('rating')
  })

  test('studying while editing resolves the edit variant', () => {
    expect(toolbarOf({ editing: ref(true) }).toolbar_variant.value).toBe('edit')
  })

  test('a category page resolves bulk while selecting and summary-edit while editing a card', () => {
    const selecting = toolbarOf({ current_page: ref('summary-category'), is_selecting: ref(true) })
    const editing = toolbarOf({
      current_page: ref('summary-category'),
      summary_editing_card: ref({ id: 1 }),
      is_selecting: ref(true)
    })

    expect(selecting.toolbar_variant.value).toBe('bulk')
    expect(editing.toolbar_variant.value).toBe('summary-edit')
  })

  test('the select button shows only on a category page without an open card editor', () => {
    const category = toolbarOf({ current_page: ref('summary-category') })
    const editing = toolbarOf({
      current_page: ref('summary-category'),
      summary_editing_card: ref({ id: 1 })
    })
    const stats = toolbarOf({ current_page: ref('stats') })

    expect(category.show_summary_select_button.value).toBe(true)
    expect(editing.show_summary_select_button.value).toBe(false)
    expect(stats.show_summary_select_button.value).toBe(false)
  })
})
