import { describe, test, expect, vi, afterEach } from 'vite-plus/test'
import { shallowMount } from '@vue/test-utils'
import { page } from 'vite-plus/test/browser/context'
import NavBar from '@/views/app-shell/nav-bar/index.vue'
import UiIcon from '@/components/ui-kit/icon.vue'
import '@/styles/main.css'

const { mockSetStatusBarText } = vi.hoisted(() => ({ mockSetStatusBarText: vi.fn() }))

vi.mock('@/platform/status-bar', () => ({ setStatusBarText: mockSetStatusBarText }))

// ── Helpers ───────────────────────────────────────────────────────────────────

let wrapper
let host
let restore_client_height

function mountNavBar() {
  wrapper = shallowMount(NavBar)
  return wrapper
}

// The onMounted handler reads the real `<nav>` element's clientHeight, which
// depends on layout this environment doesn't produce (Tailwind isn't compiled
// here — see scroll-region/index.test.js). Stubbing the getter lets the tests
// pin a concrete box height instead of asserting on an unstyled 0.
function stubClientHeight(px) {
  const descriptor = Object.getOwnPropertyDescriptor(Element.prototype, 'clientHeight')
  Object.defineProperty(Element.prototype, 'clientHeight', {
    configurable: true,
    get: () => px
  })
  // Restored from afterEach rather than inline at the end of each test, so a
  // failing assertion can't leak the stub into every test that follows.
  restore_client_height = () => Object.defineProperty(Element.prototype, 'clientHeight', descriptor)
}

afterEach(async () => {
  restore_client_height?.()
  restore_client_height = undefined
  wrapper?.unmount()
  wrapper = undefined
  host?.remove()
  host = undefined
  document.documentElement.style.removeProperty('--nav-height')
  mockSetStatusBarText.mockClear()
  await page.viewport(414, 896)
})

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('NavBar — logo lockup responsive classes', () => {
  test('the logo icon carries both the mobile height and the desktop height class', () => {
    mountNavBar()

    const icon = wrapper.findComponent(UiIcon)

    expect(icon.exists()).toBe(true)
    expect(icon.classes()).toContain('h-8')
    expect(icon.classes()).toContain('sm:h-9')
  })

  test('the wordmark carries both the mobile text size and the desktop text size class', () => {
    mountNavBar()

    const lockup = wrapper.find('[data-testid="nav-bar__logo-lockup"]')

    expect(lockup.classes()).toContain('text-3xl')
    expect(lockup.classes()).toContain('sm:text-4xl')
  })

  test('the lockup row carries min-h-9 to hold the line box across breakpoints', () => {
    mountNavBar()

    const lockup = wrapper.find('[data-testid="nav-bar__logo-lockup"]')

    expect(lockup.exists()).toBe(true)
    expect(lockup.classes()).toContain('min-h-9')
  })
})

describe('NavBar — frame content region', () => {
  test('pads its sides by the frame content padding and caps its width at the content max', () => {
    host = document.createElement('div')
    host.style.setProperty('--content-padding', '21px')
    host.style.setProperty('--content-max', '900px')
    document.body.appendChild(host)
    wrapper = shallowMount(NavBar, { attachTo: host })

    const style = getComputedStyle(wrapper.find('[data-testid="nav-bar"]').element)

    expect(style.paddingLeft).toBe('21px')
    expect(style.paddingRight).toBe('21px')
    expect(style.maxWidth).toBe('900px')
  })
})

