import { objectWith, type Arrangement, type StageObject } from './arrangement'

export type Press = { kind: 'object'; id: string } | { kind: 'cloth' }

export function usePress(arrangement: () => Arrangement) {
  let pressed: Press | null = null
  let held: Press | null = null

  function clear() {
    pressed = null
  }

  function press(id: string) {
    pressed = { kind: 'object', id }
  }

  function pressCloth() {
    pressed = { kind: 'cloth' }
  }

  function take(): Press | null {
    held = pressed

    return held
  }

  function target(): StageObject | undefined {
    if (held?.kind !== 'object') return undefined

    const objects = arrangement()

    return objectWith(objects, held.id)
  }

  return { clear, press, pressCloth, take, target }
}
