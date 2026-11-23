import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { mount } from '@vue/test-utils'
import { computed, defineComponent, h, nextTick, ref } from 'vue'
import Admin from '@/views/admin/index.vue'

const manageCapabilities = { value: false }
const { mockEmitSfx } = vi.hoisted(() => ({ mockEmitSfx: vi.fn() }))
const stub_layout_mode = ref('desktop')

vi.mock('@/sfx/bus', () => ({ emitSfx: mockEmitSfx, emitHoverSfx: vi.fn() }))

vi.mock('@/composables/can', () => ({
  useCan: () => ({ manageCapabilities })
}))

vi.mock('@/views/admin/feedback-page/index.vue', async () => {
  const { defineComponent } = await import('vue')
  const { slotStub } = await import('@tests/helpers/slot-stub')
  return {
    default: defineComponent({
      name: 'FeedbackPage',
      setup: () => slotStub('feedback-page-stub')
    })
  }
})

vi.mock('@/views/admin/color-page/palette-page.vue', async () => {
  const { defineComponent } = await import('vue')
  const { slotStub } = await import('@tests/helpers/slot-stub')
  return {
    default: defineComponent({
      name: 'PalettePage',
      setup: () => slotStub('palette-page-stub')
    })
  }
})

vi.mock('@/views/admin/color-page/roles-page.vue', async () => {
  const { defineComponent } = await import('vue')
  const { slotStub } = await import('@tests/helpers/slot-stub')
  return {
    default: defineComponent({
      name: 'RolesPage',
      setup: () => slotStub('roles-page-stub')
    })
  }
})

vi.mock('@/views/admin/capabilities-page/index.vue', async () => {
  const { defineComponent } = await import('vue')
  const { slotStub } = await import('@tests/helpers/slot-stub')
  return {
    default: defineComponent({
      name: 'CapabilitiesPage',
      setup: () => slotStub('capabilities-page-stub')
    })
  }
})

const PagedWindowStub = defineComponent({
  name: 'PagedWindow',
  props: {
    title: String,
    pages: { type: Array, default: () => [] },
    groups: { type: Array, default: () => [] },
    active: { type: String, default: null },
    scroll_body: { type: Boolean, default: undefined }
  },
  emits: ['close', 'back', 'update:active'],
  setup(props, { slots, emit, expose }) {
    const displayed_page = computed(() => {
      if (props.active !== null) return props.active
      return stub_layout_mode.value === 'desktop' ? props.pages[0].value : 'directory'
    })
    expose({ layout_mode: computed(() => stub_layout_mode.value), displayed_page })

    return () =>
      h('div', { 'data-testid': 'admin-container', 'data-title': props.title }, [
        h('button', { 'data-testid': 'pw__close', onClick: () => emit('close') }, 'close'),
        h('button', { 'data-testid': 'pw__back', onClick: () => emit('back') }, 'back'),
        displayed_page.value === 'directory'
          ? h(
              'div',
              { 'data-testid': 'pw__directory' },
              props.groups.flatMap((group) => [
                h('h2', { 'data-testid': `pw__group-heading--${group.key}` }, group.heading),
                ...group.entries.map((value) =>
                  h(
                    'button',
                    {
                      'data-testid': `pw__entry--${value}`,
                      onClick: () => emit('update:active', value)
                    },
                    value
                  )
                )
              ])
            )
          : h(
              'div',
              { 'data-testid': 'pw__default' },
              slots.default?.({ displayed_page: displayed_page.value })
            )
      ])
  }
})

function mountAdmin() {
  return {
    wrapper: mount(Admin, {
      global: { stubs: { PagedWindow: PagedWindowStub } }
    })
  }
}

beforeEach(() => {
  manageCapabilities.value = false
  stub_layout_mode.value = 'desktop'
  mockEmitSfx.mockClear()
})

