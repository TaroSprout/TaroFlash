import { Browser } from '@capacitor/browser'
import { Capacitor } from '@capacitor/core'

function openExternalWeb(url: string): void {
  window.open(url, '_blank', 'noopener,noreferrer')
}

function openExternalApp(url: string): void {
  void Browser.open({ url })
}

export const openExternal: (url: string) => void = Capacitor.isNativePlatform()
  ? openExternalApp
  : openExternalWeb

function isExternalHttp(href: string): boolean {
  let parsed: URL
  try {
    parsed = new URL(href, window.location.href)
  } catch {
    return false
  }

  return (
    (parsed.protocol === 'http:' || parsed.protocol === 'https:') &&
    parsed.origin !== window.location.origin
  )
}

function installExternalLinksWeb(): void {}

function routeExternalAnchors(): void {
  document.addEventListener(
    'click',
    (event) => {
      if (event.defaultPrevented) return

      const anchor = (event.target as Element | null)?.closest?.('a')
      const href = anchor?.getAttribute('href')

      if (!anchor || !href || !isExternalHttp(anchor.href)) return

      event.preventDefault()
      openExternal(anchor.href)
    },
    true // Capture first so an external link is caught before any handler navigates the web view.
  )
}

function routeExternalWindowOpen(): void {
  const native_open = window.open.bind(window)

  // Send any external http(s) URL to the in-app browser; pass other URLs to the original.
  window.open = ((url?: string | URL, target?: string, features?: string) => {
    const href = url === undefined ? '' : String(url)

    if (href && isExternalHttp(href)) {
      const absolute = new URL(href, window.location.href).href
      openExternal(absolute)
      return null
    }

    return native_open(url, target, features)
  }) as typeof window.open
}

function installExternalLinksApp(): void {
  routeExternalAnchors()
  routeExternalWindowOpen()
}

export const installExternalLinks: () => void = Capacitor.isNativePlatform()
  ? installExternalLinksApp
  : installExternalLinksWeb
