import { computed, shallowRef } from 'vue'

export type Stops = () => readonly string[]

export type SelectedStop = ReturnType<typeof useSelectedStop>

export function useSelectedStop(stops: Stops) {
  const [first_id] = stops()
  const selected_id = shallowRef<string | undefined>(first_id)

  const ids = computed(() => stops())

  const selected_stop = computed(() => {
    const stop = ids.value.findIndex((id) => id === selected_id.value)

    return Math.max(stop, 0)
  })

  function select(stop: number) {
    selected_id.value = ids.value[stop]
  }

  function stopOf(id: string): number {
    return ids.value.indexOf(id)
  }

  function lastStop(): number {
    return ids.value.length - 1
  }

  return { selected_stop, select, stopOf, lastStop }
}
