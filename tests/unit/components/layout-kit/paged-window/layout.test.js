import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'

const PHONE = 'not all and (min-width: 640px)'
const DESKTOP = '(min-width: 1024px) and (pointer: fine)'

// ── Mocks ─────────────────────────────────────────────────────────────────────

vi.mock('@/composables/ui/media-query', () => ({
  useMediaQuery: vi.fn()
}))

// mediaRefs are created fresh each beforeEach via vi.resetModules + dynamic import.
let phoneRef
let desktopRef
let useWindowLayout
let useMediaQuery

beforeEach(async () => {
  vi.resetModules()
  vi.clearAllMocks()

  const { ref } = await import('vue')
  phoneRef = ref(false)
  desktopRef = ref(false)
  ;({ useWindowLayout } = await import('@/components/layout-kit/paged-window/layout'))
  ;({ useMediaQuery } = await import('@/composables/ui/media-query'))

  useMediaQuery.mockImplementation((query) => {
    if (query === DESKTOP) return desktopRef
    return phoneRef
  })
})

// ── layout_mode ───────────────────────────────────────────────────────────────

describe('useWindowLayout — layout_mode', () => {
  test('returns "tablet" when neither phone nor desktop query matches', () => {
    phoneRef.value = false
    desktopRef.value = false
    const { layout_mode } = useWindowLayout({ phone_query: PHONE, desktop_query: DESKTOP })
    expect(layout_mode.value).toBe('tablet')
  })

  test('returns "phone" when phone_query matches', () => {
    phoneRef.value = true
    desktopRef.value = false
    const { layout_mode } = useWindowLayout({ phone_query: PHONE, desktop_query: DESKTOP })
    expect(layout_mode.value).toBe('phone')
  })

  test('returns "desktop" when desktop_query matches and phone does not', () => {
    phoneRef.value = false
    desktopRef.value = true
    const { layout_mode } = useWindowLayout({ phone_query: PHONE, desktop_query: DESKTOP })
    expect(layout_mode.value).toBe('desktop')
  })

  test('phone wins over desktop when both queries match simultaneously', () => {
    phoneRef.value = true
    desktopRef.value = true
    const { layout_mode } = useWindowLayout({ phone_query: PHONE, desktop_query: DESKTOP })
    expect(layout_mode.value).toBe('phone')
  })

  test('never returns "desktop" when desktop_query is omitted', () => {
    phoneRef.value = false
    const { layout_mode } = useWindowLayout({ phone_query: PHONE })
    expect(layout_mode.value).not.toBe('desktop')
    expect(layout_mode.value).toBe('tablet')
  })

  test('never returns "desktop" when called with no options at all', () => {
    phoneRef.value = false
    const { layout_mode } = useWindowLayout()
    expect(layout_mode.value).not.toBe('desktop')
    expect(layout_mode.value).toBe('tablet')
  })

  test('layout_mode is reactive — updates when phone media ref changes', () => {
    phoneRef.value = false
    desktopRef.value = false
    const { layout_mode } = useWindowLayout({ phone_query: PHONE, desktop_query: DESKTOP })
    expect(layout_mode.value).toBe('tablet')

    phoneRef.value = true
    expect(layout_mode.value).toBe('phone')

    phoneRef.value = false
    expect(layout_mode.value).toBe('tablet')
  })

  test('layout_mode is reactive — updates when desktop media ref changes', () => {
    phoneRef.value = false
    desktopRef.value = false
    const { layout_mode } = useWindowLayout({ phone_query: PHONE, desktop_query: DESKTOP })
    expect(layout_mode.value).toBe('tablet')

    desktopRef.value = true
    expect(layout_mode.value).toBe('desktop')
  })
})

// ── window_px ─────────────────────────────────────────────────────────────────

describe('useWindowLayout — window_px formula', () => {
  test('returns "4.5rem" on tablet mode', () => {
    phoneRef.value = false
    desktopRef.value = false
    const { window_px } = useWindowLayout({ phone_query: PHONE, desktop_query: DESKTOP })
    expect(window_px.value).toBe('4.5rem')
  })

  test('returns "2rem" on phone mode', () => {
    phoneRef.value = true
    const { window_px } = useWindowLayout({ phone_query: PHONE, desktop_query: DESKTOP })
    expect(window_px.value).toBe('2rem')
  })

  test('returns "2rem" on desktop mode', () => {
    phoneRef.value = false
    desktopRef.value = true
    const { window_px } = useWindowLayout({ phone_query: PHONE, desktop_query: DESKTOP })
    expect(window_px.value).toBe('2rem')
  })

  test('window_px is reactive — switches from 4.5rem to 2rem when phone activates', () => {
    phoneRef.value = false
    desktopRef.value = false
    const { window_px } = useWindowLayout({ phone_query: PHONE, desktop_query: DESKTOP })
    expect(window_px.value).toBe('4.5rem')

    phoneRef.value = true
    expect(window_px.value).toBe('2rem')
  })
})

// ── useMatchMedia call patterns ───────────────────────────────────────────────

describe('useWindowLayout — defaults and query forwarding', () => {
  test('defaults phone_query to the exported PHONE_QUERY when not provided', async () => {
    const { PHONE_QUERY } = await import('@/components/layout-kit/paged-window/layout')
    useWindowLayout()
    expect(useMediaQuery).toHaveBeenCalledWith(PHONE_QUERY)
    expect(PHONE_QUERY).toBe('not all and (min-width: 832px)')
  })

  test('exports the desktop query as a raw media string', async () => {
    const { DESKTOP_QUERY } = await import('@/components/layout-kit/paged-window/layout')
    expect(DESKTOP_QUERY).toBe('(min-width: 1024px) and (pointer: fine)')
  })

  test('does not query desktop_query when it is omitted', () => {
    useWindowLayout({ phone_query: PHONE })
    const calls = useMediaQuery.mock.calls.map((c) => c[0])
    expect(calls).not.toContain(DESKTOP)
    expect(calls).toHaveLength(1)
  })

  test('queries both strings verbatim when both are provided', () => {
    useWindowLayout({ phone_query: PHONE, desktop_query: DESKTOP })
    const calls = useMediaQuery.mock.calls.map((c) => c[0])
    expect(calls).toContain(PHONE)
    expect(calls).toContain(DESKTOP)
  })
})
