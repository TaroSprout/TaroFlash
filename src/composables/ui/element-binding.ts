import { toValue, watch, type MaybeRefOrGetter, type WatchOptions } from 'vue'

type BindingTarget<T> = MaybeRefOrGetter<T | null | undefined>

type BindingOptions = Pick<WatchOptions, 'flush'>

type Cleanup = () => void

export type EventListenerBindingOptions = BindingOptions & { listener?: AddEventListenerOptions }

export function useElementBinding<T>(
  target: BindingTarget<T>,
  bind: (el: T) => Cleanup | void,
  { flush = 'pre' }: BindingOptions = {}
): void {
  watch(
    () => toValue(target),
    (el, _prev, onCleanup) => {
      if (!el) return

      const cleanup = bind(el)
      if (cleanup) onCleanup(cleanup)
    },
    { immediate: true, flush }
  )
}

export function useEventListener<E extends Event = Event>(
  target: BindingTarget<EventTarget>,
  event: string,
  handler: (event: E) => void,
  options: EventListenerBindingOptions = {}
): void {
  const listener = handler as EventListener

  useElementBinding(
    target,
    (el) => {
      el.addEventListener(event, listener, options.listener)

      return () => el.removeEventListener(event, listener, options.listener)
    },
    options
  )
}
