import { observeElementSize, readElementSize } from '@/layout-context'
import { watchMedia } from '@/platform/media-query'
import { defaultCanvas, type FinishHost } from '@/utils/finish'

function observeTheme(onChange: () => void) {
  const observer = new MutationObserver(onChange)
  observer.observe(document.documentElement, { attributeFilter: ['data-mode'] })

  return () => observer.disconnect()
}

export function browserHost(): FinishHost {
  return {
    requestFrame: (callback) => requestAnimationFrame(callback),
    cancelFrame: (id) => cancelAnimationFrame(id),
    createCanvas: defaultCanvas,
    dpr: () => window.devicePixelRatio,
    reducedMotion: (onChange) => watchMedia('reduced-motion', onChange),
    measureSize: readElementSize,
    observeSize: observeElementSize,
    observeTheme
  }
}
