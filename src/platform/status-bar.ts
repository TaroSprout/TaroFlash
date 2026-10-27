import { Capacitor } from '@capacitor/core'
import { StatusBar, Style } from '@capacitor/status-bar'

export type StatusBarText = 'light' | 'dark'

function setStatusBarTextWeb(_text: StatusBarText) {}

function setStatusBarTextApp(text: StatusBarText) {
  void StatusBar.setStyle({ style: text === 'light' ? Style.Dark : Style.Light })
}

export const setStatusBarText: (text: StatusBarText) => void = Capacitor.isNativePlatform()
  ? setStatusBarTextApp
  : setStatusBarTextWeb
