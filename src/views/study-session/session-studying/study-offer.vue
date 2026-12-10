<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import UiTappable from '@/components/ui-kit/tappable.vue'
import HandTile from '../session-hand/hand-tile.vue'
import { handTileViewsOf, offerCardsOf } from '../session-hand/hand-tiles'
import type { OfferedCard } from '../session-hand-play'
import type { SfxOptions } from '@/sfx/roles'
import { useStudySessionContext } from '../composables/study-session-context'

type StudyOfferProps = {
  offer: OfferedCard[]
}

const { offer } = defineProps<StudyOfferProps>()

const PICK_SFX: SfxOptions = { press: 'ui.select' }

const { view, dispatch, decks: resolution } = useStudySessionContext()
const { cards, decks } = view
const { t } = useI18n()
const opened_at = new Date()

const tiles = computed(() => {
  const offered = offerCardsOf(offer, cards.value)

  return handTileViewsOf(offered, decks.value, {
    schedulerFor: resolution.schedulerFor,
    at: opened_at
  })
})

function pick(card_id: number) {
  dispatch({ type: 'intent', intent: { kind: 'pick-offer', card_id } })
}
</script>

<template>
  <div
    data-testid="study-offer"
    role="group"
    :aria-label="t('study-session.studying.offer-label')"
    class="flex justify-center gap-2 [--offer-tile-w:--spacing(20)]"
  >
    <ui-tappable
      v-for="(tile, index) in tiles"
      :key="tile.card_id"
      data-testid="study-offer__tile"
      data-offer-tile
      :data-card-id="tile.card_id"
      :aria-label="t('study-session.studying.offer-pick-label', { position: index + 1 })"
      :bgx="false"
      :sfx="PICK_SFX"
      class="block w-(--offer-tile-w) cursor-pointer"
      @tap="pick(tile.card_id)"
    >
      <hand-tile :cover="tile.cover" :tilt="tile.tilt" :order="tile.order" :stats="tile.stats" />
    </ui-tappable>
  </div>
</template>
