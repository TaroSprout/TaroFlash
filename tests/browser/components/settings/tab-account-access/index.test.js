import { describe, test, expect, vi } from 'vite-plus/test'
import { defineComponent, h, nextTick } from 'vue'

// ── Hoisted mocks ─────────────────────────────────────────────────────────────

const { mockEmitSfx } = vi.hoisted(() => ({ mockEmitSfx: vi.fn() }))
vi.mock('@/sfx/bus', () => ({ emitSfx: mockEmitSfx, emitHoverSfx: vi.fn(), emitStudySfx: vi.fn() }))

vi.mock('gsap', () => ({
  gsap: {
    fromTo: vi.fn((_el, _from, to) => to?.onComplete?.()),
    to: vi.fn((_el, opts) => opts?.onComplete?.()),
    set: vi.fn()
  }
}))

import { TabAccountAccess } from '@tests/support/views/settings/sections/tab-account-access/tab-account-access'

// ── Stubs ─────────────────────────────────────────────────────────────────────

const stub_buttons = { navigate_email: null }

async function press(name) {
  stub_buttons[name].click()
  await nextTick()
}

const AccountAccessContentStub = defineComponent({
  name: 'AccountAccessContent',
  props: { page: { type: String, required: true } },
  emits: ['update:page'],
  setup(props, { emit }) {
    return () =>
      h('div', { 'data-testid': 'account-access-content-stub', 'data-page': props.page }, [
        h(
          'button',
          {
            'data-testid': 'content-navigate-email',
            ref: (el) => (stub_buttons.navigate_email = el),
            onClick: () => emit('update:page', 'email')
          },
          'go to email'
        )
      ])
  }
})

function makeWrapper() {
  return TabAccountAccess.mount({
    global: { stubs: { AccountAccessContent: AccountAccessContentStub } }
  })
}

describe('TabAccountAccess', () => {
  test('renders the account-access content starting on the menu page', () => {
    const wrapper = makeWrapper()
    expect(wrapper.content.attributes('data-page')).toBe('menu')
  })

  test('navigating updates the forwarded page', async () => {
    const wrapper = makeWrapper()
    await press('navigate_email')
    expect(wrapper.content.attributes('data-page')).toBe('email')
  })
})

describe('TabAccountAccess — onChromeBack()', () => {
  test('returns false and leaves page untouched when already on the menu page', () => {
    const wrapper = makeWrapper()
    const result = wrapper.wrapper.vm.onChromeBack()

    expect(result).toBe(false)
    expect(wrapper.content.attributes('data-page')).toBe('menu')
  })

  test('returns true and resets page to "menu" when on a sub-page', async () => {
    const wrapper = makeWrapper()
    await press('navigate_email')

    const result = wrapper.wrapper.vm.onChromeBack()
    await nextTick()

    expect(result).toBe(true)
    expect(wrapper.content.attributes('data-page')).toBe('menu')
  })
})

describe('TabAccountAccess — sfx', () => {
  test('does not play the modal open chime on mount (tab variant has no chrome sfx)', () => {
    mockEmitSfx.mockClear()
    makeWrapper()
    expect(mockEmitSfx).not.toHaveBeenCalledWith('wooden_chime_ring')
  })

  test('does not play the modal close sfx on unmount (tab variant has no chrome sfx)', () => {
    const wrapper = makeWrapper()
    mockEmitSfx.mockClear()
    wrapper.unmount()
    expect(mockEmitSfx).not.toHaveBeenCalledWith('pop_up_close')
  })
})
