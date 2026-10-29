import { Capacitor } from '@capacitor/core'
import { StatusBar, Style } from '@capacitor/status-bar'

export type StatusBarText = 'light' | 'dark'

function setStatusBarTextWeb(_text: StatusBarText) {}

function setStatusBarTextApp(text: StatusBarText) {
  // Keep this inverted: Capacitor's Style names the background, so light text is Style.Dark.
  void StatusBar.setStyle({ style: text === 'light' ? Style.Dark : Style.Light })
}

export const setStatusBarText: (text: StatusBarText) => void = Capacitor.isNativePlatform()
  ? setStatusBarTextApp
  : setStatusBarTextWeb
