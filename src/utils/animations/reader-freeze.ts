import { gsap } from 'gsap'
import { useMotionStore } from '@/stores/motion'

const FREEZE_BLUR = 3
const REVEAL_DURATION = 0.32

export function freezeMotionSafe(): boolean {
  return !useMotionStore().prefers_reduced_motion
}

/**
 * Lay a still, blurred copy of `layers` over `host`, on the reader's own surface
 * colour, so the live layout can reflow underneath unseen. Each copy keeps the
 * scroll offset of the element it was taken from.
 */
export function takeSnapshot(
  host: HTMLElement,
  layers: HTMLElement[],
  size: { width: number; height: number }
): HTMLElement {
  const overlay = document.createElement('div')
  overlay.dataset.testid = 'reader__snapshot'
  overlay.setAttribute('aria-hidden', 'true')
  Object.assign(overlay.style, {
    position: 'absolute',
    inset: '0',
    zIndex: '40',
    overflow: 'hidden',
    pointerEvents: 'none',
    background: 'var(--color-surface)'
  })

  // Pinned to the size the layers were laid out at, so the copy never reflows: only
  // scaleSnapshot changes it. Left to follow the host, it would shrink twice.
  const frame = document.createElement('div')
  Object.assign(frame.style, {
    position: 'absolute',
    top: '0',
    left: '0',
    width: `${size.width}px`,
    height: `${size.height}px`,
    filter: `blur(${FREEZE_BLUR}px)`,
    transformOrigin: '0 0'
  })
  overlay.append(frame)

  const copies = layers.map((layer) => {
    const copy = layer.cloneNode(true) as HTMLElement
    frame.append(copy)
    return copy
  })

  host.append(overlay)
  layers.forEach((layer, i) => keepScroll(layer, copies[i]))

  return overlay
}

/** Stretch the snapshot's copy to the viewport's live size, so a drag never clips it. */
export function scaleSnapshot(overlay: HTMLElement, sx: number, sy: number) {
  const frame = overlay.firstElementChild as HTMLElement | null
  if (frame) frame.style.transform = `scale(${sx}, ${sy})`
}

// cloneNode drops scroll offsets, so copy them across once the copy is in the DOM.
function keepScroll(from: HTMLElement, to: HTMLElement) {
  const sources = [from, ...from.querySelectorAll<HTMLElement>('*')]
  const targets = [to, ...to.querySelectorAll<HTMLElement>('*')]

  sources.forEach((source, i) => {
    const target = targets[i]

    if (!target || (source.scrollLeft === 0 && source.scrollTop === 0)) return

    target.scrollLeft = source.scrollLeft
    target.scrollTop = source.scrollTop
  })
}

/** Fade the snapshot off the settled layout, then remove it. */
export function revealSnapshot(overlay: HTMLElement): Promise<void> {
  if (!freezeMotionSafe()) {
    overlay.remove()
    return Promise.resolve()
  }

  return new Promise((resolve) => {
    gsap.to(overlay, {
      opacity: 0,
      duration: REVEAL_DURATION,
      ease: 'power1.out',
      onComplete: () => {
        overlay.remove()
        resolve()
      }
    })
  })
}
