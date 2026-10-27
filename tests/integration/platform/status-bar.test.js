import { beforeEach, describe, expect, test, vi } from 'vite-plus/test'

const { Style, StatusBar, platform } = vi.hoisted(() => ({
  Style: { Dark: 'DARK', Light: 'LIGHT', Default: 'DEFAULT' },
  StatusBar: { setStyle: vi.fn(() => Promise.resolve()) },
  platform: { native: false }
}))

vi.mock('@capacitor/core', () => ({
  Capacitor: { isNativePlatform: () => platform.native },
  registerPlugin: vi.fn(() => ({}))
}))
vi.mock('@capacitor/status-bar', () => ({ StatusBar, Style }))

let fresh = 0

async function load(native) {
  platform.native = native
  return import(/* @vite-ignore */ `/src/platform/status-bar.ts?fresh=${++fresh}`)
}

beforeEach(() => {
  StatusBar.setStyle.mockClear()
})

describe('setStatusBarText on the web', () => {
  test('does nothing', async () => {
    const { setStatusBarText } = await load(false)

    setStatusBarText('light')
    setStatusBarText('dark')

    expect(StatusBar.setStyle).not.toHaveBeenCalled()
  })
})

describe('setStatusBarText in the app', () => {
  test('light text sets Style.Dark', async () => {
    const { setStatusBarText } = await load(true)
    setStatusBarText('light')
    expect(StatusBar.setStyle.mock.calls).toEqual([[{ style: 'DARK' }]])
  })

  test('dark text sets Style.Light', async () => {
    const { setStatusBarText } = await load(true)
    setStatusBarText('dark')
    expect(StatusBar.setStyle.mock.calls).toEqual([[{ style: 'LIGHT' }]])
  })
})
