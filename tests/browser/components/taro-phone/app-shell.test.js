import { describe, test, expect, vi, afterEach } from 'vite-plus/test'
import { flushPromises } from '@vue/test-utils'
import { createGsapTimelineMock, motionStoreStub } from '@tests/fixtures/motion'
import { AppShell } from '@tests/support/components/taro-phone/app-shell/app-shell.js'

const { coarseRef } = vi.hoisted(() => ({ coarseRef: { value: false } }))

vi.mock('@/platform/media-query', () => ({
  useMatchMedia: () => coarseRef
}))

vi.mock('gsap', () => {
  const m = createGsapTimelineMock() // app-shell's staged tap drives this timeline; resolve synchronously so staged peak/done promises settle without real frames
  return {
    gsap: {
      timeline: m.timeline,
      to: m.to,
      isTweening: m.isTweening,
      set: m.set,
      context: m.context,
      globalTimeline: m.globalTimeline
    }
  }
})

vi.mock('@/stores/motion', () => ({ useMotionStore: () => motionStoreStub() }))

function makeWrapper(props = {}) {
  return AppShell.mount({ props: { title: 'Settings', ...props } })
}

describe('AppShell', () => {
  test('renders the title as the visible label', () => {
    const shell = makeWrapper()
    expect(shell.title.text()).toBe('Settings')
  })

  test('renders the phone-app trigger', () => {
    const shell = makeWrapper()
    expect(shell.button.exists()).toBe(true)
  })

  test('emits press when clicked (fine pointer fires the action immediately)', async () => {
    const shell = makeWrapper()
    await shell.button.trigger('click')
    expect(shell.emitted('press')).toHaveLength(1)
  })
})

describe('AppShell — coarse pointer burst', () => {
  afterEach(() => {
    coarseRef.value = false
  })

  test('spawns a burst on tap and clears it once the burst animation finishes', async () => {
    coarseRef.value = true
    const shell = makeWrapper()

    await shell.button.trigger('click')
    await flushPromises()
    expect(shell.burst.exists()).toBe(true)
    expect(shell.emitted('press')).toHaveLength(1)

    await shell.burst.trigger('animationend')
    expect(shell.burst.exists()).toBe(false)
  })
})
