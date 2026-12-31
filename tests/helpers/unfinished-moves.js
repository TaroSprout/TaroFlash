import { gsap } from 'gsap'

export function moves() {
  return gsap.globalTimeline.getChildren().filter((move) => move.progress() < 1)
}
