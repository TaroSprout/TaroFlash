import { Capacitor } from '@capacitor/core'

export type Runtime = 'browser' | 'installed' | 'app'

export function runtime(): Runtime {
  if (Capacitor.isNativePlatform()) return 'app'

  return window.matchMedia('(display-mode: standalone)').matches ? 'installed' : 'browser'
}
