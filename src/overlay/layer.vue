<script setup lang="ts">
import { computed, onBeforeUnmount, ref, shallowRef, toRef, watch } from 'vue'
import { overlayTarget, PASSIVE_LAYER } from '@/layout-context'
import { playEnter, playLeave } from '@/utils/animations/overlay'
import { popoverFade, popoverPopIn, popoverPopOut } from '@/utils/animations/popover'
import uid from '@/utils/uid'
import { focusedOpener } from './opener'
import { useOverlayStore } from './stack'
import { provideLayerContext } from './context'
import { isReceded } from './behaviors/recede'
import { anchoredOf, sheetPointOf, useResolvedPlacement, useSheetFlush } from './placement/resolve'
import { centerMotion, centerSurfaceClass } from './placement/center'
import { useAnchoredPlacement } from './placement/anchored'
import { ANCHORED_SHEET_CLASS, sheetEnter, sheetLeave } from './placement/sheet'
import {
  DEFAULT_CLOSES_ON,
  type CloseReason,
  type Layer,
  type LayerVeto,
  type LayerWeight,
  type PlacementOption,
  type ResolvedPlacement
} from './types'

type OverlayLayerProps = {
  open?: boolean
  weight: LayerWeight
  placement?: PlacementOption
  closesOn?: CloseReason[]
  opener?: () => HTMLElement | undefined
  passesThrough?: (target: Element) => boolean
  veto?: LayerVeto
  layer?: Layer
}

const {
  open = false,
  weight,
  placement = 'center',
  closesOn,
  opener,
  passesThrough,
  veto,
  layer
} = defineProps<OverlayLayerProps>()

const emit = defineEmits<{
  (e: 'update:open', open: boolean): void
  (e: 'close', reason: CloseReason): void
  (e: 'after-leave'): void
}>()

defineSlots<{
  default(props: { placement: ResolvedPlacement }): unknown
}>()

const store = useOverlayStore()

const id = layer?.id ?? uid()
const surface = shallowRef<HTMLElement | null>(null)
const last_seq = ref(layer?.seq ?? 0)

const options = toRef(() => layer?.placement ?? placement)
const resolved = useResolvedPlacement(() => options.value)
const resolved_weight = toRef((): LayerWeight => layer?.weight ?? weight)
const is_passive = toRef(() => resolved_weight.value === 'passive')
const record = toRef(() => store.find(id))
const shown = toRef(() => (is_passive.value ? open : !!record.value))
const point = sheetPointOf(options.value)
const is_sheet_flush = useSheetFlush(point)
const is_center_base = !anchoredOf(options.value)

const anchored = useAnchoredPlacement(
  () => anchoredOf(options.value),
  surface,
  () => shown.value && resolved.value === 'anchored'
)

const target = computed(() => overlayTarget(is_passive.value ? PASSIVE_LAYER : 'stack'))

const surface_class = computed(() => {
  if (is_center_base) return centerSurfaceClass(options.value)
  if (resolved.value === 'sheet') return ANCHORED_SHEET_CLASS

  return 'pointer-events-auto'
})

const surface_style = computed(() => {
  const z_index = { zIndex: last_seq.value * 2 }

  if (resolved.value !== 'anchored') return z_index

  return { ...anchored.style.value, ...z_index }
})

const receded = computed(() => isReceded(id))

provideLayerContext({
  placement: resolved,
  get entered() {
    return record.value?.entered ?? Promise.resolve()
  },
  close: (outcome) => store.remove(id, outcome, 'close'),
  dismiss: (reason = 'close') => void store.requestClose(id, reason),
  onCloseRequest: (fn) => {
    if (record.value) record.value.veto = fn
  }
})

onBeforeUnmount(leaveStack)

function onStackClose(reason: CloseReason) {
  if (!open) return

  emit('update:open', false)
  emit('close', reason)
}

function register() {
  if (record.value || weight === 'passive') return

  const closes_on = new Set(closesOn ?? DEFAULT_CLOSES_ON)
  const added = store.add({
    id,
    weight,
    placement,
    opener: opener ?? focusedOpener(),
    closes_on,
    passes_through: passesThrough,
    veto,
    onClose: onStackClose
  })

  last_seq.value = added.seq
}

function leaveStack() {
  if (layer || !record.value) return

  store.remove(id, undefined, 'close')
}

function syncOpen(wants: boolean) {
  if (layer || is_passive.value) return
  if (wants) return register()

  leaveStack()
}

function setSurface(el: unknown) {
  const element = el instanceof HTMLElement ? el : null
  surface.value = element

  if (!is_passive.value) store.setSurface(id, element ?? undefined)
}

function onSurfaceClick(e: MouseEvent) {
  if (!is_center_base || e.target !== e.currentTarget) return

  void store.requestClose(id, 'outside')
}

function enterAnchored(el: HTMLElement, done: () => void) {
  const look = anchored.look.value

  if (!look.pop) {
    void popoverFade(el, 0, 1, look.fade_ms).done.then(done)
    return
  }

  el.style.opacity = '0'
  void anchored
    .placed()
    .then(() => popoverPopIn(el).done)
    .then(done)
}

function leaveAnchored(el: HTMLElement, done: () => void) {
  const look = anchored.look.value
  const run = look.pop ? popoverPopOut(el) : popoverFade(el, 1, 0, look.fade_ms)

  void run.done.then(done)
}

function onEnter(el: Element, done: () => void) {
  const html_el = el as HTMLElement

  if (resolved.value === 'anchored') return enterAnchored(html_el, done)
  if (!is_center_base) return sheetEnter(html_el, done)

  const motion = centerMotion(options.value)
  void playEnter(html_el, motion, resolved.value === 'sheet').done.then(done)
}

function onAfterEnter() {
  record.value?.markEntered()
}

function onLeave(el: Element, done: () => void) {
  const html_el = el as HTMLElement

  if (resolved.value === 'anchored') return leaveAnchored(html_el, done)
  if (!is_center_base) return sheetLeave(html_el, done)

  const motion = centerMotion(options.value)
  void playLeave(html_el, motion, resolved.value === 'sheet').done.then(done)
}

watch(() => open, syncOpen, { immediate: true })
</script>

<template>
  <Teleport defer :to="target">
    <Transition
      appear
      :css="false"
      @enter="onEnter"
      @after-enter="onAfterEnter"
      @leave="onLeave"
      @after-leave="emit('after-leave')"
    >
      <div
        v-if="shown"
        :ref="setSurface"
        data-testid="overlay-layer"
        :data-overlay-id="id"
        :data-weight="resolved_weight"
        :data-placement="resolved"
        :data-sheet-flush="is_sheet_flush || undefined"
        :data-placement-base="is_center_base ? 'center' : 'anchored'"
        :data-scroll-live="resolved_weight === 'modal' ? undefined : ''"
        :data-receded="receded"
        :inert="receded"
        :class="surface_class"
        :style="surface_style"
        @click="onSurfaceClick"
      >
        <slot :placement="resolved" />
      </div>
    </Transition>
  </Teleport>
</template>
