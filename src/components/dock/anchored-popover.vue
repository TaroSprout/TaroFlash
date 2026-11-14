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
  keep_mounted?: boolean
}

type Stand = {
  left?: number
  top?: number
  right?: number
}

const { name, keep_mounted = false } = defineProps<AnchoredPopoverProps>()
const emit = defineEmits<{ 'after-leave': [] }>()
defineSlots<{ default(): unknown }>()

const SCREEN_EDGE = 24
const KEYBOARD_GAP = 8
const SIDE_DOCK_GAP = 4

const { answer } = useLayoutContext()
const { is_covered } = useBottomChromeCover()
const { is_open: is_keyboard_open } = useKeyboardOpen()
const key_element = useDockKeyElement(name)
const layer = useDockPopoverLayer(name)
const box = useTemplateRef<HTMLElement>('box')
const stand = shallowRef<Stand>({})
const keyboard_inset = shallowRef<number | null>(null)

let last_key_rect: DOMRect | null = null
let last_dock_rect: DOMRect | null = null

const target = overlayTarget('stack')
const side = computed(() => popoverSide(answer.value?.layout_mode))
const is_open = computed(() => !!layer.value && side.value !== 'none')

const box_style = computed(() => {
  const { left, top, right } = stand.value
  const inset = keyboard_inset.value

  return {
    zIndex: (layer.value?.seq ?? 0) * 2,
    left: left === undefined ? undefined : `${left}px`,
    top: top === undefined ? undefined : `${top}px`,
    right: right === undefined ? undefined : `${right}px`,
    '--anchored-popover-bottom': inset === null ? undefined : `${inset + KEYBOARD_GAP}px`
  }
})

const box_attrs = computed(() => ({
  'data-testid': 'anchored-popover',
  'data-side': side.value,
  'data-covered': is_covered.value,
  class:
    'pointer-events-auto fixed flex flex-col origin-bottom-right max-w-[calc(100vw-48px)] screen-fit-height [--anchored-popover-bottom:calc(var(--dock-offset)+8px)] data-[side=above]:bottom-(--anchored-popover-bottom) data-[side=above]:[--screen-fit-reserve:var(--anchored-popover-bottom)] data-[side=left]:right-[calc(var(--dock-lane-width)+4px)]',
  style: box_style.value
}))

function clamp(value: number, room: number) {
  const upper = Math.min(value, room - SCREEN_EDGE)

  return Math.max(SCREEN_EDGE, upper)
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

function sideDockRect(): DOMRect | null {
  const key = key_element.value

  if (!key) return last_dock_rect

  const dock = key.closest('[data-testid="side-dock"]')

  return dock?.getBoundingClientRect() ?? null
}

function standLeft(el: HTMLElement, key_rect: DOMRect): Stand {
  const height = el.offsetHeight
  const top = clamp(key_rect.bottom - height, window.innerHeight - height)
  const dock_rect = sideDockRect()

  last_dock_rect = dock_rect

  if (!dock_rect) return { top }

  const right = document.documentElement.clientWidth - dock_rect.left + SIDE_DOCK_GAP

  return { top, right }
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
  last_dock_rect = null
  emit('after-leave')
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
    <Transition
      v-if="keep_mounted"
      :css="false"
      @enter="onEnter"
      @leave="onLeave"
      @after-leave="onAfterLeave"
    >
      <div v-show="is_open" ref="box" v-bind="box_attrs">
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
    <Transition v-else :css="false" @enter="onEnter" @leave="onLeave" @after-leave="onAfterLeave">
      <div v-if="is_open" ref="box" v-bind="box_attrs">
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
