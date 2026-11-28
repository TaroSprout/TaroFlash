import { gsap } from 'gsap'
import { EASINGS } from './vocabulary'

export function registerMotionEases() {
  for (const [name, { gsap: curve }] of Object.entries(EASINGS)) {
    const ease = gsap.parseEase(curve)

    gsap.registerEase(name, ease)
  }
}
