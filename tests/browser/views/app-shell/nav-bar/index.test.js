import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { shallowMount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { page } from 'vite-plus/test/browser/context'
import NavBar from '@/views/app-shell/nav-bar/index.vue'
import BackKey from '@/components/dock/back-key.vue'
import UiIcon from '@/components/ui-kit/icon.vue'
import '@/styles/main.css'
import { testidEl } from '@tests/helpers/testid-el'

const { mockSetStatusBarText, answer, resolved, route } = await vi.hoisted(async () => {
  const { shallowRef, reactive } = await import('vue')
  return {
    mockSetStatusBarText: vi.fn(),
    answer: shallowRef(null),
    resolved: shallowRef({ back_key: false, bottom_dock: [], side_dock: null }),
    route: reactive({ name: 'deck' })
  }
})

vi.mock('@/platform/status-bar', () => ({ setStatusBarText: mockSetStatusBarText }))

vi.mock('vue-router', () => ({ useRoute: () => route, useRouter: () => ({}) }))

vi.mock('@/layout-context/context', async (importOriginal) => ({
  ...(await importOriginal()),
  useLayoutContext: () => ({ answer })
}))

vi.mock('@/composables/dock/declarations', async (importOriginal) => ({
  ...(await importOriginal()),
  useResolvedDock: () => resolved
}))

let wrapper
let host

function setMode(mode) {
  answer.value = mode ? { layout_mode: mode } : null
}

function mountNavBar(frame_attrs = {}) {
  host = document.createElement('div')
  host.className = 'layout-frame'
  Object.entries(frame_attrs).forEach(([name, value]) => host.setAttribute(name, value))
  document.body.appendChild(host)
  wrapper = shallowMount(NavBar, { attachTo: host })

  return wrapper
}

const backKey = () => wrapper.findComponent(BackKey)
const lockup = () => wrapper.get('[data-testid="nav-bar__logo-lockup"]').element
const barWidth = () => testidEl(wrapper, 'nav-bar').element.getBoundingClientRect().width
const contentCentre = (content_start, lane_clear) => (content_start + barWidth() - lane_clear) / 2

beforeEach(() => {
  setMode(null)
  route.name = 'deck'
  resolved.value = { back_key: false, bottom_dock: [], side_dock: null }
})

afterEach(async () => {
  wrapper?.unmount()
  wrapper = undefined
  host?.remove()
  host = undefined
  document.documentElement.style.removeProperty('--nav-height')
  mockSetStatusBarText.mockClear()
  await page.viewport(414, 896)
})

describe('NavBar — header', () => {
  test('is exactly --header-height tall', () => {
    mountNavBar()
    host.style.setProperty('--header-height', '97px')

    const nav = wrapper.get('[data-testid="nav-bar-container"]').element

    expect(nav.getBoundingClientRect().height).toBe(97)
  })

  test('does not publish --nav-height', () => {
    mountNavBar()

    expect(document.documentElement.style.getPropertyValue('--nav-height')).toBe('')
  })

  test('renders the logo icon and no wordmark', () => {
    mountNavBar()

    expect(wrapper.findComponent(UiIcon).exists()).toBe(true)
    expect(wrapper.find('[data-testid="nav-bar__wordmark"]').exists()).toBe(false)
  })

  test('insets its row from the frame content edges', () => {
    mountNavBar()
    host.style.setProperty('--content-start', '21px')
    host.style.setProperty('--content-end', '34px')

    const style = getComputedStyle(wrapper.get('[data-testid="nav-bar"]').element)

    expect(style.paddingLeft).toBe('21px')
    expect(style.paddingRight).toBe('34px')
  })

  test('is not capped to a content max width', () => {
    mountNavBar()
    host.style.setProperty('--content-max', '300px')

    const style = getComputedStyle(wrapper.get('[data-testid="nav-bar"]').element)

    expect(style.maxWidth).toBe('none')
  })
})

describe('NavBar — back key visibility', () => {
  test('bottom-dock mode shows it when the resolved dock asks for it', async () => {
    setMode('bottom-dock')
    resolved.value = { ...resolved.value, back_key: true }
    mountNavBar()

    expect(backKey().exists()).toBe(true)
  })

  test('bottom-dock mode hides it when the resolved dock does not ask for it, even off the dashboard', () => {
    setMode('bottom-dock')
    route.name = 'deck'
    mountNavBar()

    expect(backKey().exists()).toBe(false)
  })

  test('bottom-dock mode follows the resolved dock as it changes', async () => {
    setMode('bottom-dock')
    mountNavBar()

    resolved.value = { ...resolved.value, back_key: true }
    await nextTick()

    expect(backKey().exists()).toBe(true)
  })

  test('bottom-dock mode uses the faceless look', () => {
    setMode('bottom-dock')
    resolved.value = { ...resolved.value, back_key: true }
    mountNavBar()

    expect(backKey().props('look')).toBe('faceless')
  })

  test('side-dock mode never shows it, even when the resolved dock asks for it', () => {
    setMode('side-dock')
    resolved.value = { ...resolved.value, back_key: true }
    mountNavBar()

    expect(backKey().exists()).toBe(false)
  })

  test('desktop mode shows it off the dashboard, ignoring the resolved dock', () => {
    setMode('desktop')
    route.name = 'deck'
    mountNavBar()

    expect(backKey().exists()).toBe(true)
    expect(backKey().props('look')).toBe('inverted')
  })

  test('desktop mode hides it on the dashboard', () => {
    setMode('desktop')
    route.name = 'dashboard'
    resolved.value = { ...resolved.value, back_key: true }
    mountNavBar()

    expect(backKey().exists()).toBe(false)
  })

  test('with no layout mode it shows off the dashboard and hides on it', async () => {
    mountNavBar()

    expect(backKey().exists()).toBe(true)

    route.name = 'dashboard'
    await nextTick()

    expect(backKey().exists()).toBe(false)
  })
})

describe('NavBar — logo placement', () => {
  test('bottom-dock mode centres the logo over the bar', () => {
    setMode('bottom-dock')
    mountNavBar({ 'data-layout-mode': 'bottom-dock' })

    const bar_width = wrapper.element.getBoundingClientRect().width

    expect(getComputedStyle(lockup()).position).toBe('absolute')
    expect(parseFloat(getComputedStyle(lockup()).left)).toBeCloseTo(bar_width / 2, 0)
  })

  test('an OS dock lane leaves the logo in the row', () => {
    setMode('side-dock')
    mountNavBar({ 'data-layout-mode': 'side-dock', 'data-dock-lane': 'os' })

    expect(getComputedStyle(lockup()).position).toBe('static')
  })

  test.each([
    ['with', { 'data-top-status-bar': 'true' }],
    ['without', {}]
  ])(
    'an app dock lane %s a top status bar centres the logo on the content area',
    (_label, extra) => {
      setMode('side-dock')
      mountNavBar({ 'data-layout-mode': 'side-dock', 'data-dock-lane': 'app', ...extra })
      host.style.setProperty('--content-start', '40px')
      host.style.setProperty('--dock-lane-clear', '100px')

      expect(getComputedStyle(lockup()).position).toBe('absolute')
      expect(parseFloat(getComputedStyle(lockup()).left)).toBeCloseTo(contentCentre(40, 100), 0)
    }
  )

  test('an app dock lane with no inset on either side centres the logo across the header', () => {
    setMode('side-dock')
    mountNavBar({ 'data-layout-mode': 'side-dock', 'data-dock-lane': 'app' })
    host.style.setProperty('--content-start', '0px')
    host.style.setProperty('--dock-lane-clear', '0px')

    expect(parseFloat(getComputedStyle(lockup()).left)).toBeCloseTo(barWidth() / 2, 0)
  })

  test('bottom-dock mode ignores the content inset and dock lane clearance', () => {
    setMode('bottom-dock')
    mountNavBar({ 'data-layout-mode': 'bottom-dock' })
    host.style.setProperty('--content-start', '40px')
    host.style.setProperty('--dock-lane-clear', '100px')

    expect(parseFloat(getComputedStyle(lockup()).left)).toBeCloseTo(barWidth() / 2, 0)
  })

  test('a top-left camera does not move the logo off the bottom dock centre', () => {
    setMode('bottom-dock')
    mountNavBar({ 'data-layout-mode': 'bottom-dock' })
    const plain = getComputedStyle(lockup())
    const expected = { left: plain.left, translate: plain.translate }
    wrapper.unmount()
    host.remove()

    mountNavBar({ 'data-layout-mode': 'bottom-dock', 'data-camera-corner': 'top-left' })
    const style = getComputedStyle(lockup())

    expect(style.left).toBe(expected.left)
    expect(style.translate).toBe(expected.translate)
  })

  test('a top-left camera under an app dock lane keeps the logo centred on the content area', () => {
    setMode('side-dock')
    mountNavBar({
      'data-layout-mode': 'side-dock',
      'data-dock-lane': 'app',
      'data-top-status-bar': 'true',
      'data-camera-corner': 'top-left'
    })
    host.style.setProperty('--content-start', '40px')
    host.style.setProperty('--dock-lane-clear', '100px')

    expect(parseFloat(getComputedStyle(lockup()).left)).toBeCloseTo(contentCentre(40, 100), 0)
  })

  test('a top-left camera under an OS dock lane leaves the logo static in the row', () => {
    setMode('side-dock')
    mountNavBar({
      'data-layout-mode': 'side-dock',
      'data-dock-lane': 'os',
      'data-camera-corner': 'top-left'
    })

    expect(getComputedStyle(lockup()).position).toBe('static')
    expect(getComputedStyle(lockup()).translate).toBe('none')
  })

  test('desktop mode leaves the logo in the row', () => {
    setMode('desktop')
    mountNavBar({ 'data-layout-mode': 'desktop' })

    expect(getComputedStyle(lockup()).position).toBe('static')
  })

  test.each([375, 1280])(
    'without a layout mode the logo stays static in the row at %ipx wide',
    async (width) => {
      await page.viewport(width, 900)
      mountNavBar()

      expect(getComputedStyle(lockup()).position).toBe('static')
    }
  )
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
