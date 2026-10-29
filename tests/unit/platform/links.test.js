import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'

const { mockBrowserOpen, runtime } = vi.hoisted(() => ({
  mockBrowserOpen: vi.fn(() => Promise.resolve()),
  runtime: { native: false }
}))

vi.mock('@capacitor/core', () => ({
  Capacitor: { isNativePlatform: () => runtime.native },
  registerPlugin: () => ({})
}))

vi.mock('@capacitor/browser', () => ({ Browser: { open: mockBrowserOpen } }))

async function loadLinks(native) {
  runtime.native = native
  vi.resetModules()
  return import('@/platform/links')
}

let original_open
let native_open
let add_listener
let anchors

function clickAnchor(href) {
  const anchor = document.createElement('a')
  anchor.setAttribute('href', href)
  anchor.dataset.testid = 'link-under-test'
  anchor.textContent = 'link'
  const seen = { prevented_before_page: null }
  anchor.addEventListener('click', (event) => {
    seen.prevented_before_page = event.defaultPrevented
    event.preventDefault()
  })
  document.body.appendChild(anchor)
  anchors.push(anchor)
  document.querySelector('[data-testid="link-under-test"]').click()
  return seen
}

beforeEach(() => {
  mockBrowserOpen.mockClear()
  anchors = []
  original_open = window.open
  native_open = vi.fn(() => null)
  window.open = native_open
  add_listener = vi.spyOn(document, 'addEventListener')
})

afterEach(() => {
  for (const [type, listener, options] of add_listener.mock.calls) {
    document.removeEventListener(type, listener, options)
  }
  add_listener.mockRestore()
  window.open = original_open
  anchors.forEach((anchor) => anchor.remove())
  runtime.native = false
})

describe('links on the web', () => {
  test('openExternal opens a new tab without an opener', async () => {
    const { openExternal } = await loadLinks(false)
    openExternal('https://example.com/terms')
    expect(native_open).toHaveBeenCalledWith(
      'https://example.com/terms',
      '_blank',
      'noopener,noreferrer'
    )
    expect(mockBrowserOpen).not.toHaveBeenCalled()
  })

  test('installExternalLinks leaves window.open and link clicks alone', async () => {
    const { installExternalLinks } = await loadLinks(false)
    installExternalLinks()

    expect(window.open).toBe(native_open)
    expect(add_listener).not.toHaveBeenCalled()
    const seen = clickAnchor('https://example.com/terms')
    expect(seen.prevented_before_page).toBe(false)
    expect(mockBrowserOpen).not.toHaveBeenCalled()
  })
})

describe('links in the app', () => {
  test('openExternal opens the in-app browser', async () => {
    const { openExternal } = await loadLinks(true)
    openExternal('https://example.com/terms')
    expect(mockBrowserOpen).toHaveBeenCalledWith({ url: 'https://example.com/terms' })
    expect(native_open).not.toHaveBeenCalled()
  })

  test('an external link click routes to the in-app browser', async () => {
    const { installExternalLinks } = await loadLinks(true)
    installExternalLinks()

    const seen = clickAnchor('https://example.com/privacy')

    expect(seen.prevented_before_page).toBe(true)
    expect(mockBrowserOpen).toHaveBeenCalledTimes(1)
    expect(mockBrowserOpen).toHaveBeenCalledWith({ url: 'https://example.com/privacy' })
  })

  test('a protocol-relative external link resolves to an absolute URL', async () => {
    const { installExternalLinks } = await loadLinks(true)
    installExternalLinks()

    clickAnchor('//example.com/help')

    expect(mockBrowserOpen).toHaveBeenCalledWith({
      url: `${window.location.protocol}//example.com/help`
    })
  })

  test('an internal link click stays in the web view', async () => {
    const { installExternalLinks } = await loadLinks(true)
    installExternalLinks()

    const seen = clickAnchor('/deck/42')

    expect(seen.prevented_before_page).toBe(false)
    expect(mockBrowserOpen).not.toHaveBeenCalled()
  })

  test('a non-http link click stays in the web view', async () => {
    const { installExternalLinks } = await loadLinks(true)
    installExternalLinks()

    const seen = clickAnchor('mailto:help@example.com')

    expect(seen.prevented_before_page).toBe(false)
    expect(mockBrowserOpen).not.toHaveBeenCalled()
  })

  test('a click already prevented is left alone', async () => {
    const { installExternalLinks } = await loadLinks(true)
    installExternalLinks()
    const preventFirst = (event) => event.preventDefault()
    window.addEventListener('click', preventFirst, true)

    try {
      clickAnchor('https://example.com/privacy')
    } finally {
      window.removeEventListener('click', preventFirst, true)
    }

    expect(mockBrowserOpen).not.toHaveBeenCalled()
  })

  test('window.open with an external URL routes to the in-app browser', async () => {
    const { installExternalLinks } = await loadLinks(true)
    installExternalLinks()

    const result = window.open('https://example.com/checkout', '_blank')

    expect(result).toBe(null)
    expect(mockBrowserOpen).toHaveBeenCalledWith({ url: 'https://example.com/checkout' })
    expect(native_open).not.toHaveBeenCalled()
  })

  test('window.open with an external URL object routes to the in-app browser', async () => {
    const { installExternalLinks } = await loadLinks(true)
    installExternalLinks()

    window.open(new URL('https://example.com/a?b=1'))

    expect(mockBrowserOpen).toHaveBeenCalledWith({ url: 'https://example.com/a?b=1' })
    expect(native_open).not.toHaveBeenCalled()
  })

  test('window.open with a protocol-relative URL opens it as absolute', async () => {
    const { installExternalLinks } = await loadLinks(true)
    installExternalLinks()

    window.open('//example.com/help')

    expect(mockBrowserOpen).toHaveBeenCalledWith({
      url: `${window.location.protocol}//example.com/help`
    })
  })

  test('window.open with a malformed URL passes to the original', async () => {
    const { installExternalLinks } = await loadLinks(true)
    installExternalLinks()

    window.open('http://[', '_blank')

    expect(native_open).toHaveBeenCalledWith('http://[', '_blank', undefined)
    expect(mockBrowserOpen).not.toHaveBeenCalled()
  })

  test('window.open with an internal URL passes to the original', async () => {
    const { installExternalLinks } = await loadLinks(true)
    installExternalLinks()

    window.open('/deck/42', 'deck', 'width=200')

    expect(native_open).toHaveBeenCalledWith('/deck/42', 'deck', 'width=200')
    expect(mockBrowserOpen).not.toHaveBeenCalled()
  })

  test('window.open with a non-http URL passes to the original', async () => {
    const { installExternalLinks } = await loadLinks(true)
    installExternalLinks()

    window.open('mailto:help@example.com', '_self')

    expect(native_open).toHaveBeenCalledWith('mailto:help@example.com', '_self', undefined)
    expect(mockBrowserOpen).not.toHaveBeenCalled()
  })

  test('window.open with no URL passes to the original', async () => {
    const { installExternalLinks } = await loadLinks(true)
    installExternalLinks()

    window.open()

    expect(native_open).toHaveBeenCalledWith(undefined, undefined, undefined)
    expect(mockBrowserOpen).not.toHaveBeenCalled()
  })
})
