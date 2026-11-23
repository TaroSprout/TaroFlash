import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { shallowMount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { setKeyboardOpen } from '../../../helpers/keyboard-open-mock'
import { keySlot } from '@tests/helpers/dock-slots'

const { answer, resolved, previous, leaves } = await vi.hoisted(async () => {
  const { shallowRef } = await import('vue')
  return {
    answer: shallowRef(null),
    resolved: shallowRef(null),
    previous: shallowRef(null),
    leaves: { held: false, seen: [], pending: [] }
  }
})

vi.mock('@/layout-context/context', async (importOriginal) => ({
  ...(await importOriginal()),
  useLayoutContext: () => ({ answer }),
  useDockGeometry: () => ({ geometry: { value: null }, previous })
}))

vi.mock('@/composables/dock/declarations', async (importOriginal) => ({
  ...(await importOriginal()),
  useResolvedDock: () => resolved
}))

vi.mock('@/composables/ui/keyboard', async () => {
  const m = await import('../../../helpers/keyboard-open-mock')
  return m.keyboardOpenMockModule
})

function leave(el, done) {
  leaves.seen.push({ el, box: el.getAttribute('data-dock-box') })
  if (leaves.held) return leaves.pending.push({ el, done })

  done()
}

vi.mock('@/utils/animations/dock-slide', () => ({
  dockSlideIn: (_el, done) => done(),
  dockSlideOut: leave
}))

vi.mock('@/utils/animations/fade', () => ({
  fadeEnter: (_el, done) => done(),
  fadeLeave: leave
}))

import Dock from '@/components/dock/dock.vue'
import BottomDock from '@/components/dock/bottom-dock.vue'
import SideDock from '@/components/dock/side-dock.vue'

let wrapper

function dockOf(overrides = {}) {
  return {
    back_key: false,
    bottom_dock: [],
    side_dock: { top: [], foot: [], phone: false },
    ...overrides
  }
}

async function mountDock(mode, dock) {
  answer.value = mode ? { layout_mode: mode } : null
  resolved.value = dock
  wrapper = shallowMount(Dock, { global: { stubs: { transition: false } } })
  await nextTick()

  return wrapper
}

const bottom = () => wrapper.findComponent(BottomDock)
const side = () => wrapper.findComponent(SideDock)

beforeEach(() => {
  setKeyboardOpen(false)
  previous.value = null
  leaves.held = false
  leaves.seen.length = 0
  leaves.pending.length = 0
})

afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
})

describe('Dock — bottom-dock mode', () => {
  test('shows the bottom dock with the resolved slots', async () => {
    const slots = [keySlot('a'), keySlot('b')]
    await mountDock('bottom-dock', dockOf({ bottom_dock: slots }))

    expect(bottom().exists()).toBe(true)
    expect(bottom().props('dock_slots')).toEqual(slots)
    expect(side().exists()).toBe(false)
  })

  test('hides the bottom dock while the keyboard is open', async () => {
    setKeyboardOpen(true)
    await mountDock('bottom-dock', dockOf({ bottom_dock: [keySlot('a')] }))

    expect(bottom().exists()).toBe(false)
  })

  test('brings the bottom dock back when the keyboard closes', async () => {
    setKeyboardOpen(true)
    await mountDock('bottom-dock', dockOf({ bottom_dock: [keySlot('a')] }))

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
    await mountDock('bottom-dock', dockOf({ bottom_dock: [keySlot('a')] }))

    resolved.value = dockOf({ bottom_dock: [] })
    await nextTick()

    expect(bottom().exists()).toBe(false)
  })
})

