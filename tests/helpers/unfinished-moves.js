import { gsap } from 'gsap'

export function moves() {
  return gsap.globalTimeline.getChildren().filter((move) => move.progress() < 1)
}

export function finishMoves() {
  for (const move of moves()) move.progress(1)
}
