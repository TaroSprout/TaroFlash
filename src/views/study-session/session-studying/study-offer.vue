<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import UiButton from '@/components/ui-kit/button/index.vue'
import UiTappable from '@/components/ui-kit/tappable.vue'
import HandTile from '../session-hand/hand-tile.vue'
import {
  handTileViewsOf,
  offerCardsOf,
  tileJitterOf,
  type HandTileView,
  type TileJitter
} from '../session-hand/hand-tiles'
import type { OfferedCard } from '../session-hand-play'
import type { SfxOptions } from '@/sfx/roles'
import { useEventListener } from '@/composables/ui'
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
const KEPT_PRESS = '[data-offer-card], [data-offer-choose], [data-pouch-card]'

const { view, dispatch, decks: resolution } = useStudySessionContext()
const { cards, decks } = view
const { t } = useI18n()
const motion = useMotionStore()
const opened_at = new Date()
const chosen_id = ref<number | null>(null)
const root = useTemplateRef<HTMLElement>('root')
const choose_swap = motionTransition(
  (el) => offerChooseEnter(el, { instant: motion.prefers_reduced_motion }),
  (el) => offerChooseLeave(el, { instant: motion.prefers_reduced_motion })
)

useEventListener(document, 'pointerdown', onPress)

const offered = computed<OfferCardView[]>(() => {
  const picked = offerCardsOf(offer, cards.value)
  const views = handTileViewsOf(picked, decks.value, {
    schedulerFor: resolution.schedulerFor,
    at: opened_at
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

const stacked = computed(() => {
  const chosen_at = offered.value.findIndex((card) => card.card_id === chosen_id.value)

  if (chosen_at < 0) return [...offered.value].reverse()

  return offered.value
    .map((card, index) => ({ card, depth: depthFrom(index, chosen_at) }))
    .sort((a, b) => b.depth - a.depth)
    .map(({ card }) => card)
})

const chosen = computed(() => offered.value.find((card) => card.card_id === chosen_id.value))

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

async function choose(card_id: number) {
  const before = stackIds()

  chosen_id.value = card_id

  const moved = stackIds().filter((id, index) => before[index] !== id)

  await nextTick()
  dipCards(moved)
}

function stackIds(): number[] {
  return stacked.value.map((card) => card.card_id)
}

function dipCards(card_ids: number[]) {
  const risers = card_ids.flatMap((card_id) => riserOf(card_id) ?? [])

  if (risers.length === 0) return

  offerCardsRestack(risers, { instant: motion.prefers_reduced_motion })
}

function riserOf(card_id: number): HTMLElement | null {
  const selector = `[data-card-id="${card_id}"] [data-offer-rise]`

  return root.value?.querySelector<HTMLElement>(selector) ?? null
}

function pick() {
  if (chosen_id.value === null) return

  dispatch({ type: 'intent', intent: { kind: 'pick-offer', card_id: chosen_id.value } })
}

function onPress(event: PointerEvent) {
  const target = event.target

  if (!(target instanceof Element) || target.closest(KEPT_PRESS)) return

  dispatch({ type: 'intent', intent: { kind: 'cancel-offer' } })
}
</script>

<template>
  <div
    ref="root"
    data-testid="study-offer"
    role="group"
    :aria-label="t('study-session.studying.offer-label')"
    class="grid items-center justify-items-center [--hand-tile-stats-nudge:--spacing(2)] [--hand-tile-stats-zoom:1.4] [--offer-card-w:calc(var(--card-w-full)*0.8)]"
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
          class="block w-full cursor-pointer drop-shadow-xs duration-150 ease-out pointer-fine:transition-[translate] pointer-fine:hover:-translate-y-(--travel-8)"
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
        :key="chosen.card_id"
        data-testid="study-offer__choose-slot"
        class="pointer-events-none relative aspect-(--aspect-card)"
        :class="PLACED"
        :style="placementOf(chosen)"
      >
        <div
          data-testid="study-offer__choose-anchor"
          data-offer-choose
          class="pointer-events-auto absolute top-full left-1/2 mt-4 -translate-x-1/2"
        >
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
