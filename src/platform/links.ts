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

function installExternalLinksApp(): void {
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
    true
  )

  const native_open = window.open.bind(window)
  window.open = ((url?: string | URL, target?: string, features?: string) => {
    const href = url === undefined ? '' : String(url)
    if (href && isExternalHttp(href)) {
      openExternal(new URL(href, window.location.href).href)
      return null
    }
    return native_open(url, target, features)
  }) as typeof window.open
}

export const installExternalLinks: () => void = Capacitor.isNativePlatform()
  ? installExternalLinksApp
  : installExternalLinksWeb
