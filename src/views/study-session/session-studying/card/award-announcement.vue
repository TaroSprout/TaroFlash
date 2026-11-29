<script setup lang="ts">
import Card from '@/components/card/index.vue'
import RewardCard, { appearanceOf } from '@/components/reward-card/index.vue'
import UiIcon from '@/components/ui-kit/icon.vue'
import { computed, onMounted, onUnmounted, ref, useTemplateRef } from 'vue'
import type { gsap } from 'gsap'
import { useI18n } from 'vue-i18n'
import { emitSfx } from '@/sfx/bus'
import { useMotionStore } from '@/stores/motion'
import { holdThenFlingUp } from '@/utils/animations/card-fling'
import { labelOf, type AwardAnnouncement } from '../../award-announcement'
import type { DeckAppearance } from '../../deck-resolution'
import PayoutPaperclipsAmount from '../../session-payout/payout-paperclips-amount.vue'
import { dealSfx } from '../../session-payout/payout'

type AwardAnnouncementProps = {
  announcement: AwardAnnouncement
  cover: DeckAppearance
}

const { announcement, cover } = defineProps<AwardAnnouncementProps>()

const emit = defineEmits<{
  (e: 'exit-start', seconds: number): void
  (e: 'done'): void
}>()

const { t } = useI18n()
const motion = useMotionStore()

const card_ref = useTemplateRef<InstanceType<typeof Card>>('card_ref')
const side = ref<CardSide>(motion.prefers_reduced_motion ? 'front' : 'cover')

let timeline: gsap.core.Timeline | undefined

const appearance = computed(() => appearanceOf(announcement.reward))

const label = computed(() => {
  const { key, params } = labelOf(announcement.reward)

  return t(key, params)
})

onMounted(() => {
  emitSfx('nav.page-forward')

  if (motion.prefers_reduced_motion) return announce()

  side.value = 'front'
})

onUnmounted(() => timeline?.kill())

function announce() {
  const el = card_ref.value?.$el as HTMLElement | undefined

  if (!el) return skipAnnouncement()

  timeline = holdThenFlingUp(el, {
    reduced: motion.prefers_reduced_motion,
    onExitStart: startExit
  })
  timeline.eventCallback('onComplete', () => emit('done'))
}

function startExit(seconds: number) {
  const exit_sfx = dealSfx(announcement.step)

  emitSfx(exit_sfx)
  emit('exit-start', seconds)
}

function skipAnnouncement() {
  emit('exit-start', 0)
  emit('done')
}
</script>

<template>
  <card
    ref="card_ref"
    :key="announcement.key"
    data-testid="award-announcement"
    class="pointer-events-none w-(--card-w-full)"
    :side="side"
    :cover_config="cover.cover_config"
    :card_attributes="cover.card_attributes"
    @flip-complete="announce"
  >
    <template #front>
      <reward-card
        data-testid="award-announcement__reward"
        :data-palette="appearance.palette"
        :finish="appearance.finish"
        :label="label"
        front
        class="[--cw:var(--card-w-full)]"
      >
        <template #medal>
          <ui-icon src="paperclip" class="size-[62%] overflow-visible" />
        </template>

        <template #index>
          <payout-paperclips-amount :amount="announcement.amount" />
        </template>
      </reward-card>
    </template>
  </card>
</template>
