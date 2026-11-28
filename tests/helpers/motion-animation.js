import { vi } from 'vite-plus/test'
import { gsap } from 'gsap'

export function finishedAnimation() {
  const timeline = gsap.timeline({ paused: true })

  timeline.to({}, { duration: 0.1 })
  timeline.progress(1)

  return timeline
}

export function pendingAnimation() {
  const timeline = gsap.timeline({ paused: true })

  timeline.to({}, { duration: 1 })
  timeline.addLabel('peak', 0.5)

  return timeline
}

export function spyAnimation() {
  return {
    then: (cb) => Promise.resolve().then(() => cb?.()),
    eventCallback: () => {},
    progress: () => 0,
    kill: vi.fn()
  }
}

export function animationFrom(finished) {
  let progress = 0
  const landed = finished.then(() => {
    progress = 1
  })

  return {
    then: (cb) => landed.then(() => cb?.()),
    eventCallback: () => {},
    progress: () => progress,
    kill: () => {}
  }
}

export function completingAnimation() {
  return animationFrom(Promise.resolve())
}
