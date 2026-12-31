import { onUpdated, shallowRef, type Ref } from 'vue'

export function useLidHold(box: Readonly<Ref<HTMLElement | null>>, isOffCentre: () => boolean) {
  const is_held = shallowRef(false)

  let was_off_centre = isOffCentre()

  onUpdated(() => {
    const is_off_centre = isOffCentre()

    if (is_off_centre !== was_off_centre) is_held.value = is_off_centre && isHovered()

    was_off_centre = is_off_centre
  })

  function isHovered(): boolean {
    return box.value?.matches(':hover') ?? false
  }

  function holdWhileOffCentre() {
    if (isOffCentre()) is_held.value = true
  }

  return { is_held, holdWhileOffCentre }
}