describe('NavBar — logo lockup visibility (feat/mobile-header-collapse)', () => {
  // getComputedStyle only resolves a real value once the element is connected
  // to the document — the other describes in this file never need that, so
  // this stays a local helper rather than changing mountNavBar for everyone.
  function mountNavBarAttached() {
    wrapper = shallowMount(NavBar, { attachTo: document.body })
    return wrapper
  }

  test('the lockup renders below sm (only the wordmark text hides, not the whole lockup)', async () => {
    await page.viewport(375, 812)
    mountNavBarAttached()

    const lockup = wrapper.find('[data-testid="nav-bar__logo-lockup"]')

    expect(getComputedStyle(lockup.element).display).not.toBe('none')
  })

  test('the lockup renders from sm and up too', async () => {
    await page.viewport(1280, 900)
    mountNavBarAttached()

    const lockup = wrapper.find('[data-testid="nav-bar__logo-lockup"]')

    expect(getComputedStyle(lockup.element).display).not.toBe('none')
  })

  test('the logo icon renders below sm', async () => {
    await page.viewport(375, 812)
    mountNavBarAttached()

    expect(wrapper.findComponent(UiIcon).exists()).toBe(true)
  })

  test('the logo icon renders from sm and up', async () => {
    await page.viewport(1280, 900)
    mountNavBarAttached()

    expect(wrapper.findComponent(UiIcon).exists()).toBe(true)
  })

  test('the wordmark text is hidden below sm', async () => {
    await page.viewport(375, 812)
    mountNavBarAttached()

    const wordmark = wrapper.find('[data-testid="nav-bar__wordmark"]')

    expect(getComputedStyle(wordmark.element).display).toBe('none')
  })

  test('the wordmark text shows from sm and up', async () => {
    await page.viewport(1280, 900)
    mountNavBarAttached()

    const wordmark = wrapper.find('[data-testid="nav-bar__wordmark"]')

    expect(getComputedStyle(wordmark.element).display).not.toBe('none')
  })

  test('the lockup is absolutely centered below sm', async () => {
    await page.viewport(375, 812)
    mountNavBarAttached()

    const lockup = wrapper.find('[data-testid="nav-bar__logo-lockup"]')

    expect(getComputedStyle(lockup.element).position).toBe('absolute')
  })

  test('the lockup sits in static flow from sm and up', async () => {
    await page.viewport(1280, 900)
    mountNavBarAttached()

    const lockup = wrapper.find('[data-testid="nav-bar__logo-lockup"]')

    expect(getComputedStyle(lockup.element).position).not.toBe('absolute')
  })
})

describe('NavBar — --nav-height stays constant across breakpoints', () => {
  test('publishes --nav-height as clientHeight + 24px at a mobile viewport', async () => {
    await page.viewport(375, 812)
    stubClientHeight(60)

    mountNavBar()

    expect(document.documentElement.style.getPropertyValue('--nav-height')).toBe('84px')
  })

  test('publishes the same --nav-height for the same row height at a desktop viewport', async () => {
    await page.viewport(1280, 900)
    stubClientHeight(60)

    mountNavBar()

    expect(document.documentElement.style.getPropertyValue('--nav-height')).toBe('84px')
  })
})

describe('NavBar — --nav-height follows the bar', () => {
  const box = { height: 60 }

  function stubLiveClientHeight() {
    const descriptor = Object.getOwnPropertyDescriptor(Element.prototype, 'clientHeight')
    Object.defineProperty(Element.prototype, 'clientHeight', {
      configurable: true,
      get: () => box.height
    })
    restore_client_height = () =>
      Object.defineProperty(Element.prototype, 'clientHeight', descriptor)
  }

  function nextFrames() {
    return new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
  }

  test('re-publishes --nav-height when the bar resizes after mount', async () => {
    box.height = 60
    stubLiveClientHeight()
    wrapper = shallowMount(NavBar, { attachTo: document.body })
    expect(document.documentElement.style.getPropertyValue('--nav-height')).toBe('84px')

    box.height = 100
    wrapper.find('[data-testid="nav-bar-container"]').element.style.height = '200px'

    await expect
      .poll(() => document.documentElement.style.getPropertyValue('--nav-height'))
      .toBe('124px')
  })

  test('stops re-publishing once unmounted', async () => {
    box.height = 60
    stubLiveClientHeight()
    wrapper = shallowMount(NavBar, { attachTo: document.body })
    const nav = wrapper.find('[data-testid="nav-bar-container"]').element
    await nextFrames()
    wrapper.unmount()
    wrapper = undefined
    document.body.appendChild(nav)

    box.height = 100
    nav.style.height = '200px'
    await nextFrames()
    nav.remove()

    expect(document.documentElement.style.getPropertyValue('--nav-height')).toBe('84px')
  })
})

describe('NavBar — app chrome', () => {
  test('claims light status bar text over the accent bar', () => {
    mountNavBar()

    expect(mockSetStatusBarText).toHaveBeenCalledExactlyOnceWith('light')
  })

  test('renders the overscroll fill above the bar, hidden from assistive tech', () => {
    mountNavBar()

    expect(wrapper.find('[data-testid="nav-bar__overscroll-fill"]').attributes('aria-hidden')).toBe(
      'true'
    )
  })
})
