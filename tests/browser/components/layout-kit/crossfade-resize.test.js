import { describe, test, expect, vi, afterEach, beforeEach } from 'vite-plus/test'
import { enableAutoUnmount, flushPromises } from '@vue/test-utils'
import { createTestingPinia } from '@pinia/testing'
import { h, nextTick, ref } from 'vue'
import { CrossfadeResize } from '@tests/support/components/layout-kit/crossfade-resize/crossfade-resize'
import { SlotProbe } from '@tests/support/components/ui-kit/slot-probe/slot-probe'

// ── GSAP mock ─────────────────────────────────────────────────────────────────
// onComplete must fire — <Transition :css="false"> threads `done` through it for
// the fade; if it never fires the transition hangs and after-enter never calls.

vi.mock('gsap', () => ({
  gsap: {
    to: vi.fn((_el, opts) => opts?.onComplete?.()),
    fromTo: mockFromTo,
    set: vi.fn()
  }
}))

const { mockFromTo, tweens } = vi.hoisted(() => {
  const tweens = []
  const mockFromTo = vi.fn((target, from, vars) => {
    const tween = {
      vars,
      finished: false,
      kill: vi.fn(() => {
        if (!tween.finished) vars.onInterrupt?.()
        tween.finished = true
      }),
      complete: () => {
        if (tween.finished) return
        tween.finished = true
        vars.onComplete?.()
      }
    }
    tweens.push(tween)
    return tween
  })
  return { mockFromTo, tweens }
})

const { mockReserveHeightTween } = vi.hoisted(() => ({
  mockReserveHeightTween: vi.fn()
}))

vi.mock('@/components/layout-kit/stage/height-budget', () => ({
  reserveHeightTween: mockReserveHeightTween
}))

// ── Helpers ───────────────────────────────────────────────────────────────────

const PANE_HEIGHT = { a: 40, b: 80, c: 120 }

// Mount CrossfadeResize directly with a reactive slot key. The slot function
// reads `slot_key` inside CrossfadeResize's own render effect, so when the ref
// changes CrossfadeResize itself re-renders and the Transition sees the key
// change — triggering before-leave / after-enter hooks. Each pane gets a
// distinct inline height so the wrapper's offsetHeight actually differs across
// a swap — otherwise `driveHeight`'s `from === target` shortcut never engages.
function crossfadeOptions(props = {}) {
  const slot_key = ref('a')

  const options = {
    props,
    slots: {
      default: () =>
        h(
          'div',
          {
            key: slot_key.value,
            'data-testid': `pane-${slot_key.value}`,
            style: { height: `${PANE_HEIGHT[slot_key.value]}px` }
          },
          slot_key.value
        )
    },
    attachTo: document.body,
    global: {
      plugins: [createTestingPinia({ createSpy: vi.fn })],
      stubs: { Transition: false, transition: false }
    }
  }

  return { options, slot_key }
}

enableAutoUnmount(afterEach)

beforeEach(() => {
  tweens.length = 0
  mockFromTo.mockClear()
  mockReserveHeightTween.mockReset()
  mockReserveHeightTween.mockImplementation(() => vi.fn())
})

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('CrossfadeResize', () => {
  test('renders root element with data-testid="crossfade-resize"', () => {
    const { options } = crossfadeOptions()
    const cr = CrossfadeResize.mount(options)
    expect(cr.root.exists()).toBe(true)
  })

  test('renders slotted content', () => {
    const { options } = crossfadeOptions()
    const cr = CrossfadeResize.mount(options)
    expect(SlotProbe.in(cr, 'pane-a').root.exists()).toBe(true)
  })

  test('emits swap-start when the slot content changes (before-leave)', async () => {
    const { options, slot_key } = crossfadeOptions()
    const cr = CrossfadeResize.mount(options)

    slot_key.value = 'b'
    await nextTick()
    await nextTick()

    expect(cr.emitted('swap-start')).toBeTruthy()
  })

  test('emits swap-end once the height drive settles (after-enter)', async () => {
    const { options, slot_key } = crossfadeOptions()
    const cr = CrossfadeResize.mount(options)

    slot_key.value = 'b'
    await nextTick()
    await nextTick()
    await flushPromises()

    expect(tweens).toHaveLength(1)
    tweens[0].complete()
    await flushPromises()
    await flushPromises()

    expect(cr.emitted('swap-end')).toBeTruthy()
  })

  // ── animateHeight prop ────────────────────────────────────────

  test('animateHeight defaults to true — drives the height via driveHeight (motion + reserveHeightTween), never a raw gsap.set snap', async () => {
    const { options, slot_key } = crossfadeOptions()
    CrossfadeResize.mount(options)

    slot_key.value = 'b'
    await nextTick()
    await nextTick()
    await flushPromises()

    expect(mockReserveHeightTween).toHaveBeenCalled()
    expect(mockFromTo).toHaveBeenCalled()

    tweens[0].complete()
    await flushPromises()
  })

  test('animateHeight=false snaps height via gsap.set instead of driving it', async () => {
    const { options, slot_key } = crossfadeOptions({ animateHeight: false })
    CrossfadeResize.mount(options)

    slot_key.value = 'b'
    await nextTick()
    await nextTick()
    await flushPromises()

    expect(mockFromTo).not.toHaveBeenCalled()
    expect(mockReserveHeightTween).not.toHaveBeenCalled()
  })

  // ── Cancellation ───────────────────────────────────────────────

  test('@enter-cancelled invokes the cancel returned from the height drive', async () => {
    const { options, slot_key } = crossfadeOptions()
    CrossfadeResize.mount(options)

    slot_key.value = 'b'
    await nextTick()
    await nextTick()

    // 'b' is still entering (its driveHeight settled promise hasn't resolved) —
    // swapping again interrupts it and Vue fires enter-cancelled for 'b'.
    slot_key.value = 'c'
    await nextTick()
    await nextTick()
    await flushPromises()

    expect(tweens[0].kill).toHaveBeenCalled()
  })

  test('an interrupted swap leaves no residual inline height/overflow on the wrapper', async () => {
    const { options, slot_key } = crossfadeOptions()
    const cr = CrossfadeResize.mount(options)
    const wrapper_el = cr.root.element

    slot_key.value = 'b'
    await nextTick()
    await nextTick()

    slot_key.value = 'c'
    await nextTick()
    await nextTick()
    await flushPromises()
    await flushPromises()

    expect(wrapper_el.style.height).toBe('')
    expect(wrapper_el.style.overflow).toBe('')
  })
})
