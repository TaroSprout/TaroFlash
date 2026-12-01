<script setup lang="ts">
import { computed, onBeforeUnmount, ref, shallowRef, toRef, watch } from 'vue'
import { overlayTarget, PASSIVE_LAYER } from '@/layout-context'
import uid from '@/utils/uid'
import { focusedOpener } from './opener'
import { useOverlayStore } from './stack'
import { provideLayerContext } from './context'
import { isReceded } from './behaviors/recede'
import {
  anchoredOf,
  basePlacementOf,
  dockedOf,
  isPlaceable,
  sheetPointOf,
  useResolvedPlacement,
  useSheetFlush
} from './placement/resolve'
import { centerSurfaceClass } from './placement/center'
import { useAnchoredPlacement } from './placement/anchored'
import { DOCKED_SURFACE_CLASS, useDockedPlacement } from './placement/docked'
import { ANCHORED_SHEET_CLASS } from './placement/sheet'
import { useLayerTransitions } from './layer-transitions'
import {
  DEFAULT_CLOSES_ON,
  type CloseReason,
  type Layer,
  type LayerMotion,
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
  layerId?: string
  keepMounted?: boolean
  motion?: LayerMotion
}

const {
  open = false,
  weight,
  placement = 'center',
  closesOn,
  opener,
  passesThrough,
  veto,
  layer,
  layerId,
  keepMounted = false,
  motion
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

const id = layer?.id ?? layerId ?? uid()
const is_bound = !!layer || !!layerId
const surface = shallowRef<HTMLElement | null>(null)
const last_seq = ref(layer?.seq ?? 0)

const options = toRef(() => layer?.placement ?? placement)
const resolved = useResolvedPlacement(() => options.value)
const resolved_weight = toRef((): LayerWeight => layer?.weight ?? weight)
const is_passive = toRef(() => resolved_weight.value === 'passive')
const record = toRef(() => store.find(id))
const shown = toRef(() => (is_passive.value ? open : !!record.value) && isPlaceable(options.value))
const point = sheetPointOf(options.value)
const is_sheet_flush = useSheetFlush(point)
const is_center_base = basePlacementOf(options.value) === 'center'

const anchored = useAnchoredPlacement(
  () => anchoredOf(options.value),
  surface,
  () => shown.value && resolved.value === 'anchored'
)

const docked = dockedOf(options.value)
  ? useDockedPlacement(
      () => dockedOf(options.value),
      surface,
      () => shown.value && resolved.value === 'docked'
    )
  : undefined

const { onEnter, onLeave } = useLayerTransitions({
  options,
  resolved,
  is_center_base,
  anchored,
  docked,
  motion: () => motion
})

const target = computed(() => overlayTarget(is_passive.value ? PASSIVE_LAYER : 'stack'))

const surface_class = computed(() => {
  if (is_center_base) return centerSurfaceClass(options.value)
  if (resolved.value === 'sheet') return ANCHORED_SHEET_CLASS
  if (docked) return DOCKED_SURFACE_CLASS

  return 'pointer-events-auto'
})

const surface_style = computed(() => {
  const z_index = { zIndex: last_seq.value * 2 }

  if (docked && resolved.value === 'docked') return { ...docked.style.value, ...z_index }
  if (resolved.value !== 'anchored') return z_index

  return { ...anchored.style.value, ...z_index }
})

const receded = computed(() => isReceded(id))

const surface_attrs = computed(() => ({
  'data-testid': 'overlay-layer',
  'data-overlay-id': id,
  'data-weight': resolved_weight.value,
  'data-placement': resolved.value,
  'data-sheet-flush': is_sheet_flush.value || undefined,
  'data-placement-base': is_center_base ? 'center' : 'anchored',
  'data-scroll-live': resolved_weight.value === 'modal' ? undefined : '',
  'data-receded': receded.value,
  inert: receded.value,
  class: surface_class.value,
  style: surface_style.value
}))

provideLayerContext({
  placement: resolved,
  placement_option: options,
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
  if (is_bound || !record.value) return

  store.remove(id, undefined, 'close')
}

function syncSeq(current: Layer | undefined) {
  if (current) last_seq.value = current.seq
}

function syncOpen(wants: boolean) {
  if (is_bound || is_passive.value) return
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

function onAfterEnter() {
  record.value?.markEntered()
}

watch(() => open, syncOpen, { immediate: true })
watch(record, syncSeq, { immediate: true })
</script>

<template>
  <Teleport defer :to="target">
    <Transition
      v-if="keepMounted"
      :css="false"
      @enter="onEnter"
      @after-enter="onAfterEnter"
      @leave="onLeave"
      @after-leave="emit('after-leave')"
    >
      <div v-show="shown" :ref="setSurface" v-bind="surface_attrs" @click="onSurfaceClick">
        <slot :placement="resolved" />
      </div>
    </Transition>
    <Transition
      v-else
      appear
      :css="false"
      @enter="onEnter"
      @after-enter="onAfterEnter"
      @leave="onLeave"
      @after-leave="emit('after-leave')"
    >
      <div v-if="shown" :ref="setSurface" v-bind="surface_attrs" @click="onSurfaceClick">
        <slot :placement="resolved" />
      </div>
    </Transition>
  </Teleport>
</template>
