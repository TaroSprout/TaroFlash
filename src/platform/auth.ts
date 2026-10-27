import { Capacitor } from '@capacitor/core'

const POPUP_WIDTH = 500
const POPUP_HEIGHT = 600

function openAuthPopupWeb(url: string): Window | null {
  const left = window.screenX + (window.outerWidth - POPUP_WIDTH) / 2
  const top = window.screenY + (window.outerHeight - POPUP_HEIGHT) / 2
  const features = `width=${POPUP_WIDTH},height=${POPUP_HEIGHT},left=${left},top=${top},scrollbars=yes,resizable=yes`
  return window.open(url, 'oauthFlow', features)
}

function openAuthPopupApp(): Window | null {
  return null
}

export const openAuthPopup: (url: string) => Window | null = Capacitor.isNativePlatform()
  ? openAuthPopupApp
  : openAuthPopupWeb
