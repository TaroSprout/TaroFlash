import { Capacitor } from '@capacitor/core'

function tapWeb() {
  navigator.vibrate?.(10)
}

/** Gives no haptic in the app: WKWebView has no navigator.vibrate and no haptics plugin is installed, so add a native haptics plugin here rather than calling navigator.vibrate. */
function tapApp() {}

export const tap: () => void = Capacitor.isNativePlatform() ? tapApp : tapWeb
