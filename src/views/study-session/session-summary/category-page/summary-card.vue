<script setup lang="ts">
import { computed, ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import Card from '@/components/card/index.vue'
import UiRadio from '@/components/ui-kit/radio.vue'
import UiDropdownButton, {
  type DropdownOption
} from '@/components/ui-kit/dropdown-button/index.vue'
import { useStudySessionContext } from '@/views/study-session/composables/study-session-context'
import { usePressHold } from '@/composables/ui'
import { emitSfx } from '@/sfx/bus'
import type { StudyCard } from '@/views/study-session/session-progress'

type SummaryCardProps = { card: StudyCard }

const { card } = defineProps<SummaryCardProps>()

const { t } = useI18n()
const context = useStudySessionContext()
const { appearanceFor } = context.decks
const { is_selecting, selected_ids } = context.view

const side = ref<'front' | 'back'>('front')
const is_hovering = ref(false)
const dropdown = useTemplateRef<InstanceType<typeof UiDropdownButton>>('dropdown')
const options_hold = usePressHold()

const appearance = computed(() => appearanceFor(card.deck_id))
const selected = computed(() => selected_ids.value.includes(card.id))

const menu_options = computed<DropdownOption[]>(() => [
  { label: t('session-summary.item-options.select'), value: 'select', icon: 'data-check' },
  { label: t('session-summary.item-options.move'), value: 'move', icon: 'move-item' },
  { label: t('session-summary.item-options.edit'), value: 'edit', icon: 'edit' },
  { label: t('session-summary.item-options.delete'), value: 'delete', icon: 'delete' }
])

function onMenuSelect(option: DropdownOption) {
  if (option.value === 'select') {
    selectCard()
  } else if (option.value === 'move') {
    moveCard()
  } else if (option.value === 'edit') {
    context.dispatch({ type: 'intent', intent: { kind: 'summary-edit', card_id: card.id } })
  } else if (option.value === 'delete') {
    deleteCard()
  }
}

/** A touch hold opens the corner more-menu; desktop hovers it into view instead. */
function onPointerdown(event: PointerEvent) {
  if (is_selecting.value || event.pointerType === 'mouse') return

  options_hold.arm(event, () => dropdown.value?.show())
}

function onCardClick() {
  if (is_selecting.value) {
    selectCard()
    return
  }

  emitSfx(side.value === 'front' ? 'card.flip-away' : 'card.flip-back')
  side.value = side.value === 'front' ? 'back' : 'front'
}

function moveCard() {
  const target = { kind: 'card', card_id: card.id } as const

  context.dispatch({ type: 'intent', intent: { kind: 'move-cards', target } })
}

function deleteCard() {
  const target = { kind: 'card', card_id: card.id } as const

  context.dispatch({ type: 'intent', intent: { kind: 'delete-cards', target } })
}

function selectCard() {
  context.dispatch({ type: 'intent', intent: { kind: 'select-card', card_id: card.id } })
}
</script>

<template>
  <div
    data-testid="session-summary__card"
    class="group relative w-full"
    v-sfx="{ hover: is_selecting ? 'ui.hover' : undefined }"
    @mouseenter="is_hovering = true"
    @mouseleave="is_hovering = false"
    @pointerdown="onPointerdown"
  >
    <card
      :id="card.id"
      :deck_id="card.deck_id"
      :side="side"
      :front_text="card.front_text"
      :back_text="card.back_text"
      :front_image_path="card.front_image_path"
      :back_image_path="card.back_image_path"
      :card_attributes="appearance.card_attributes"
      class="cursor-pointer"
      @click="onCardClick"
    />

    <div v-if="is_selecting" class="absolute -top-1 -right-1 pointer-events-none">
      <ui-radio
        data-testid="session-summary__card-checkbox"
        data-palette="blue"
        :checked="selected"
        :active="is_hovering"
        class="outline-4 outline-surface"
      />
    </div>

    <ui-dropdown-button
      v-if="!is_selecting"
      ref="dropdown"
      data-testid="session-summary__card-menu"
      trigger-only
      :trigger-icon="dropdown?.open ? 'close' : 'more'"
      position="bottom-end"
      class="absolute -top-1 -right-1 opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto data-[active=true]:opacity-100 data-[active=true]:pointer-events-auto [&>button]:ring-4 [&>button]:ring-surface"
      :options="menu_options"
      @select="onMenuSelect"
    />
  </div>
</template>
