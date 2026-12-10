<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import UiButton from '@/components/ui-kit/button/index.vue'
import UiTappable from '@/components/ui-kit/tappable.vue'
import HandTile from '../session-hand/hand-tile.vue'
import { handTileViewsOf, offerCardsOf, type HandTileView } from '../session-hand/hand-tiles'
import type { OfferedCard } from '../session-hand-play'
import type { SfxOptions } from '@/sfx/roles'
import { useEventListener } from '@/composables/ui'
import { useStudySessionContext } from '../composables/study-session-context'

type StudyOfferProps = {
  offer: OfferedCard[]
}

type OfferCardView = HandTileView & {
  position: number
  shift: number
}

const { offer } = defineProps<StudyOfferProps>()

const OFFER_SPREAD = 0.24
const CHOOSE_SFX: SfxOptions = { press: 'ui.select' }
const KEPT_PRESS = '[data-offer-card], [data-pouch-card]'

const { view, dispatch, decks: resolution } = useStudySessionContext()
const { cards, decks } = view
const { t } = useI18n()
const opened_at = new Date()
const chosen_id = ref<number | null>(null)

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
    position: index + 1,
    shift: (index - middle) * OFFER_SPREAD
  }))
})

const stacked = computed(() => {
  const rest = offered.value.filter((card) => card.card_id !== chosen_id.value)
  const front = offered.value.filter((card) => card.card_id === chosen_id.value)

  return [...rest, ...front]
})

function choose(card_id: number) {
  chosen_id.value = card_id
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
    data-testid="study-offer"
    role="group"
    :aria-label="t('study-session.studying.offer-label')"
    class="grid justify-items-center"
  >
    <div
      v-for="card in stacked"
      :key="card.card_id"
      data-testid="study-offer__card"
      data-offer-card
      :data-card-id="card.card_id"
      :data-active="card.card_id === chosen_id"
      class="relative w-(--card-w-full) translate-x-[calc(var(--card-w-full)*var(--offer-shift))] [grid-area:1/1]"
      :style="{ '--offer-shift': card.shift }"
    >
      <ui-tappable
        data-testid="study-offer__tile"
        :aria-label="t('study-session.studying.offer-card-label', { position: card.position })"
        :aria-pressed="card.card_id === chosen_id"
        :bgx="false"
        :sfx="CHOOSE_SFX"
        class="block w-full cursor-pointer"
        @tap="choose(card.card_id)"
      >
        <hand-tile :cover="card.cover" :tilt="card.tilt" :order="card.order" :stats="card.stats" />
      </ui-tappable>
      <ui-button
        v-if="card.card_id === chosen_id"
        data-testid="study-offer__choose"
        class="absolute top-full left-1/2 mt-4 -translate-x-1/2"
        :sfx="CHOOSE_SFX"
        @press="pick"
      >
        {{ t('study-session.studying.offer-choose-button') }}
      </ui-button>
    </div>
  </div>
</template>