describe('Dock — side-dock mode', () => {
  test('shows the side dock with its back key and groups', async () => {
    const top = [keySlot('a')]
    const foot = [keySlot('b')]
    await mountDock('side-dock', dockOf({ back_key: true, side_dock: { top, foot, phone: true } }))

    expect(side().exists()).toBe(true)
    expect(side().props()).toEqual({ back_key: true, top, foot, phone: true })
    expect(bottom().exists()).toBe(false)
  })

  test('shows the side dock for a back key alone', async () => {
    await mountDock('side-dock', dockOf({ back_key: true }))

    expect(side().exists()).toBe(true)
  })

  test('shows the side dock for a single group without a back key', async () => {
    await mountDock('side-dock', dockOf({ side_dock: { top: [], foot: [keySlot('b')] } }))

    expect(side().exists()).toBe(true)
  })

  test('shows the side dock for the phone alone, with no keys and no back key', async () => {
    await mountDock('side-dock', dockOf({ side_dock: { top: [], foot: [], phone: true } }))

    expect(side().exists()).toBe(true)
    expect(side().props('phone')).toBe(true)
  })

  test('forwards the side-phone slot into the side dock phone slot', async () => {
    answer.value = { layout_mode: 'side-dock' }
    resolved.value = dockOf({ side_dock: { top: [], foot: [], phone: true } })
    wrapper = shallowMount(Dock, {
      global: { stubs: { transition: false, SideDock: false } },
      slots: { 'side-phone': '<span data-testid="phone-slot-content" />' }
    })
    await nextTick()

    expect(wrapper.find('[data-testid="phone-slot-content"]').exists()).toBe(true)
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
        bottom_dock: [keySlot('a')],
        side_dock: { top: [keySlot('b')], foot: [] }
      })
    )

    expect(bottom().exists()).toBe(false)
    expect(side().exists()).toBe(false)
  })

  test('renders no dock before the layout is measured', async () => {
    await mountDock(null, dockOf({ back_key: true, bottom_dock: [keySlot('a')] }))

    expect(bottom().exists()).toBe(false)
    expect(side().exists()).toBe(false)
  })
})

describe('Dock — leaving dock position', () => {
  const GEOMETRY = { box_top: 76 }

  test('a bottom dock leaving for side-dock mode is pinned to the previous box', async () => {
    previous.value = GEOMETRY
    await mountDock('bottom-dock', dockOf({ bottom_dock: [keySlot('a')] }))

    answer.value = { layout_mode: 'side-dock' }
    await nextTick()

    expect(leaves.seen.map((leaving) => leaving.box)).toEqual(['previous'])
  })

  test('a side dock leaving for bottom-dock mode is pinned to the previous box', async () => {
    previous.value = GEOMETRY
    await mountDock('side-dock', dockOf({ back_key: true }))

    answer.value = { layout_mode: 'bottom-dock' }
    await nextTick()

    expect(leaves.seen.map((leaving) => leaving.box)).toEqual(['previous'])
  })

  test('a dock leaving while its own mode is still current is not pinned', async () => {
    previous.value = GEOMETRY
    await mountDock('bottom-dock', dockOf({ bottom_dock: [keySlot('a')] }))

    resolved.value = dockOf({ bottom_dock: [] })
    await nextTick()

    expect(leaves.seen.map((leaving) => leaving.box)).toEqual([null])
  })

  test('a mode switch with no previous geometry leaves the dock unpinned', async () => {
    await mountDock('bottom-dock', dockOf({ bottom_dock: [keySlot('a')] }))

    answer.value = { layout_mode: 'side-dock' }
    await nextTick()

    expect(leaves.seen.map((leaving) => leaving.box)).toEqual([null])
  })

  test.each([
    ['bottom', 'bottom-dock', 'side-dock', BottomDock],
    ['side', 'side-dock', 'bottom-dock', SideDock]
  ])(
    'a %s dock re-entering during its held leave comes back unpinned',
    async (_name, own_mode, other_mode, Component) => {
      previous.value = GEOMETRY
      leaves.held = true
      await mountDock(own_mode, dockOf({ back_key: true, bottom_dock: [keySlot('a')] }))

      answer.value = { layout_mode: other_mode }
      await nextTick()
      const [leaving] = leaves.pending
      expect(leaving.el.getAttribute('data-dock-box')).toBe('previous')

      answer.value = { layout_mode: own_mode }
      await nextTick()

      const returned = wrapper.findComponent(Component).element
      expect(returned).not.toBe(leaving.el)
      expect(returned.hasAttribute('data-dock-box')).toBe(false)
    }
  )
})
