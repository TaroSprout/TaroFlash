<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { HAND_POWER_UPS, isHandKey } from '@shared/powerups'
import type { ItemKey } from '@shared/items'
import HandPouchList, { type PouchListCard } from '../session-hand/hand-pouch-list.vue'
import { useStudySessionContext } from '../composables/study-session-context'

const { view, dispatch } = useStudySessionContext()
const { hand_charges, hand_playable, pending_choice } = view
const { t } = useI18n()

const cards = computed<PouchListCard[]>(() =>
  HAND_POWER_UPS.flatMap(({ item: { key } }) => {
    const count = hand_charges.value[key] ?? 0

    if (count <= 0) return []

    const name = t(`shop.item.${key}.name`)
    const action_label = t('study-session.studying.pouch-play-label', { name })
    const count_label = t('shop.item-row.owned-label', { count })

    const active = pending_choice.value?.key === key
    const dimmed = !active && !hand_playable.value[key]

    return [{ key, action_label, count_label, dimmed, active }]
  })
)

function play(key: ItemKey) {
  if (!isHandKey(key)) return

  dispatch({ type: 'intent', intent: { kind: 'power-up', act: { kind: 'play', key } } })
}
</script>

<template>
  <hand-pouch-list
    :cards="cards"
    :label="t('study-session.studying.pouch-list-label')"
    @pick="play"
  />
</template>
