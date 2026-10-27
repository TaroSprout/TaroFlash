import { computed } from 'vue'
import { useThemeStore } from '@/stores/theme'
import { useStatusBarText } from './status-bar-text'

/** Claims status bar text that reads against the page surface: dark in the light theme, light in the dark theme. */
export function useThemeStatusBarText() {
  const theme = useThemeStore()
  const text = computed(() => (theme.is_dark ? 'light' : 'dark'))
  useStatusBarText(text)
}
