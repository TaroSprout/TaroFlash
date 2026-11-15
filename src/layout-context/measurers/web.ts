import type { Measurement } from '../frame-rule'
import type { Measurer } from '../context'

const PROBE_STYLE = [
  'position: fixed',
  'top: 0',
  'right: 100%',
  'width: 100vw',
  'height: 0',
  'box-sizing: content-box',
  'visibility: hidden',
  'pointer-events: none',
  'padding: env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)'
].join('; ')

function createProbe(): HTMLElement {
  const probe = document.createElement('div')

  probe.setAttribute('aria-hidden', 'true')
  probe.setAttribute('data-testid', 'layout-probe')
  probe.style.cssText = PROBE_STYLE
  document.documentElement.appendChild(probe)

  return probe
}

function readProbe(probe: HTMLElement): Measurement {
  const style = getComputedStyle(probe)

  return {
    width: parseFloat(style.width) || 0,
    insets: {
      top: parseFloat(style.paddingTop) || 0,
      right: parseFloat(style.paddingRight) || 0,
      bottom: parseFloat(style.paddingBottom) || 0,
      left: parseFloat(style.paddingLeft) || 0
    }
  }
}

export function createWebMeasurer(): Measurer {
  let probe: HTMLElement | undefined
  let report: ((measurement: Measurement) => void) | undefined

  function read() {
    if (!probe || !report) return

    const measurement = readProbe(probe)

    if (measurement.width <= 0) return

    report(measurement)
  }

  function onVisibilityChange() {
    if (document.visibilityState === 'visible') read()
  }

  function start(on_measure: (measurement: Measurement) => void) {
    report = on_measure
    probe = createProbe()

    window.addEventListener('resize', read)
    document.addEventListener('visibilitychange', onVisibilityChange)

    read()
  }

  function stop() {
    report = undefined
    window.removeEventListener('resize', read)
    document.removeEventListener('visibilitychange', onVisibilityChange)
    probe?.remove()
    probe = undefined
  }

  return { start, stop }
}
