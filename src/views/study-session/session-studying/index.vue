<script setup lang="ts">
import CardStage from './card/card-stage.vue'
import StudyCardScore from './study-card-score.vue'
import StudyLoadout from './study-loadout.vue'
import StudyOffer from './study-offer.vue'
import StudyPouch from './study-pouch.vue'
import { ref, useTemplateRef } from 'vue'
import { useStudySessionContext } from '../composables/study-session-context'
import { useCardScoreMotion } from '../composables/use-card-score-motion'
import { usePouchAnchor } from '../composables/pouch-anchor'
import { useMotionStore } from '@/stores/motion'
import { motionTransition } from '@/utils/motion/transition'
import { studyOfferEnter, studyOfferLeave } from '@/utils/animations/study-offer'
import { emitSfx } from '@/sfx/bus'

const { view } = useStudySessionContext()
const { active_card, pouch_open, pending_choice } = view
const motion = useMotionStore()

const host = useTemplateRef<HTMLElement>('host')
const label = useTemplateRef<InstanceType<typeof StudyCardScore>>('label')
const loadout = useTemplateRef<InstanceType<typeof StudyLoadout>>('loadout')
const held_card_id = ref<number | null>(null)
const card_away = ref(pending_choice.value !== null)
const pouch = usePouchAnchor(host)
const offer_swap = motionTransition(
  (el) => studyOfferEnter(el, { instant: motion.prefers_reduced_motion, tick: tickTile }),
  (el) => studyOfferLeave(el, { instant: motion.prefers_reduced_motion, tick: tickTile })
)

const { shown, visible } = useCardScoreMotion(
  {
    points: () => label.value?.points(),
    fortune: () => label.value?.fortune(),
    cards: () => loadout.value?.cards() ?? [],
    floaters: () => loadout.value?.floaters() ?? []
  },
  () => (card_away.value ? (active_card.value?.id ?? null) : held_card_id.value)
)

function tickTile() {
  void emitSfx('hand.tile')
}

function hold() {
  held_card_id.value = active_card.value?.id ?? null
}

function release() {
  held_card_id.value = null
}

function stowed() {
  card_away.value = true
}

function returned() {
  card_away.value = false
}
</script>

<template>
  <div ref="host" data-testid="session-studying" class="grid size-full">
    <div
      data-testid="session-flashcard"
      class="isolate grid h-full w-full grid-rows-[minmax(0,1fr)_auto] gap-(--study-main-gap) pb-(--dialog-foot-pb) [--study-main-gap:--spacing(4)] [grid-area:1/1]"
    >
      <div
        data-testid="study-session__main"
        class="flex min-h-0 w-full items-center justify-center [container-type:size]"
      >
        <div data-testid="study-session__card-area" class="relative grid w-full max-w-117">
          <card-stage
            class="w-full [grid-area:1/1]"
            @drag-start="hold"
            @drag-cancel="release"
            @drag-end="release"
            @stowed="stowed"
            @returned="returned"
          />
          <div
            v-if="pending_choice"
            data-testid="study-session__card-room"
            aria-hidden="true"
            class="invisible aspect-(--aspect-card) w-(--card-w-full) justify-self-center [grid-area:1/1]"
          />
          <Transition :css="false" @enter="offer_swap.onEnter" @leave="offer_swap.onLeave">
            <study-offer
              v-if="pending_choice"
              class="[grid-area:1/1]"
              :offer="pending_choice.cards"
            />
          </Transition>
          <study-card-score
            ref="label"
            class="absolute top-full right-[calc(50%-var(--card-w-full)/2+--spacing(15))] mt-2"
            :shown="shown"
            :visible="visible"
          />
        </div>
      </div>
      <study-loadout ref="loadout" />
    </div>
    <Transition :css="false" @enter="pouch.swap.onEnter" @leave="pouch.swap.onLeave">
      <study-pouch
        v-if="pouch_open"
        class="relative"
        :class="pouch.placement.value"
        :style="pouch.style.value"
      />
    </Transition>
  </div>
</template>
