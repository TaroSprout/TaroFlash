import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'

const runtime = vi.hoisted(() => ({ native: false }))
let loads = 0

vi.mock('@capacitor/core', () => ({
  Capacitor: { isNativePlatform: () => runtime.native },
  registerPlugin: () => ({})
}))

async function loadHaptics(native) {
  runtime.native = native
  return import(/* @vite-ignore */ `/src/platform/haptics.ts?case=${++loads}`)
}

describe('tap', () => {
  let vibrate

  beforeEach(() => {
    vibrate = vi.fn(() => true)
    Object.defineProperty(navigator, 'vibrate', {
      value: vibrate,
      configurable: true,
      writable: true
    })
  })

  afterEach(() => {
    delete navigator.vibrate
    runtime.native = false
  })

  test('web vibrates for 10ms', async () => {
    const { tap } = await loadHaptics(false)
    tap()
    expect(vibrate).toHaveBeenCalledTimes(1)
    expect(vibrate).toHaveBeenCalledWith(10)
  })

  test('app does not vibrate', async () => {
    const { tap } = await loadHaptics(true)
    tap()
    expect(vibrate).not.toHaveBeenCalled()
  })
})
