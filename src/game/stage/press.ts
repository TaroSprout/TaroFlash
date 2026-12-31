import type { Arrangement, StageObject } from './arrangement'

type Press = { id: string; on_cloth: boolean }

export function usePress(arrangement: () => Arrangement) {
  let pressed: Press | null = null
  let held: Press | null = null

  function clear() {
    pressed = null
  }

  function press(id: string) {
    pressed = { id, on_cloth: false }
  }

  function pressCloth(x: number) {
    const objects = arrangement()
    const nearest = nearestRider(objects, x)

    if (nearest) pressed = { id: nearest.id, on_cloth: true }
  }

  function take(): StageObject | undefined {
    held = pressed

    return target()
  }

  function target(): StageObject | undefined {
    return arrangement().find(({ id }) => id === held?.id)
  }

  function isOnCloth(): boolean {
    return held?.on_cloth ?? false
  }

  return { clear, press, pressCloth, take, target, isOnCloth }
}

function nearestRider(arrangement: Arrangement, x: number): StageObject | undefined {
  const riders = arrangement.flatMap((object) => {
    if (!object.ride) return []

    const { track, lookAt } = object.ride
    const at = track.at()

    return { object, away: Math.abs(lookAt(at).x - x) }
  })

  return riders.sort((a, b) => a.away - b.away).at(0)?.object
}
