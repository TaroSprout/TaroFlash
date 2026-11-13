import { toValue, watch } from 'vue'
import type { MaybeRefOrGetter, WatchSource } from 'vue'
import type { CloseReason } from '@/stores/overlay-stack'
import { useLayer, type UseLayerOptions } from './use-layer'

export type UseControlledLayerOptions = UseLayerOptions & {
  open: MaybeRefOrGetter<boolean>
  reopens_on?: WatchSource
}

export function useControlledLayer({
  open,
  reopens_on,
  onClose,
  ...layer_opts
}: UseControlledLayerOptions) {
  const layer = useLayer({ ...layer_opts, onClose: onLayerClose })

  let reopen_after_close = false

  function onLayerClose(reason: CloseReason) {
    if (!toValue(open) || reopen_after_close) return

    onClose?.(reason)
  }

  function sync(
    [wants, is_open]: readonly boolean[],
    [was_wanted = false, was_open = false]: readonly (boolean | undefined)[] = []
  ) {
    if (!wants) {
      reopen_after_close = false
      if (is_open) layer.close('close')

      return
    }

    if (!was_wanted) {
      if (is_open) reopen_after_close = true
      else layer.open()

      return
    }

    if (!was_open || is_open || !reopen_after_close) return

    reopen_after_close = false
    layer.open()
  }

  function reopen() {
    if (!toValue(open) || !layer.is_open.value) return

    reopen_after_close = true
    layer.close('close')
  }

  watch([() => toValue(open), layer.is_open], sync, { immediate: true })

  if (reopens_on) watch(reopens_on, reopen)

  return { is_open: layer.is_open, close: layer.close }
}
