import { computed, shallowRef } from 'vue'

export type Stops = () => readonly string[]

export type SelectedStop = ReturnType<typeof useSelectedStop>

type Selection = { stops: Stops; starts_on?: string; keepsGone?: () => boolean }

export function useSelectedStop({ stops, starts_on, keepsGone = () => false }: Selection) {
  const [first_id] = stops()
  const chosen_id = shallowRef<string | undefined>(starts_on ?? first_id)

  const ids = computed(() => stops())

  const selected_stop = computed(() => {
    const stop = ids.value.findIndex((id) => id === chosen_id.value)

    return Math.max(stop, 0)
  })

  const selected_id = computed(() =>
    keepsGone() ? chosen_id.value : ids.value[selected_stop.value]
  )

  function select(stop: number) {
    chosen_id.value = ids.value[stop] ?? chosen_id.value
  }

  function takeInStops() {
    if (!keepsGone()) chosen_id.value = ids.value[selected_stop.value]
  }

  function stopOf(id: string): number {
    return ids.value.indexOf(id)
  }

  function lastStop(): number {
    return ids.value.length - 1
  }

  return { selected_stop, selected_id, select, takeInStops, stopOf, lastStop }
}
