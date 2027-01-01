import { gsap } from 'gsap'
import { onScopeDispose, type Ref } from 'vue'
import { useMotionStore } from '@/stores/motion'
import { onWallClock } from '@/utils/motion/wall-clock'

export type Obstacle = { left: number; bottom: number; down: number; seconds: number }

export type SlidObstacle = Pick<Obstacle, 'left' | 'bottom'> & { slid: number }

export type ObstacleSlide = ReturnType<typeof useObstacle>

export const NO_OBSTACLE: Obstacle = { left: Infinity, bottom: 0, down: 0, seconds: 0 }

export function useObstacle(stage: Readonly<Ref<HTMLElement | null>>) {
  const motion = useMotionStore()
  const slide = { slid: 0 }
  const followers = new Set<() => void>()

  let obstacle = NO_OBSTACLE
  let sliding: gsap.core.Tween | undefined

  onScopeDispose(() => sliding?.kill())

  function meet(next: Obstacle) {
    const has_moved_corner = next.left !== obstacle.left || next.bottom !== obstacle.bottom
    const has_slid = next.down !== obstacle.down
    obstacle = next

    if (!has_moved_corner && !has_slid) return

    sliding?.kill()

    if (!has_moved_corner && canSlide(next)) slideTo(next)
    else jumpTo(next.down)
  }

  function canSlide({ seconds }: Obstacle): boolean {
    return seconds > 0 && !motion.prefers_reduced_motion
  }

  function slideTo({ down, seconds }: Obstacle) {
    const tween = gsap.to(slide, { slid: down, duration: seconds, ease: 'out', onUpdate: report })

    sliding = onWallClock(tween)
  }

  function jumpTo(down: number) {
    slide.slid = down

    report()
  }

  function report() {
    stage.value?.style.setProperty('--obstacle-slide', `${slide.slid}px`)

    for (const onSlide of followers) onSlide()
  }

  function now(): SlidObstacle {
    return { left: obstacle.left, bottom: obstacle.bottom, slid: slide.slid }
  }

  function follow(onSlide: () => void): () => void {
    followers.add(onSlide)

    return () => followers.delete(onSlide)
  }

  return { meet, now, follow }
}
