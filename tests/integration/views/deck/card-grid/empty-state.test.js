import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { shallowMount } from '@vue/test-utils'
import { defineComponent, h, nextTick, ref } from 'vue'
import CardGridEmpty from '@/views/deck/card-grid/empty-state.vue'
import { cardEditorKey } from '@/views/deck/composables/list-controller'
import { deckViewShellKey } from '@/views/deck/composables/view-shell'
import { mobileCardEditorKey } from '@/views/deck/mobile-editor/use-mobile-card-editor'

// ── Module-level mocks ────────────────────────────────────────────────────────

const { roomy, atLeastMock, useColumnWidthMock } = vi.hoisted(() => {
  const atLeastMock = vi.fn()
  return {
    roomy: { value: null },
    atLeastMock,
    useColumnWidthMock: vi.fn(() => ({ atLeast: atLeastMock }))
  }
})

vi.mock('@/composables/ui/column-width', () => ({ useColumnWidth: useColumnWidthMock }))

const { layoutAnswer } = vi.hoisted(() => ({ layoutAnswer: { value: null } }))
vi.mock('@/layout-context/context', async (importOriginal) => ({
  ...(await importOriginal()),
  useLayoutContext: () => ({ answer: layoutAnswer })
}))

// Stub GSAP so any animation hooks from child stubs don't throw
vi.mock('gsap', () => ({ gsap: { fromTo: vi.fn(), to: vi.fn() } }))

// ── Stubs ─────────────────────────────────────────────────────────────────────

const CardGridSkeletonStub = defineComponent({
  name: 'CardGridSkeleton',
  props: {
    shimmer: { type: Boolean, default: true },
    size: String,
    count: Number
  },
  setup(props) {
    return () =>
      h('div', {
        'data-testid': 'card-grid-skeleton-stub',
        'data-shimmer': String(props.shimmer),
        'data-size': props.size,
        'data-count': String(props.count)
      })
  }
})

// Renders a primary button (@click) plus one button per option (@select), so
// tests can drive both the create-button's own body and its dropdown entries
// without reaching into the real popover/menu machinery.
const UiDropdownButtonStub = defineComponent({
  name: 'UiDropdownButton',
  inheritAttrs: false,
  props: { options: { type: Array, default: () => [] } },
  emits: ['click', 'select'],
  setup(props, { attrs, slots, emit }) {
    return () => {
      const raw_testid = attrs['data-testid']
      const testid = typeof raw_testid === 'string' ? raw_testid : 'ui-dropdown-button-stub'
      return h('div', { 'data-testid': testid }, [
        h(
          'button',
          { 'data-testid': `${testid}__primary`, onClick: (e) => emit('click', e) },
          slots.default?.()
        ),
        ...props.options.map((option) =>
          h(
            'button',
            {
              'data-testid': `${testid}__option-${option.value}`,
              onClick: () => emit('select', option)
            },
            option.label
          )
        ),
        // Fires with a payload the real options list never offers, so a test
        // can drive the select handler's non-import branch independent of
        // whatever CardGridEmpty currently passes as `options`.
        h(
          'button',
          {
            'data-testid': `${testid}__option-forced-other`,
            onClick: () => emit('select', { label: 'Other', value: 'other' })
          },
          'Other'
        )
      ])
    }
  }
})

const UiIconStub = defineComponent({
  name: 'UiIcon',
  props: ['src'],
  setup: (props) => () => h('span', { 'data-testid': 'ui-icon-stub', 'data-src': props.src })
})

// ── Helpers ───────────────────────────────────────────────────────────────────

function makeEditor({ newCard } = {}) {
  return { newCard: newCard ?? vi.fn() }
}

function makeMobileEditor({ openNewCard } = {}) {
  return { openNewCard: openNewCard ?? vi.fn() }
}