describe('Admin — chrome', () => {
  test('passes the Admin Tools title to PagedWindow', () => {
    const { wrapper } = mountAdmin()
    expect(wrapper.find('[data-testid="admin-container"]').attributes('data-title')).toBe(
      'Admin Tools'
    )
  })

  test('registers three pages for a non-admin: feedback, palette, roles', () => {
    manageCapabilities.value = false
    const { wrapper } = mountAdmin()
    const pw = wrapper.findComponent(PagedWindowStub)
    expect(pw.props('pages').map((p) => p.value)).toEqual(['feedback', 'palette', 'roles'])
  })

  test('inserts the capabilities page for an admin', () => {
    manageCapabilities.value = true
    const { wrapper } = mountAdmin()
    const pw = wrapper.findComponent(PagedWindowStub)
    expect(pw.props('pages').map((p) => p.value)).toEqual([
      'feedback',
      'capabilities',
      'palette',
      'roles'
    ])
  })

  test('active_page starts unset and follows the v-model:active binding', async () => {
    const { wrapper } = mountAdmin()
    const pw = wrapper.findComponent(PagedWindowStub)
    expect(pw.props('active')).toBe(null)

    pw.vm.$emit('update:active', 'other')
    await nextTick()

    expect(wrapper.findComponent(PagedWindowStub).props('active')).toBe('other')
  })

  test('opts the window body into scroll_body', () => {
    const { wrapper } = mountAdmin()
    expect(wrapper.findComponent(PagedWindowStub).props('scroll_body')).toBe(true)
  })
})

describe('Admin — content', () => {
  test('renders the feedback page by default', () => {
    const { wrapper } = mountAdmin()
    expect(wrapper.find('[data-testid="feedback-page-stub"]').exists()).toBe(true)
  })

  test('renders the palette page when displayed_page is palette', async () => {
    const { wrapper } = mountAdmin()
    const pw = wrapper.findComponent(PagedWindowStub)
    pw.vm.$emit('update:active', 'palette')
    await nextTick()

    expect(wrapper.find('[data-testid="palette-page-stub"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="feedback-page-stub"]').exists()).toBe(false)
  })

  test('renders the roles page when displayed_page is roles', async () => {
    const { wrapper } = mountAdmin()
    const pw = wrapper.findComponent(PagedWindowStub)
    pw.vm.$emit('update:active', 'roles')
    await nextTick()

    expect(wrapper.find('[data-testid="roles-page-stub"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="feedback-page-stub"]').exists()).toBe(false)
  })

  test('renders the capabilities page when displayed_page is capabilities for an admin', async () => {
    manageCapabilities.value = true
    const { wrapper } = mountAdmin()
    const pw = wrapper.findComponent(PagedWindowStub)
    pw.vm.$emit('update:active', 'capabilities')
    await nextTick()

    expect(wrapper.find('[data-testid="capabilities-page-stub"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="feedback-page-stub"]').exists()).toBe(false)
  })
})

describe('Admin — directory navigation', () => {
  function entryValues(wrapper) {
    return wrapper
      .findAll('[data-testid^="pw__entry--"]')
      .map((entry) => entry.attributes('data-testid').replace('pw__entry--', ''))
  }

  test('desktop lands on the feedback page, not the directory', () => {
    const { wrapper } = mountAdmin()
    expect(wrapper.find('[data-testid="pw__directory"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="feedback-page-stub"]').exists()).toBe(true)
  })

  test('a non-desktop layout shows the directory under the Admin Tools group', () => {
    stub_layout_mode.value = 'phone'
    const { wrapper } = mountAdmin()
    expect(wrapper.find('[data-testid="pw__group-heading--admin"]').text()).toBe('Admin Tools')
    expect(entryValues(wrapper)).toEqual(['feedback', 'palette', 'roles'])
    expect(wrapper.find('[data-testid="feedback-page-stub"]').exists()).toBe(false)
  })

  test('the directory lists capabilities for an admin with manageCapabilities', () => {
    stub_layout_mode.value = 'phone'
    manageCapabilities.value = true
    const { wrapper } = mountAdmin()
    expect(entryValues(wrapper)).toEqual(['feedback', 'capabilities', 'palette', 'roles'])
  })

  test('selecting a directory entry shows that page', async () => {
    stub_layout_mode.value = 'phone'
    const { wrapper } = mountAdmin()

    await wrapper.find('[data-testid="pw__entry--palette"]').trigger('click')

    expect(wrapper.find('[data-testid="palette-page-stub"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="pw__directory"]').exists()).toBe(false)
  })

  test('back returns to the directory and plays the ui.press sfx', async () => {
    stub_layout_mode.value = 'phone'
    const { wrapper } = mountAdmin()
    await wrapper.find('[data-testid="pw__entry--roles"]').trigger('click')
    mockEmitSfx.mockClear()

    await wrapper.find('[data-testid="pw__back"]').trigger('click')

    expect(wrapper.find('[data-testid="pw__directory"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="roles-page-stub"]').exists()).toBe(false)
    expect(mockEmitSfx).toHaveBeenCalledWith('ui.press')
  })
})
