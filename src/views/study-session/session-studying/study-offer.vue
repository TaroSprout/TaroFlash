<script setup lang="ts">
import { computed, onBeforeUnmount, ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import type { gsap } from 'gsap'
import UiButton from '@/components/ui-kit/button/index.vue'
import UiTappable from '@/components/ui-kit/tappable.vue'
import HandTile from '../session-hand/hand-tile.vue'
import {
  handTileViewsOf,
  offerCardsOf,
  tileJitterOf,
  JITTER_Y_PX,
  MAX_TILT_DEG,
  type HandTileView,
  type TileJitter
} from '../session-hand/hand-tiles'
import type { OfferedCard } from '../machine/session-powerup-view'
import { tuckOffsets, type TuckSize } from '@/utils/animations/offer-tuck'
import type { SfxOptions } from '@/sfx/roles'
import { useEventListener } from '@/composables/ui'
import { emitSfx } from '@/sfx/bus'
import { useMotionStore } from '@/stores/motion'
import { motionTransition } from '@/utils/motion/transition'
import {
  offerCardsRestack,
  offerChooseEnter,
  offerChooseLeave
} from '@/utils/animations/study-offer'
import { useStudySessionContext } from '../composables/study-session-context'

type StudyOfferProps = {
  offer: OfferedCard[]
}

type OfferCardView = HandTileView & {
  position: number
  shift: number
  jitter: TileJitter
}

const { offer } = defineProps<StudyOfferProps>()

const OFFER_SPREAD = 0.36
const OFFER_TILT_GAIN = 2
const RIGHT_TIE_BREAK = 0.5
const CHOOSE_SFX: SfxOptions = { press: 'ui.select' }
const PLACED =
  'w-(--offer-card-w) translate-x-[calc(var(--offer-card-w)*var(--offer-shift)+var(--offer-jitter-x))] translate-y-(--offer-jitter-y) [grid-area:1/1]'
const OFFER_CARD = '[data-offer-card]'
const CHOOSE_PLACEMENT = {
  '--offer-reach-y': `${JITTER_Y_PX}px`,
  '--offer-tilt-max': `${MAX_TILT_DEG * OFFER_TILT_GAIN}deg`,
  '--offer-low':
    'calc(50% + var(--offer-card-w) / (var(--aspect-card)) / 2 + var(--offer-reach-y) + var(--offer-card-w) * sin(var(--offer-tilt-max)) / 2)',
  '--offer-floor': 'calc(50% + 50cqh + var(--study-main-gap))',
  '--offer-choose-y': 'calc((var(--offer-low) + var(--offer-floor)) / 2)'
}
const KEPT_PRESS = '[data-offer-card], [data-offer-choose], [data-pouch-card]'

const { view, dispatch, decks: resolution } = useStudySessionContext()
const { cards, decks, overdue_ids } = view
const { t } = useI18n()
const motion = useMotionStore()
const opened_at = new Date()
const chosen_id = ref<number | null>(null)
const stacked_by = ref<number | null>(null)
const root = useTemplateRef<HTMLElement>('root')
const choose_swap = motionTransition(
  (el) => offerChooseEnter(el, { instant: motion.prefers_reduced_motion }),
  (el) => offerChooseLeave(el, { instant: motion.prefers_reduced_motion })
)

let restack: gsap.core.Timeline | null = null
let dipping: HTMLElement[] = []

useEventListener(document, 'pointerdown', onPress)

const offered = computed<OfferCardView[]>(() => {
  const picked = offerCardsOf(offer, cards.value)
  const views = handTileViewsOf(picked, decks.value, {
    schedulerFor: resolution.schedulerFor,
    at: opened_at,
    overdue_ids: overdue_ids.value
  })
  const middle = (views.length - 1) / 2

  return views.map((tile, index) => ({
    ...tile,
    tilt: tile.tilt * OFFER_TILT_GAIN,
    position: index + 1,
    shift: (index - middle) * OFFER_SPREAD,
    jitter: tileJitterOf(tile.card_id)
  }))
})

const stacked = computed(() => stackFor(stacked_by.value))

const chosen = computed(() => offered.value.find((card) => card.card_id === chosen_id.value))

onBeforeUnmount(() => restack?.kill())

function isDimmed(card: OfferCardView): boolean {
  return chosen_id.value !== null && card.card_id !== chosen_id.value
}

function stackFor(top_id: number | null): OfferCardView[] {
  const chosen_at = offered.value.findIndex((card) => card.card_id === top_id)

  if (chosen_at < 0) return [...offered.value].reverse()

  return offered.value
    .map((card, index) => ({ card, depth: depthFrom(index, chosen_at) }))
    .sort((a, b) => b.depth - a.depth)
    .map(({ card }) => card)
}

function depthFrom(index: number, chosen_at: number): number {
  const distance = Math.abs(index - chosen_at)
  const right_of_chosen = index > chosen_at ? RIGHT_TIE_BREAK : 0

  return distance + right_of_chosen
}

function placementOf(card: OfferCardView): Record<string, string | number> {
  return {
    '--offer-shift': card.shift,
    '--offer-jitter-x': `${card.jitter.x}px`,
    '--offer-jitter-y': `${card.jitter.y}px`
  }
}

function choose(card_id: number) {
  chosen_id.value = card_id

  const offsets = tuckOffsetsFor(card_id)
  const risers = dippingWith(offsets)

  restack?.kill()

  if (motion.prefers_reduced_motion || risers.length === 0) return settleStack()

  const apart = risers.map((riser) => apartOf(riser, offsets))

  dipping = risers
  restack = offerCardsRestack(risers, { apart, onBottom: applyStack, onDone: settleStack })
}

function tuckOffsetsFor(card_id: number): Map<number, number> {
  const tucks = offered.value.map((card) => ({ ...card, jitter_x: card.jitter.x }))
  const before = stackIds(stacked.value)
  const next = stackFor(card_id)
  const after = stackIds(next)
  const size = cardSize()

  return tuckOffsets(tucks, { before, after }, size)
}

function dippingWith(offsets: Map<number, number>): HTMLElement[] {
  const ids = [...offsets.keys()]
  const tucked = ids.flatMap((id) => riserOf(id) ?? [])
  const all = [...dipping, ...tucked]

  return [...new Set(all)]
}

function apartOf(riser: HTMLElement, offsets: Map<number, number>): number {
  const card_id = cardIdOf(riser)

  return offsets.get(card_id) ?? 0
}

function stackIds(stack: OfferCardView[]): number[] {
  return stack.map((card) => card.card_id)
}

function cardSize(): TuckSize {
  const card = root.value?.querySelector<HTMLElement>(OFFER_CARD)

  return { width: card?.offsetWidth ?? 0, height: card?.offsetHeight ?? 0 }
}

function cardIdOf(riser: HTMLElement): number {
  return Number(riser.closest<HTMLElement>(OFFER_CARD)?.dataset.cardId)
}

function applyStack() {
  const before = stackIds(stacked.value)

  stacked_by.value = chosen_id.value

  const after = stackIds(stacked.value)

  if (after.join() !== before.join()) void emitSfx('card.shuffle')
}

function settleStack() {
  applyStack()
  restack = null
  dipping = []
}

function riserOf(card_id: number): HTMLElement | null {
  const selector = `[data-card-id="${card_id}"] [data-offer-rise]`

  return root.value?.querySelector<HTMLElement>(selector) ?? null
}

function pick() {
  if (chosen_id.value === null) return

  const option = chosen_id.value

  dispatch({ type: 'intent', intent: { kind: 'power-up', act: { kind: 'choose', option } } })
}

function onPress(event: PointerEvent) {
  const target = event.target

  if (!(target instanceof Element) || target.closest(KEPT_PRESS)) return

  dispatch({ type: 'intent', intent: { kind: 'power-up', act: { kind: 'dismiss' } } })
}
</script>

<template>
  <div
    ref="root"
    data-testid="study-offer"
    role="group"
    :aria-label="t('study-session.studying.offer-label')"
    class="relative grid items-center justify-items-center [--hand-tile-stats-nudge:--spacing(2)] [--hand-tile-stats-zoom:1.4] [--offer-card-w:calc(var(--card-w-full)*0.8)]"
    :style="CHOOSE_PLACEMENT"
  >
    <div
      v-for="card in stacked"
      :key="card.card_id"
      data-testid="study-offer__card"
      data-offer-card
      :data-card-id="card.card_id"
      :data-active="card.card_id === chosen_id"
      class="relative"
      :class="PLACED"
      :style="placementOf(card)"
    >
      <div data-testid="study-offer__rise" data-offer-rise>
        <ui-tappable
          data-testid="study-offer__tile"
          :aria-label="t('study-session.studying.offer-card-label', { position: card.position })"
          :aria-pressed="card.card_id === chosen_id"
          :bgx="false"
          :sfx="CHOOSE_SFX"
          :data-dimmed="isDimmed(card)"
          class="block w-full cursor-pointer brightness-100 drop-shadow-xs transition-[translate,filter] duration-150 ease-out data-[dimmed=true]:brightness-80 data-[dimmed=true]:drop-shadow-transparent pointer-fine:hover:-translate-y-(--travel-8)"
          @tap="choose(card.card_id)"
        >
          <hand-tile
            :cover="card.cover"
            :tilt="card.tilt"
            :order="card.order"
            :stats="card.stats"
          />
        </ui-tappable>
      </div>
    </div>
    <Transition :css="false" @enter="choose_swap.onEnter" @leave="choose_swap.onLeave">
      <div
        v-if="chosen"
        data-testid="study-offer__choose-slot"
        class="absolute top-(--offer-choose-y) left-1/2 -translate-1/2"
      >
        <div data-testid="study-offer__choose-anchor" data-offer-choose>
          <ui-button
            data-testid="study-offer__choose"
            icon-left="open-hand"
            :sfx="CHOOSE_SFX"
            @press="pick"
          >
            {{ t('study-session.studying.offer-choose-button') }}
          </ui-button>
        </div>
      </div>
    </Transition>
  </div>
</template>
