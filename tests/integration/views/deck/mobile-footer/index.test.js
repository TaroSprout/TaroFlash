import { describe, test, expect, vi } from 'vite-plus/test'
import { shallowMount } from '@vue/test-utils'
import { defineComponent, h, nextTick, ref } from 'vue'

const { claimHeightMock, releaseSwapMock } = vi.hoisted(() => ({
  releaseSwapMock: vi.fn(),
  claimHeightMock: vi.fn(() => releaseSwapMock) // Returns the release to run on swap-end.
}))
vi.mock('@/components/mobile-dock/use-mobile-dock', async () => {
  const { ref } = await import('vue')
  return {
    DEFAULT_BREAKPOINT: 'xl',
    useBelowMobileDockBreakpoint: () => ref(false),
    useMobileDock: () => ({ claimHeight: claimHeightMock })
  }
})

const MobileDockStub = defineComponent({
  name: 'MobileDock',
  setup:
    (_p, { slots }) =>
    () =>
      h('div', { 'data-testid': 'mobile-dock-stub' }, slots.default?.())
})

const CrossfadeResizeStub = defineComponent({
  name: 'CrossfadeResize',
  emits: ['swap-start', 'swap-end'],
  setup:
    (_p, { slots, attrs, emit }) =>
    () =>
      h('div', { ...attrs }, [
        h('button', {
          'data-testid': 'crossfade-resize-stub__swap-start',
          onClick: () => emit('swap-start')
        }),
        h('button', {
          'data-testid': 'crossfade-resize-stub__swap-end',
          onClick: () => emit('swap-end')
        }),
        slots.default?.()
      ])
})

const FooterActionsStub = defineComponent({
  name: 'FooterActions',
  setup: () => () => h('div', { 'data-testid': 'footer-actions-stub' })
})

const FooterBulkActionsStub = defineComponent({
  name: 'FooterBulkActions',
  setup: () => () => h('div', { 'data-testid': 'footer-bulk-actions-stub' })
})

const FooterImportStub = defineComponent({
  name: 'FooterImport',
  setup: () => () => h('div', { 'data-testid': 'footer-import-stub' })
})

import MobileFooter from '@/views/deck/mobile-footer/index.vue'
import { deckViewShellKey } from '@/views/deck/composables/view-shell'
import { cardEditorKey } from '@/views/deck/composables'

function mount({ is_selecting = false, mode = 'view' } = {}) {
  const mode_ref = typeof mode === 'object' ? mode : ref(mode)
  return shallowMount(MobileFooter, {
    global: {
      provide: {
        [deckViewShellKey]: { mode: mode_ref },
        [cardEditorKey]: { selection: { is_selecting: ref(is_selecting) } }
      },
      stubs: {
        MobileDock: MobileDockStub,
        CrossfadeResize: CrossfadeResizeStub,
        FooterActions: FooterActionsStub,
        FooterBulkActions: FooterBulkActionsStub,
        FooterImport: FooterImportStub
      }
    }
  })
}

describe('mobile-footer/index', () => {
  test('swap-start claims the dock height through the stage and swap-end runs its release', async () => {
    claimHeightMock.mockClear()
    releaseSwapMock.mockClear()
    const wrapper = mount()

    await wrapper.find('[data-testid="crossfade-resize-stub__swap-start"]').trigger('click')
    expect(claimHeightMock).toHaveBeenCalledOnce()
    expect(releaseSwapMock).not.toHaveBeenCalled()

    await wrapper.find('[data-testid="crossfade-resize-stub__swap-end"]').trigger('click')
    expect(releaseSwapMock).toHaveBeenCalledOnce()
  })

  test('swaps footer-import for footer-actions when the shell leaves import mode', async () => {
    const mode = ref('import')
    const wrapper = mount({ mode })
    expect(wrapper.find('[data-testid="footer-import-stub"]').exists()).toBe(true)

    mode.value = 'view'
    await nextTick()

    expect(wrapper.find('[data-testid="footer-actions-stub"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="footer-import-stub"]').exists()).toBe(false)
  })

  test('shows footer-actions by default (nothing open)', () => {
    const wrapper = mount()
    expect(wrapper.find('[data-testid="footer-actions-stub"]').exists()).toBe(true)
  })

  test('shows footer-bulk-actions when selecting', () => {
    const wrapper = mount({ is_selecting: true })
    expect(wrapper.find('[data-testid="footer-bulk-actions-stub"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="footer-actions-stub"]').exists()).toBe(false)
  })

  test('shows footer-import when shell.mode is import', () => {
    const wrapper = mount({ mode: 'import' })
    expect(wrapper.find('[data-testid="footer-import-stub"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="footer-actions-stub"]').exists()).toBe(false)
  })

  test('bulk-actions takes priority over import mode when both apply', () => {
    const wrapper = mount({ is_selecting: true, mode: 'import' })
    expect(wrapper.find('[data-testid="footer-bulk-actions-stub"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="footer-import-stub"]').exists()).toBe(false)
  })
})
