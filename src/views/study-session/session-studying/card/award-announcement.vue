<script setup lang="ts">
import Card from '@/components/card/index.vue'
import RewardCard from '@/components/reward-card/index.vue'
import { computed, onMounted, onUnmounted, ref, useTemplateRef } from 'vue'
import type { gsap } from 'gsap'
import { useI18n } from 'vue-i18n'
import { useMotionStore } from '@/stores/motion'
import { holdThenFlingUp } from '@/utils/animations/card-fling'
import { appearanceOf, labelOf, type AwardAnnouncement } from '../../award-announcement'
import type { DeckAppearance } from '../../deck-resolution'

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

const appearance = computed(() => appearanceOf(announcement.kind))

const label = computed(() => {
  const { key, params } = labelOf(announcement.kind)

  return t(key, params)
})

onMounted(() => {
  if (motion.prefers_reduced_motion) return announce()

  side.value = 'front'
})

onUnmounted(() => timeline?.kill())

function announce() {
  const el = card_ref.value?.$el as HTMLElement | undefined

  if (!el) return skipAnnouncement()

  timeline = holdThenFlingUp(el, {
    reduced: motion.prefers_reduced_motion,
    onExitStart: (seconds) => emit('exit-start', seconds)
  })
  timeline.eventCallback('onComplete', () => emit('done'))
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
      />
    </template>
  </card>
</template>
