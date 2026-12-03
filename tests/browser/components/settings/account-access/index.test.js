import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { computed, defineComponent, h, nextTick } from 'vue'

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

import { AccountAccessModal } from '@tests/support/views/settings/sections/account-access/account-access-modal'
import { LAYER_CONTEXT_KEY as OVERLAY_CONTEXT_KEY } from '@/overlay/context'
import { makeOverlayContext } from '@tests/fixtures/overlay'

// ── Stubs ─────────────────────────────────────────────────────────────────────

// Mirrors account-access-content's own page/title contract — the modal only
// depends on the exposed `title` and the v-model:page it forwards, so this
// stub keeps the modal's own header/back/close wiring under direct test.
const stub_buttons = { navigate_email: null }

async function press(name) {
  stub_buttons[name].click()
  await nextTick()
}

const AccountAccessContentStub = defineComponent({
  name: 'AccountAccessContent',
  props: { page: { type: String, required: true } },
  emits: ['update:page'],
  setup(props, { emit, expose }) {
    const titles = {
      menu: 'Login Details',
      email: 'Update Email',
      password: 'Change password'
    }
    expose({ title: computed(() => titles[props.page]) })
    return () =>
      h('div', { 'data-testid': 'account-access-content-stub' }, [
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

// Real UiButton only renders its default slot into the DOM as a hover-tooltip
// (icon-only buttons keep their label out of the static tree) — stub it so the
// close/back label text is directly assertable without simulating a hover.
const UiButtonStub = defineComponent({
  name: 'UiButton',
  inheritAttrs: false,
  emits: ['press'],
  setup(_props, { slots, attrs, emit }) {
    return () => h('button', { ...attrs, onClick: () => emit('press') }, slots.default?.())
  }
})

function makeWrapper() {
  const close = vi.fn()
  const dismiss = vi.fn()
  const wrapper = AccountAccessModal.mount({
    global: {
      stubs: { AccountAccessContent: AccountAccessContentStub, UiButton: UiButtonStub },
      provide: { [OVERLAY_CONTEXT_KEY]: makeOverlayContext({ close, dismiss }) }
    }
  })
  return { wrapper, close, dismiss }
}

beforeEach(() => mockEmitSfx.mockClear())

describe('AccountAccessModal — chrome (close/back)', () => {
  test('renders the close button (not back) while on the menu page', () => {
    const { wrapper } = makeWrapper()
    const close_button = wrapper.close
    expect(close_button.exists()).toBe(true)
    expect(close_button.text()).toContain('Close')
    expect(wrapper.back.exists()).toBe(false)
  })

  test('pressing close on the menu page calls dismiss', async () => {
    const { wrapper, dismiss } = makeWrapper()
    await wrapper.close.trigger('click')
    expect(dismiss).toHaveBeenCalledOnce()
  })

  test('renders the back button (not close) once navigated to a sub-page', async () => {
    const { wrapper } = makeWrapper()
    await press('navigate_email')

    const back_button = wrapper.back
    expect(back_button.exists()).toBe(true)
    expect(back_button.text()).toContain('Back')
    expect(wrapper.close.exists()).toBe(false)
  })

  test('pressing back resets page to "menu" instead of exiting the modal', async () => {
    const { wrapper, close } = makeWrapper()
    await press('navigate_email')
    expect(wrapper.wrapper.vm.page).toBe('email')

    await wrapper.back.trigger('click')

    expect(wrapper.wrapper.vm.page).toBe('menu')
    expect(close).not.toHaveBeenCalled()
  })
})

describe('AccountAccessModal — header title reflects content.title', () => {
  test('shows the menu title by default', async () => {
    const { wrapper } = makeWrapper()
    // The header title reads content.title through a template ref, which is
    // only populated after the initial render commits — an extra tick is
    // needed before the ref-driven re-render lands.
    await nextTick()
    expect(wrapper.header.title.text()).toBe('Login Details')
  })

  test('shows the exposed content title after navigating to a sub-page', async () => {
    const { wrapper } = makeWrapper()
    await press('navigate_email')
    expect(wrapper.header.title.text()).toBe('Update Email')
  })
})
