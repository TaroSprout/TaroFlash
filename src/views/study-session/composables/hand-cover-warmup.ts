import { toValue, watch, type MaybeRefOrGetter } from 'vue'

export function useHandCoverWarmup(images: MaybeRefOrGetter<readonly string[]>) {
  const warmed = new Map<string, HTMLImageElement>()

  function warm(path: string) {
    if (warmed.has(path)) return

    const img = new Image()

    img.src = path
    warmed.set(path, img)
    img.decode().catch(() => {})
  }

  watch(
    () => toValue(images),
    (paths) => paths.forEach(warm),
    { immediate: true }
  )
}
