<script setup lang="ts">
import { computed, shallowRef, useTemplateRef, watch } from 'vue'
import { useLayoutContext } from '@/layout-context/context'
import { overlayTarget } from '@/layout-context/overlay-layers'
import { useBottomChromeCover } from '@/composables/ui/safe-area'
import { useKeyboardOpen } from '@/composables/ui/keyboard'
import { keyboardInset, onViewportResize } from '@/platform/keyboard'
import { popoverPopIn, popoverPopOut } from '@/utils/animations/popover'
import { useDockKeyElement, useDockPopoverLayer } from './popovers'
import { popoverSide } from './popover-side'

type AnchoredPopoverProps = {
  name: string
}

type Stand = {
  left?: number
  top?: number
}

const { name } = defineProps<AnchoredPopoverProps>()

const SCREEN_EDGE = 24
const KEYBOARD_GAP = 8

const { answer } = useLayoutContext()
const { is_covered } = useBottomChromeCover()
const { is_open: is_keyboard_open } = useKeyboardOpen()
const key_element = useDockKeyElement(name)
const layer = useDockPopoverLayer(name)
const box = useTemplateRef<HTMLElement>('box')
const stand = shallowRef<Stand>({})
const keyboard_inset = shallowRef<number | null>(null)

let last_key_rect: DOMRect | null = null

const target = overlayTarget('stack')
const side = computed(() => popoverSide(answer.value?.layout_mode))
const is_open = computed(() => !!layer.value && side.value !== 'none')

const box_style = computed(() => {
  const { left, top } = stand.value
  const inset = keyboard_inset.value

  return {
    zIndex: (layer.value?.seq ?? 0) * 2,
    left: left === undefined ? undefined : `${left}px`,
    top: top === undefined ? undefined : `${top}px`,
    '--anchored-popover-bottom': inset === null ? undefined : `${inset + KEYBOARD_GAP}px`
  }
})

function clamp(value: number, room: number) {
  return Math.max(SCREEN_EDGE, Math.min(value, room - SCREEN_EDGE))
}

function keyboardClearance(): number | null {
  if (side.value !== 'above' || !is_keyboard_open.value) return null

  return keyboardInset()
}

function standAbove(el: HTMLElement, key_rect: DOMRect): Stand {
  const width = el.offsetWidth
  const left = clamp(key_rect.right - width, window.innerWidth - width)

  return { left }
}

function standLeft(el: HTMLElement, key_rect: DOMRect): Stand {
  const height = el.offsetHeight
  const top = clamp(key_rect.bottom - height, window.innerHeight - height)

  return { top }
}

function place() {
  const el = box.value

  if (!is_open.value || !el) return

  const key_rect = key_element.value?.getBoundingClientRect() ?? last_key_rect

  if (!key_rect) return

  last_key_rect = key_rect
  keyboard_inset.value = keyboardClearance()
  stand.value = side.value === 'left' ? standLeft(el, key_rect) : standAbove(el, key_rect)
}

function observe(
  [el, key, open]: [HTMLElement | null, HTMLElement | null, boolean],
  _: unknown,
  onCleanup: (fn: () => void) => void
) {
  if (!open || !el) return

  const observer = new ResizeObserver(place)
  observer.observe(el)
  if (key) observer.observe(key)
  const stopResize = onViewportResize(place)

  place()

  onCleanup(() => {
    observer.disconnect()
    stopResize()
  })
}

function onEnter(el: Element, done: () => void) {
  void popoverPopIn(el as HTMLElement).done.then(done)
}

function onLeave(el: Element, done: () => void) {
  void popoverPopOut(el as HTMLElement).done.then(done)
}

function onAfterLeave() {
  stand.value = {}
  keyboard_inset.value = null
  last_key_rect = null
}

watch(
  () =>
    [box.value, key_element.value, is_open.value] as [
      HTMLElement | null,
      HTMLElement | null,
      boolean
    ],
  observe,
  { flush: 'post' }
)
watch([answer, is_keyboard_open, is_covered], place, { flush: 'post' })
</script>

<template>
  <Teleport defer :to="target">
    <Transition :css="false" @enter="onEnter" @leave="onLeave" @after-leave="onAfterLeave">
      <div
        v-if="is_open"
        ref="box"
        data-testid="anchored-popover"
        :data-side="side"
        :data-covered="is_covered"
        class="pointer-events-auto fixed flex flex-col origin-bottom-right max-w-[calc(100vw-48px)] [--anchored-popover-max-h:calc(100dvh-48px)] max-h-(--anchored-popover-max-h) [--anchored-popover-pb:max(14px,calc(env(safe-area-inset-bottom)+6px))] data-[covered=true]:[--anchored-popover-pb:14px] [--anchored-popover-bottom:calc(55px+var(--anchored-popover-pb)+8px)] data-[side=above]:bottom-(--anchored-popover-bottom) data-[side=above]:[--anchored-popover-max-h:calc(100dvh-var(--anchored-popover-bottom)-24px)] data-[side=left]:right-[calc(var(--dock-lane-width)+4px)]"
        :style="box_style"
      >
        <div
          data-testid="anchored-popover__scroller"
          class="-m-(--bevel-sm) min-h-0 flex-1 overflow-y-auto"
        >
          <div data-testid="anchored-popover__content" class="p-(--bevel-sm)">
            <slot />
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
