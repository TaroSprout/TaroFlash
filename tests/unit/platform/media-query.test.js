import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'

const setupMatchMedia = window.matchMedia

function createMockMql(matches = false) {
  const handlers = new Set()
  return {
    matches,
    addEventListener: vi.fn((_, cb) => handlers.add(cb)),
    removeEventListener: vi.fn((_, cb) => handlers.delete(cb)),
    _fire() {
      handlers.forEach((cb) => cb())
    }
  }
}

describe('useMatchMedia', () => {
  let useMatchMedia
  let useMediaQuery

  beforeEach(async () => {
    // Reset module cache so the internal query cache starts fresh each test.
    vi.resetModules()
    window.matchMedia = vi.fn(() => createMockMql(false))
    ;({ useMatchMedia, useMediaQuery } = await import('@/platform/media-query'))
  })

  function compiledFor(token) {
    useMatchMedia(token)
    return window.matchMedia.mock.lastCall[0]
  }

  describe('atom compilation', () => {
    test('coarse pointer', () => {
      expect(compiledFor('coarse')).toBe('(pointer: coarse)')
    })

    test('fine pointer', () => {
      expect(compiledFor('fine')).toBe('(pointer: fine)')
    })

    test('dark color scheme', () => {
      expect(compiledFor('dark')).toBe('(prefers-color-scheme: dark)')
    })

    test('light color scheme', () => {
      expect(compiledFor('light')).toBe('(prefers-color-scheme: light)')
    })

    test('reduced motion', () => {
      expect(compiledFor('reduced-motion')).toBe('(prefers-reduced-motion: reduce)')
    })

    test('height below uses the negated min-height form', () => {
      expect(compiledFor('h<sm')).toMatch(/^not all and \(min-height:/)
    })

    test('height steps compile to their pixel thresholds', () => {
      expect(compiledFor('h>=sm')).toBe('(min-height: 640px)')
      expect(compiledFor('h>=md')).toBe('(min-height: 832px)')
    })

    test('tolerates surrounding whitespace', () => {
      expect(compiledFor('  coarse  ')).toBe('(pointer: coarse)')
    })
  })

  describe('combinators', () => {
    test('`|` comma-joins each atom as a standalone OR clause', () => {
      const q = compiledFor('h<sm | coarse')
      expect(q.split(', ')).toHaveLength(2)
      expect(q).toContain('not all and (min-height:')
      expect(q).toContain('(pointer: coarse)')
    })

    test('`&` joins atoms into one conjunction clause', () => {
      const q = compiledFor('h>=md & fine')
      expect(q).toContain(' and ')
      expect(q).toContain('(min-height:')
      expect(q).toContain('(pointer: fine)')
      expect(q).not.toContain(',')
    })

    test('whitespace around the combinator is optional', () => {
      expect(compiledFor('h<sm|coarse')).toBe(compiledFor('h<sm | coarse'))
    })
  })

  describe('reactivity', () => {
    test('seeds the ref from matchMedia.matches', () => {
      window.matchMedia = vi.fn(() => createMockMql(true))
      expect(useMatchMedia('dark').value).toBe(true)
    })

    test('updates when the media query change event fires', () => {
      const mql = createMockMql(false)
      window.matchMedia = vi.fn(() => mql)
      const result = useMatchMedia('dark')
      expect(result.value).toBe(false)

      mql.matches = true
      mql._fire()
      expect(result.value).toBe(true)
    })

    test('never removes its listener — the cache is app-lifetime', () => {
      const mql = createMockMql(false)
      window.matchMedia = vi.fn(() => mql)
      useMatchMedia('dark')
      expect(mql.removeEventListener).not.toHaveBeenCalled()
    })
  })

  describe('caching', () => {
    test('same token returns the same ref and queries matchMedia once', () => {
      const a = useMatchMedia('h<sm | coarse')
      const b = useMatchMedia('h<sm | coarse')
      expect(a).toBe(b)
      expect(window.matchMedia).toHaveBeenCalledTimes(1)
    })

    test('tokens that compile to the same query dedupe', () => {
      const a = useMatchMedia('coarse')
      const b = useMatchMedia(' coarse ')
      expect(a).toBe(b)
      expect(window.matchMedia).toHaveBeenCalledTimes(1)
    })

    test('different queries get separate refs', () => {
      const a = useMatchMedia('dark')
      const b = useMatchMedia('light')
      expect(a).not.toBe(b)
    })
  })

  describe('invalid queries throw', () => {
    test('mixing `&` and `|`', () => {
      expect(() => useMatchMedia('h<sm & fine | coarse')).toThrow(/mix/)
    })

    test.each(['w>=md', 'w<md', 'w>=lg', 'w<mlg', 'w>=mxl', 'w<sm'])(
      'width atom %s is no longer a media atom',
      (atom) => {
        expect(() => useMatchMedia(atom)).toThrow(/unknown atom/)
        expect(() => useMatchMedia(`${atom} | coarse`)).toThrow(/unknown atom/)
        expect(() => useMatchMedia(`${atom} & fine`)).toThrow(/unknown atom/)
      }
    )

    test('unknown atom', () => {
      expect(() => useMatchMedia('w<<md')).toThrow(/unknown atom/)
      expect(() => useMatchMedia('tablet')).toThrow(/unknown atom/)
    })

    test('a `<` atom under `&` (would need max-* support)', () => {
      expect(() => useMatchMedia('h<md & fine')).toThrow(/"<" atoms/)
    })
  })

  describe('useMediaQuery', () => {
    test('passes the raw media string to matchMedia without compiling it', () => {
      useMediaQuery('not all and (min-width: 640px)')

      expect(window.matchMedia).toHaveBeenCalledWith('not all and (min-width: 640px)')
    })

    test('seeds from matchMedia.matches and follows its change event', () => {
      const mql = createMockMql(true)
      window.matchMedia = vi.fn(() => mql)

      const result = useMediaQuery('not all and (min-width: 640px)')

      expect(result.value).toBe(true)
      mql.matches = false
      mql._fire()
      expect(result.value).toBe(false)
    })

    test('the same media string returns the same ref', () => {
      const a = useMediaQuery('(min-width: 1px)')
      const b = useMediaQuery('(min-width: 1px)')

      expect(a).toBe(b)
      expect(window.matchMedia).toHaveBeenCalledTimes(1)
    })
  })
})

describe('watchMedia', () => {
  let watchMedia
  let frames

  beforeEach(async () => {
    vi.resetModules()
    window.matchMedia = setupMatchMedia
    global.__matchMedia.matches = false
    global.__matchMedia.listeners.length = 0
    frames = []
    vi.stubGlobal('requestAnimationFrame', (cb) => frames.push(cb))
    vi.stubGlobal('cancelAnimationFrame', vi.fn())
    ;({ watchMedia } = await import('@/platform/media-query'))
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  function flip(matches) {
    global.__matchMedia.matches = matches
    global.__matchMedia.listeners.forEach((listener) => listener())
  }

  test('reports the current match', () => {
    global.__matchMedia.matches = true

    expect(watchMedia('reduced-motion', vi.fn()).matches()).toBe(true)
  })

  test('calls back when the preference flips', () => {
    const onChange = vi.fn()
    const watched = watchMedia('reduced-motion', onChange)

    flip(true)

    expect(onChange).toHaveBeenCalledWith(true)
    expect(watched.matches()).toBe(true)
  })

  test('stays quiet on a change event that leaves the match unchanged', () => {
    const onChange = vi.fn()
    watchMedia('reduced-motion', onChange)

    flip(false)

    expect(onChange).not.toHaveBeenCalled()
  })

  test('re-checks the match a frame after it starts watching', () => {
    const onChange = vi.fn()
    watchMedia('reduced-motion', onChange)
    global.__matchMedia.matches = true

    frames.forEach((frame) => frame())

    expect(onChange).toHaveBeenCalledWith(true)
  })

  test('stop detaches the listener and cancels the re-check', () => {
    const mql = createMockMql(false)
    window.matchMedia = vi.fn(() => mql)
    const onChange = vi.fn()
    const watched = watchMedia('reduced-motion', onChange)

    watched.stop()
    mql.matches = true
    mql._fire()

    expect(window.matchMedia).toHaveBeenCalledWith('(prefers-reduced-motion: reduce)')
    expect(cancelAnimationFrame).toHaveBeenCalled()
    expect(onChange).not.toHaveBeenCalled()
  })
})
