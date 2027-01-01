import { beforeEach, describe, expect, test, vi } from 'vite-plus/test'

const { Style, Animation, StatusBar, platform } = vi.hoisted(() => ({
  Style: { Dark: 'DARK', Light: 'LIGHT', Default: 'DEFAULT' },
  Animation: { None: 'NONE' },
  StatusBar: {
    setStyle: vi.fn(() => Promise.resolve()),
    hide: vi.fn(() => Promise.resolve())
  },
  platform: { native: false }
}))

vi.mock('@capacitor/core', () => ({
  Capacitor: { isNativePlatform: () => platform.native },
  registerPlugin: vi.fn(() => ({}))
}))
vi.mock('@capacitor/status-bar', () => ({ Animation, StatusBar, Style }))

async function load(native) {
  platform.native = native
  vi.resetModules()
  return import('@/platform/status-bar')
}

beforeEach(() => {
  StatusBar.setStyle.mockClear()
  StatusBar.hide.mockClear()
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

describe('hideStatusBar', () => {
  test('does nothing on the web', async () => {
    const { hideStatusBar } = await load(false)

    hideStatusBar()

    expect(StatusBar.hide).not.toHaveBeenCalled()
  })

  test('hides it at once in the app', async () => {
    const { hideStatusBar } = await load(true)

    hideStatusBar()

    expect(StatusBar.hide.mock.calls).toEqual([[{ animation: 'NONE' }]])
  })
})
