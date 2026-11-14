import { describe, test, expect, vi } from 'vite-plus/test'
import { shallowMount } from '@vue/test-utils'
import { ref } from 'vue'
import FooterImport from '@/views/deck/mobile-footer/footer-import.vue'
import { cardImportKey } from '@/views/deck/composables/card-import'

function makeDraft(overrides = {}) {
  return {
    close: vi.fn(),
    dismiss: vi.fn(),
    commit: vi.fn(),
    importing: ref(false),
    has_cards: ref(false),
    cards: ref([]),
    ...overrides
  }
}

function mount(draft = makeDraft()) {
  return shallowMount(FooterImport, {
    global: { provide: { [cardImportKey]: draft }, renderStubDefaultSlot: true }
  })
}

function findButton(wrapper, testid) {
  return wrapper
    .findAllComponents({ name: 'UiButton' })
    .find((c) => c.attributes('data-testid') === testid)
}

describe('mobile-footer/footer-import', () => {
  test('renders the action bar', () => {
    const wrapper = mount(makeDraft())
    expect(wrapper.find('[data-testid="deck-footer-import__bar"]').exists()).toBe(true)
  })

  test('clicking close calls draft.dismiss, not draft.close', async () => {
    const draft = makeDraft()
    const wrapper = mount(draft)
    await findButton(wrapper, 'deck-footer-import__close').vm.$emit('press')
    expect(draft.dismiss).toHaveBeenCalledOnce()
    expect(draft.close).not.toHaveBeenCalled()
  })

  test('clicking the import button calls draft.commit', async () => {
    const draft = makeDraft({ has_cards: ref(true) })
    const wrapper = mount(draft)
    await findButton(wrapper, 'deck-footer-import__button').vm.$emit('press')
    expect(draft.commit).toHaveBeenCalledOnce()
  })

  test('the import button is disabled when there are no cards', () => {
    const wrapper = mount(makeDraft({ has_cards: ref(false) }))
    expect(findButton(wrapper, 'deck-footer-import__button').props('disabled')).toBe(true)
  })

  test('the import button is disabled while importing', () => {
    const wrapper = mount(makeDraft({ has_cards: ref(true), importing: ref(true) }))
    expect(findButton(wrapper, 'deck-footer-import__button').props('disabled')).toBe(true)
  })

  test('the import button is enabled with cards loaded and not importing', () => {
    const wrapper = mount(makeDraft({ has_cards: ref(true), importing: ref(false) }))
    expect(findButton(wrapper, 'deck-footer-import__button').props('disabled')).toBe(false)
  })
})