function mount({
  editor,
  mobileEditor,
  isCompact = false,
  isMobile = false,
  props = {},
  shell
} = {}) {
  layoutAnswer.value = { layout_mode: isMobile ? 'bottom-dock' : 'side-dock' }
  roomy.value = ref(!isCompact)

  const provide = {
    [cardEditorKey]: editor ?? makeEditor(),
    [mobileCardEditorKey]: mobileEditor ?? makeMobileEditor()
  }
  if (shell !== undefined) provide[deckViewShellKey] = shell

  return shallowMount(CardGridEmpty, {
    props,
    global: {
      provide,
      stubs: {
        CardGridSkeleton: CardGridSkeletonStub,
        UiDropdownButton: UiDropdownButtonStub,
        UiIcon: UiIconStub
      }
    }
  })
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('CardGridEmpty (card-grid/empty-state.vue)', () => {
  beforeEach(() => {
    roomy.value = ref(true)
    atLeastMock.mockReset()
    atLeastMock.mockImplementation(() => roomy.value)
    useColumnWidthMock.mockClear()
  })

  // ── Structure / testids ─────────────────────────────────────

  test('renders card-grid-empty root', () => {
    const wrapper = mount()
    expect(wrapper.find('[data-testid="card-grid-empty"]').exists()).toBe(true)
  })

  test('renders card-grid-empty__overlay', () => {
    const wrapper = mount()
    expect(wrapper.find('[data-testid="card-grid-empty__overlay"]').exists()).toBe(true)
  })

  test('renders card-grid-empty__content', () => {
    const wrapper = mount()
    expect(wrapper.find('[data-testid="card-grid-empty__content"]').exists()).toBe(true)
  })

  test('renders card-grid-empty__message', () => {
    const wrapper = mount()
    expect(wrapper.find('[data-testid="card-grid-empty__message"]').exists()).toBe(true)
  })

  test('renders card-grid-empty__create-button', () => {
    const wrapper = mount()
    expect(wrapper.find('[data-testid="card-grid-empty__create-button"]').exists()).toBe(true)
  })

  // ── Skeleton backdrop props ──────────────────────────────────

  test('skeleton has shimmer=false', () => {
    const wrapper = mount()
    const skeleton = wrapper.find('[data-testid="card-grid-skeleton-stub"]')
    expect(skeleton.attributes('data-shimmer')).toBe('false')
  })

  test('skeleton has count=24', () => {
    const wrapper = mount()
    const skeleton = wrapper.find('[data-testid="card-grid-skeleton-stub"]')
    expect(skeleton.attributes('data-count')).toBe('24')
  })

  test('skeleton has size="md" on wider screens (isCompact=false)', () => {
    const wrapper = mount({ isCompact: false })
    const skeleton = wrapper.find('[data-testid="card-grid-skeleton-stub"]')
    expect(skeleton.attributes('data-size')).toBe('md')
  })

  test('skeleton has size="base" on narrow screens (isCompact=true)', () => {
    const wrapper = mount({ isCompact: true })
    const skeleton = wrapper.find('[data-testid="card-grid-skeleton-stub"]')
    expect(skeleton.attributes('data-size')).toBe('base')
  })

  // ── create button — desktop vs mobile ────────────────────────

  test('clicking the create button primary body calls newCard (desktop editor) at desktop width', async () => {
    const newCard = vi.fn()
    const openNewCard = vi.fn()
    const wrapper = mount({
      isMobile: false,
      editor: makeEditor({ newCard }),
      mobileEditor: makeMobileEditor({ openNewCard })
    })
    await wrapper.find('[data-testid="card-grid-empty__create-button__primary"]').trigger('click')
    expect(newCard).toHaveBeenCalledOnce()
    expect(openNewCard).not.toHaveBeenCalled()
  })

  test('clicking the create button primary body calls mobile_editor.openNewCard at phone width', async () => {
    const newCard = vi.fn()
    const openNewCard = vi.fn()
    const wrapper = mount({
      isMobile: true,
      editor: makeEditor({ newCard }),
      mobileEditor: makeMobileEditor({ openNewCard })
    })
    await wrapper.find('[data-testid="card-grid-empty__create-button__primary"]').trigger('click')
    expect(openNewCard).toHaveBeenCalledOnce()
    expect(newCard).not.toHaveBeenCalled()
  })

  // ── create button — import dropdown entry ────────────────────
  // The primary press → openNewCard regression risk is the handler moving from
  // @press to @click during the ui-button → ui-dropdown-button swap; selecting
  // the import option is a separate seam entirely, routed through the shell.

  test('selecting the import option calls the injected shell setMode("import")', async () => {
    const setMode = vi.fn()
    const wrapper = mount({ shell: { setMode } })
    await wrapper
      .find('[data-testid="card-grid-empty__create-button__option-import"]')
      .trigger('click')
    expect(setMode).toHaveBeenCalledWith('import')
  })

  test('selecting a non-import option does not call setMode', async () => {
    const setMode = vi.fn()
    const wrapper = mount({ shell: { setMode } })
    // Only "import" is offered today, but the handler branches on option.value —
    // this guards against a future second option silently triggering import mode.
    await wrapper
      .find('[data-testid="card-grid-empty__create-button__option-forced-other"]')
      .trigger('click')
    expect(setMode).not.toHaveBeenCalled()
  })

  test('selecting the import option with no shell injected does not throw', async () => {
    const wrapper = mount({ shell: null })
    await expect(
      wrapper.find('[data-testid="card-grid-empty__create-button__option-import"]').trigger('click')
    ).resolves.not.toThrow()
  })

  // ── heading uses i18n key ────────────────────────────────────
  // Browser tests load real i18n (setup-browser.js). We assert the element
  // exists and contains non-empty translated text — this confirms the key
  // is wired without hard-coding the English value.

  test('message element is non-empty (i18n key deck-view.empty-state.heading is wired)', () => {
    const wrapper = mount()
    const msg = wrapper.find('[data-testid="card-grid-empty__message"]')
    expect(msg.text().length).toBeGreaterThan(0)
  })

  // ── icon ──────────────────────────────────────────────────────────────────

  test('renders an icon with src="card-deck" in the content area', () => {
    const wrapper = mount()
    const icon = wrapper.find('[data-testid="ui-icon-stub"]')
    expect(icon.exists()).toBe(true)
    expect(icon.attributes('data-src')).toBe('card-deck')
  })

  test('measures its own content column against the sm token to detect a compact layout', () => {
    const wrapper = mount()
    expect(useColumnWidthMock).toHaveBeenCalledWith(expect.anything(), 'content')
    expect(useColumnWidthMock.mock.calls[0][0].value).toBe(wrapper.element)
    expect(atLeastMock).toHaveBeenCalledWith('--column-content-sm')
  })

  test('the skeleton follows the column when it crosses the sm token', async () => {
    const wrapper = mount()
    roomy.value.value = false
    await nextTick()
    expect(wrapper.find('[data-testid="card-grid-skeleton-stub"]').attributes('data-size')).toBe(
      'base'
    )
  })

  // ── New prop surface (icon/message/show_button/size) ────────

  test('defaults are unchanged: card-deck icon, default heading, create button shown, viewport-derived size', () => {
    const wrapper = mount()
    expect(wrapper.find('[data-testid="ui-icon-stub"]').attributes('data-src')).toBe('card-deck')
    expect(wrapper.find('[data-testid="card-grid-empty__create-button"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="card-grid-skeleton-stub"]').attributes('data-size')).toBe(
      'md'
    )
  })

  test('renders the icon the import pane asks for', () => {
    const wrapper = mount({ props: { icon: 'card-place' } })
    expect(wrapper.find('[data-testid="ui-icon-stub"]').attributes('data-src')).toBe('card-place')
  })

  test('renders the message the import pane asks for, instead of the default heading', () => {
    const wrapper = mount({ props: { message: 'Nothing imported yet' } })
    expect(wrapper.find('[data-testid="card-grid-empty__message"]').text()).toBe(
      'Nothing imported yet'
    )
  })

  test('show_button=false omits the create button entirely', () => {
    const wrapper = mount({ props: { show_button: false } })
    expect(wrapper.find('[data-testid="card-grid-empty__create-button"]').exists()).toBe(false)
    expect(wrapper.findComponent({ name: 'UiDropdownButton' }).exists()).toBe(false)
  })

  test('an explicit size overrides the viewport-derived skeleton size', () => {
    const wrapper = mount({ props: { size: 'base' }, isCompact: false })
    expect(wrapper.find('[data-testid="card-grid-skeleton-stub"]').attributes('data-size')).toBe(
      'base'
    )
  })
})
