import {
  computed,
  effectScope,
  onScopeDispose,
  toValue,
  watch,
  type EffectScope,
  type MaybeRefOrGetter
} from 'vue'
import { useThemeStore } from '@/stores/theme'
import { useStatusBarText } from './status-bar-text'

/**
 * Claims status bar text that reads against the page surface: dark in the light theme, light in the dark theme.
 * `active` holds the claim only while it's true, releasing it to the claim underneath otherwise; a re-taken claim goes back on top.
 * The theme store is only read once the claim is taken.
 */
export function useThemeStatusBarText(active: MaybeRefOrGetter<boolean> = true) {
  let claim: EffectScope | undefined

  onScopeDispose(() => claim?.stop())

  watch(
    () => toValue(active),
    (is_active) => {
      if (is_active && !claim) {
        claim = effectScope(true)
        claim.run(() => {
          const theme = useThemeStore()
          useStatusBarText(computed(() => (theme.is_dark ? 'light' : 'dark')))
        })
      } else if (!is_active && claim) {
        claim.stop()
        claim = undefined
      }
    },
    { immediate: true }
  )
}
