import { computed, inject, provide, type ComputedRef, type InjectionKey, type Ref } from 'vue'
import { useColumnWidth } from '@/composables/ui/column-width'
import { useMatchMedia } from '@/composables/ui/media-query'

/**
 * The welcome page's responsive width tier, split at two boundaries: `desktop`
 * at/above `xl`, `tablet` between `sm` and `xl`, `mobile` below `sm`. `desktop`
 * starts at `xl` so the four-card feature row only unwraps once it actually
 * fits — a consumer that only cares desktop vs not compares against `'desktop'`.
 */
export type WelcomeWidth = 'mobile' | 'tablet' | 'desktop'

/**
 * The welcome page's responsive height tier, orthogonal to width — it only
 * governs vertical chrome (splash-nav visibility, which actions variant shows).
 * `medium` is reserved.
 */
export type WelcomeHeight = 'short' | 'medium' | 'tall'

export const welcomeWidthKey: InjectionKey<ComputedRef<WelcomeWidth>> = Symbol('welcome-width')
export const welcomeHeightKey: InjectionKey<ComputedRef<WelcomeHeight>> = Symbol('welcome-height')

/**
 * Compute and provide the welcome page's two responsive axes. Call once at the
 * welcome root; sections inject only the axis they care about via
 * `useWelcomeWidth()` / `useWelcomeHeight()`.
 */
export function provideWelcomeLayout(el: Readonly<Ref<HTMLElement | null>>) {
  const { atLeast } = useColumnWidth(el, 'content')
  const from_xl = atLeast('--column-content-xl')
  const from_sm = atLeast('--column-content-sm')
  const short_height = useMatchMedia('h<md')

  const width = computed<WelcomeWidth>(() => {
    if (from_xl.value) return 'desktop'

    return from_sm.value ? 'tablet' : 'mobile'
  })
  const height = computed<WelcomeHeight>(() => (short_height.value ? 'short' : 'tall'))

  provide(welcomeWidthKey, width)
  provide(welcomeHeightKey, height)

  return { width, height }
}

/** Inject the width axis. Must run under a `provideWelcomeLayout()` ancestor. */
export function useWelcomeWidth() {
  return inject(welcomeWidthKey)!
}

/** Inject the height axis. Must run under a `provideWelcomeLayout()` ancestor. */
export function useWelcomeHeight() {
  return inject(welcomeHeightKey)!
}
