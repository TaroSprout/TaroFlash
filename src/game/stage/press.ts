import type { Arrangement, StageObject } from './arrangement'

export function usePress(arrangement: () => Arrangement) {
  let pressed_id: string | null = null
  let target_id: string | null = null

  function clear() {
    pressed_id = null
  }

  function press(id: string) {
    pressed_id = id
  }

  function take(): StageObject | undefined {
    target_id = pressed_id

    return target()
  }

  function target(): StageObject | undefined {
    return arrangement().find(({ id }) => id === target_id)
  }

  return { clear, press, take, target }
}
