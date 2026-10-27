import { Capacitor } from '@capacitor/core'

function tapWeb() {
  navigator.vibrate?.(10)
}

function tapApp() {}

export const tap: () => void = Capacitor.isNativePlatform() ? tapApp : tapWeb
