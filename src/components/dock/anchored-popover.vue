<script setup lang="ts">
import { computed, shallowRef, useTemplateRef, watch } from 'vue'
import { useLayoutContext } from '@/layout-context/context'
import { overlayTarget } from '@/layout-context/overlay-layers'
import { useKeyboardOpen } from '@/composables/ui/keyboard'
import { keyboardInset, onViewportResize } from '@/platform/keyboard'
import { popoverPopIn, popoverPopOut } from '@/utils/animations/popover'
import { useDockKeyElement, useDockPopoverLayer } from './popovers'
import { popoverSide, type PopoverSide } from './popover-side'

type AnchoredPopoverProps = {
  name: string
  keep_mounted?: boolean
}

type Stand = {
  left?: string
  top?: string
  right?: string
}

type Room = { width: number; height: number }

type ObservedSource = [HTMLElement | null, HTMLElement | null, boolean, PopoverSide, boolean]

const { name, keep_mounted = false } = defineProps<AnchoredPopoverProps>()
const emit = defineEmits<{ 'after-leave': [] }>()
defineSlots<{ default(): unknown }>()

const SCREEN_EDGE = 24
const KEYBOARD_GAP = 8

const { answer } = useLayoutContext()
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
  const inset = keyboard_inset.value

  return {
    ...stand.value,
    zIndex: (layer.value?.seq ?? 0) * 2,
    '--anchored-popover-bottom': inset === null ? undefined : `${inset + KEYBOARD_GAP}px`
  }
})

const box_attrs = computed(() => ({
  'data-testid': 'anchored-popover',
  'data-side': side.value,
  class:
    'pointer-events-auto fixed flex flex-col origin-bottom-right max-w-[calc(100vw-48px)] screen-fit-height [--anchored-popover-bottom:calc(var(--bottom-dock-edge)+var(--bottom-dock-height)+var(--dock-popover-gap-above))] data-[side=above]:bottom-(--anchored-popover-bottom) data-[side=above]:[--screen-fit-reserve:var(--anchored-popover-bottom)] data-[side=left]:transition-[top,right] data-[side=left]:duration-(--dock-move)',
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

function publishedLength(el: HTMLElement, property: string): number {
  const value = getComputedStyle(el).getPropertyValue(property)

  return parseFloat(value) || 0
}

function standAbove(el: HTMLElement, key_rect: DOMRect, room: Room): Stand {
  const width = el.offsetWidth
  const left = clamp(key_rect.right - width, room.width - width)

  return { left: `${left}px` }
}

function keyBottom(el: HTMLElement, key_rect: DOMRect, room: Room): string {
  const box_top = publishedLength(el, '--dock-box-top')
  const box_foot = room.height - publishedLength(el, '--dock-box-bottom')
  const from_top = key_rect.bottom - box_top
  const from_foot = box_foot - key_rect.bottom

  if (from_foot < from_top) return `${room.height - from_foot}px - var(--dock-box-bottom)`

  return `var(--dock-box-top) + ${from_top}px`
}

function standLeft(el: HTMLElement, key_rect: DOMRect, room: Room): Stand {
  const height = el.offsetHeight
  const key_bottom = keyBottom(el, key_rect, room)
  const lowest = room.height - SCREEN_EDGE - height
  const axis = publishedLength(el, '--dock-box-start') + publishedLength(el, '--dock-axis')
  const from_axis = axis - key_rect.left
  const edge = document.documentElement.clientWidth + from_axis

  return {
    top: `clamp(${SCREEN_EDGE}px, ${key_bottom} - ${height}px, ${lowest}px)`,
    right: `calc(${edge}px - var(--dock-box-start) - var(--dock-axis) + var(--side-dock-pad) + var(--dock-popover-gap-beside))`
  }
}

function place() {
  const el = box.value

  if (!is_open.value || !el) return

  const rect = key_element.value?.getBoundingClientRect() ?? last_key_rect

  if (!rect) return

  const room = { width: window.innerWidth, height: window.innerHeight }

  last_key_rect = rect
  keyboard_inset.value = keyboardClearance()
  stand.value = side.value === 'left' ? standLeft(el, rect, room) : standAbove(el, rect, room)
}

function observe([el, key, open]: ObservedSource, _: unknown, onCleanup: (fn: () => void) => void) {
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
  emit('after-leave')
}

watch(
  (): ObservedSource => [
    box.value,
    key_element.value,
    is_open.value,
    side.value,
    is_keyboard_open.value
  ],
  observe,
  { flush: 'post' }
)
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
