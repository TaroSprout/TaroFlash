import { describe, test, expect, vi } from 'vite-plus/test'
import { mount } from '@vue/test-utils'
import { defineComponent } from 'vue'
import { FINISH_ENGINE, useFinishWarmup } from '@/components/ui-kit/finish-layer'

function fakeEngine() {
  const release = vi.fn()

  return { release, hold: vi.fn(() => release) }
}

const Warm = defineComponent({
  setup() {
    useFinishWarmup(['foil', 'holo'])

    return () => null
  }
})

function mountWarm(engine) {
  const provide = engine ? { [FINISH_ENGINE]: engine } : {}

  return mount(Warm, { global: { provide } })
}

describe('useFinishWarmup', () => {
  test('holds the finishes on mount', () => {
    const engine = fakeEngine()

    mountWarm(engine)

    expect(engine.hold).toHaveBeenCalledWith(['foil', 'holo'])
    expect(engine.release).not.toHaveBeenCalled()
  })

  test('releases the hold on unmount', () => {
    const engine = fakeEngine()

    mountWarm(engine).unmount()

    expect(engine.release).toHaveBeenCalledTimes(1)
  })

  test('does nothing without a provided engine', () => {
    const wrapper = mountWarm(null)

    expect(() => wrapper.unmount()).not.toThrow()
  })
})
