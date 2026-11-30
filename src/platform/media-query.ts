import { ref, type Ref } from 'vue'

export type HeightStep = 'sm' | 'md'

const HEIGHT_STEPS: Record<HeightStep, string> = {
  sm: '640px',
  md: '832px'
}

const POINTER = {
  coarse: '(pointer: coarse)',
  fine: '(pointer: fine)'
} as const

const COLOR_SCHEME = {
  dark: '(prefers-color-scheme: dark)',
  light: '(prefers-color-scheme: light)'
} as const

const MOTION = {
  'reduced-motion': '(prefers-reduced-motion: reduce)'
} as const

type DimensionAtom = { below: boolean; length: string }
type FeatureAtom = { feature: string }
type Atom = DimensionAtom | FeatureAtom

const DIMENSION = /^h(>=|<)(sm|md)$/

function isDimension(atom: Atom): atom is DimensionAtom {
  return 'length' in atom
}

/** Parse one atom (`h<sm`, `fine`, `dark`) into its structured form. */
function parseAtom(token: string): Atom {
  const dimension = DIMENSION.exec(token)

  if (dimension) {
    const [, comparison, step] = dimension
    return { below: comparison === '<', length: HEIGHT_STEPS[step as HeightStep] }
  }

  if (token in POINTER) return { feature: POINTER[token as keyof typeof POINTER] }
  if (token in COLOR_SCHEME) return { feature: COLOR_SCHEME[token as keyof typeof COLOR_SCHEME] }
  if (token in MOTION) return { feature: MOTION[token as keyof typeof MOTION] }

  throw new Error(`useMatchMedia: unknown atom "${token}"`)
}

/**
 * Writes a "below this height" as a negated minimum, never as `max-width` — the
 * negated form is the one every Safari version gets right.
 */
function orClause(atom: Atom): string {
  if (!isDimension(atom)) return atom.feature

  const feature = `(min-height: ${atom.length})`
  return atom.below ? `not all and ${feature}` : feature
}

/**
 * Refuses a "below" atom here: its compiled form carries its own negation, which
 * inside an `and` list would flip every other condition too, not just itself.
 */
function andFeature(atom: Atom): string {
  if (!isDimension(atom)) return atom.feature
  if (atom.below) {
    throw new Error('useMatchMedia: "<" atoms are only valid with "|", not "&"')
  }

  return `(min-height: ${atom.length})`
}

/** Compile a token query into a single CSS media-query string. */
function compile(query: string): string {
  const trimmed = query.trim()
  const has_and = trimmed.includes('&')
  const has_or = trimmed.includes('|')

  if (has_and && has_or) {
    throw new Error(`useMatchMedia: cannot mix "&" and "|" in one query ("${query}")`)
  }
  if (has_or) {
    return trimmed
      .split('|')
      .map((t) => orClause(parseAtom(t.trim())))
      .join(', ')
  }
  if (has_and) {
    return trimmed
      .split('&')
      .map((t) => andFeature(parseAtom(t.trim())))
      .join(' and ')
  }

  return orClause(parseAtom(trimmed))
}

// App-lifetime, keyed by compiled query — one shared listener, no refcount or teardown.
const cache = new Map<string, Ref<boolean>>()

export type MediaWatch = { matches: () => boolean; stop: () => void }

function watchCompiled(media: string, onChange: (matches: boolean) => void): MediaWatch {
  const mq = window.matchMedia(media)
  let last = mq.matches

  function sync() {
    if (mq.matches === last) return

    last = mq.matches
    onChange(last)
  }

  mq.addEventListener('change', sync)

  // iOS Safari's viewport is still settling on first script, so the first answer can be wrong.
  const frame = requestAnimationFrame(sync)

  return {
    matches: () => last,
    stop() {
      mq.removeEventListener('change', sync)
      cancelAnimationFrame(frame)
    }
  }
}

function matchCached(media: string): Ref<boolean> {
  const cached = cache.get(media)

  if (cached) return cached

  const r = ref(false)
  const watched = watchCompiled(media, (matches) => (r.value = matches))
  r.value = watched.matches()
  cache.set(media, r)

  return r
}

export function watchMedia(query: string, onChange: (matches: boolean) => void): MediaWatch {
  const media = compile(query)

  return watchCompiled(media, onChange)
}

/**
 * Reactive boolean for a responsive condition, written as a token query like
 * `h>=sm & fine`.
 *
 * The returned ref is app-lifetime cached and shared across callers; it never
 * tears down, so it's safe to read from setup, render, or transition hooks.
 */
export function useMatchMedia(query: string): Ref<boolean> {
  return matchCached(compile(query))
}

export function useMediaQuery(media: string): Ref<boolean> {
  return matchCached(media)
}
