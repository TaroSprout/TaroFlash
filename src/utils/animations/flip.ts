import { gsap } from 'gsap'

// Turning a card over. `y` turns it left-to-right, `x` top-to-bottom.
type FlipAxis = 'x' | 'y'

const ROTATE = { x: 'rotateX', y: 'rotateY' } as const

const FLIP_LEAVE_DURATION = 0.12
const FLIP_ENTER_DURATION = 0.2

export const FLIP_DURATION = FLIP_LEAVE_DURATION + FLIP_ENTER_DURATION

export function flipEnter(el: Element, axis: FlipAxis, done: () => void): gsap.core.Tween {
  return gsap.fromTo(
    el,
    { [ROTATE[axis]]: -60, translateY: '-12px', scale: 0.95 },
    {
      [ROTATE[axis]]: 0,
      translateY: 0,
      scale: 1,
      duration: FLIP_ENTER_DURATION,
      ease: 'back.out(2)',
      // Drop the inline transform, or it shadows the card's CSS hover effects.
      clearProps: 'transform',
      onComplete: done
    }
  )
}

export function flipLeave(el: Element, axis: FlipAxis, done: () => void): gsap.core.Tween {
  return gsap.to(el, {
    [ROTATE[axis]]: 60,
    translateY: '8px',
    scale: 0.95,
    duration: FLIP_LEAVE_DURATION,
    ease: 'expo.in',
    onComplete: done
  })
}
