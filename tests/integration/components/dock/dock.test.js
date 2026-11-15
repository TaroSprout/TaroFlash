import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { shallowMount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { setKeyboardOpen } from '../../../helpers/keyboard-open-mock'

const { answer, resolved } = await vi.hoisted(async () => {
  const { shallowRef } = await import('vue')
  return { answer: shallowRef(null), resolved: shallowRef(null) }
})

vi.mock('@/layout-context/context', async (importOriginal) => ({
  ...(await importOriginal()),
  useLayoutContext: () => ({ answer })
}))

vi.mock('@/components/dock/declarations', async (importOriginal) => ({
  ...(await importOriginal()),
  useResolvedDock: () => resolved
}))

vi.mock('@/composables/ui/keyboard', async () => {
  const m = await import('../../../helpers/keyboard-open-mock')
  return m.keyboardOpenMockModule
})

vi.mock('@/utils/animations/dock-slide', () => ({
  dockSlideIn: (_el, done) => done(),
  dockSlideOut: (_el, done) => done()
}))

vi.mock('@/utils/animations/fade', () => ({
  fadeEnter: (_el, done) => done(),
  fadeLeave: (_el, done) => done()
}))

import Dock from '@/components/dock/dock.vue'
import BottomDock from '@/components/dock/bottom-dock.vue'
import SideDock from '@/components/dock/side-dock.vue'

let wrapper

const slot = (label) => ({ kind: 'key', key: { icon: 'plus', label, onPress: () => {} } })

function dockOf(overrides = {}) {
  return {
    back_key: false,
    bottom_dock: [],
    side_dock: { top: [], foot: [] },
    ...overrides
  }
}

async function mountDock(mode, dock) {
  answer.value = mode ? { layout_mode: mode } : null
  resolved.value = dock
  wrapper = shallowMount(Dock)
  await nextTick()

  return wrapper
}

const bottom = () => wrapper.findComponent(BottomDock)
const side = () => wrapper.findComponent(SideDock)

beforeEach(() => setKeyboardOpen(false))

afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
})

describe('Dock — bottom-dock mode', () => {
  test('shows the bottom dock with the resolved slots', async () => {
    const slots = [slot('a'), slot('b')]
    await mountDock('bottom-dock', dockOf({ bottom_dock: slots }))

    expect(bottom().exists()).toBe(true)
    expect(bottom().props('dock_slots')).toEqual(slots)
    expect(side().exists()).toBe(false)
  })

  test('hides the bottom dock while the keyboard is open', async () => {
    setKeyboardOpen(true)
    await mountDock('bottom-dock', dockOf({ bottom_dock: [slot('a')] }))

    expect(bottom().exists()).toBe(false)
  })

  test('brings the bottom dock back when the keyboard closes', async () => {
    setKeyboardOpen(true)
    await mountDock('bottom-dock', dockOf({ bottom_dock: [slot('a')] }))

    setKeyboardOpen(false)
    await nextTick()

    expect(bottom().exists()).toBe(true)
  })

  test('hides the bottom dock when the resolved row is empty', async () => {
    await mountDock('bottom-dock', dockOf({ bottom_dock: [] }))

    expect(bottom().exists()).toBe(false)
  })

  test('hides the bottom dock when the resolved row is null', async () => {
    await mountDock('bottom-dock', dockOf({ bottom_dock: null }))

    expect(bottom().exists()).toBe(false)
  })

  test('swaps the dock out when the resolved row changes to empty', async () => {
    await mountDock('bottom-dock', dockOf({ bottom_dock: [slot('a')] }))

    resolved.value = dockOf({ bottom_dock: [] })
    await nextTick()

    expect(bottom().exists()).toBe(false)
  })
})

describe('Dock — side-dock mode', () => {
  test('shows the side dock with its back key and groups', async () => {
    const top = [slot('a')]
    const foot = [slot('b')]
    await mountDock('side-dock', dockOf({ back_key: true, side_dock: { top, foot } }))

    expect(side().exists()).toBe(true)
    expect(side().props()).toEqual({ back_key: true, top, foot })
    expect(bottom().exists()).toBe(false)
  })

  test('shows the side dock for a back key alone', async () => {
    await mountDock('side-dock', dockOf({ back_key: true }))

    expect(side().exists()).toBe(true)
  })

  test('shows the side dock for a single group without a back key', async () => {
    await mountDock('side-dock', dockOf({ side_dock: { top: [], foot: [slot('b')] } }))

    expect(side().exists()).toBe(true)
  })

  test('hides the side dock when nothing is in it and there is no back key', async () => {
    await mountDock('side-dock', dockOf())

    expect(side().exists()).toBe(false)
  })

  test('hides the side dock when its declaration is null, even with a back key', async () => {
    await mountDock('side-dock', dockOf({ back_key: true, side_dock: null }))

    expect(side().exists()).toBe(false)
  })

  test('ignores the keyboard', async () => {
    setKeyboardOpen(true)
    await mountDock('side-dock', dockOf({ back_key: true }))

    expect(side().exists()).toBe(true)
  })
})

describe('Dock — other layouts', () => {
  test('desktop mode renders no dock', async () => {
    await mountDock(
      'desktop',
      dockOf({
        back_key: true,
        bottom_dock: [slot('a')],
        side_dock: { top: [slot('b')], foot: [] }
      })
    )

    expect(bottom().exists()).toBe(false)
    expect(side().exists()).toBe(false)
  })

  test('renders no dock before the layout is measured', async () => {
    await mountDock(null, dockOf({ back_key: true, bottom_dock: [slot('a')] }))

    expect(bottom().exists()).toBe(false)
    expect(side().exists()).toBe(false)
  })
})
