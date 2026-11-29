import { computed, onUnmounted, ref, watch, type ComputedRef } from 'vue'
import type { StudyCard } from '../session-progress'
import { emitSfx } from '@/sfx/bus'

type CardHandoffOptions = {
  next_card: ComputedRef<StudyCard | undefined>
  active_card: ComputedRef<StudyCard | undefined>
}

export function useCardHandoff({ next_card, active_card }: CardHandoffOptions) {
  const next_card_side = ref<CardSide>('cover')
  const handoff = ref(false)

  let resolveFlip: (() => void) | null = null

  const preview_card = computed(() => (handoff.value ? active_card.value : next_card.value))

  onUnmounted(() => resolveFlip?.())

  function onNextCardFlipped() {
    resolveFlip?.()
    resolveFlip = null
    endHandoff()
  }

  function settleFlip() {
    if (resolveFlip) onNextCardFlipped()
  }

  function startHandoff() {
    handoff.value = true
  }

  function endHandoff() {
    handoff.value = false
  }

  function awaitFlip(side: 'front' | 'back') {
    emitSfx('nav.page-forward')
    next_card_side.value = side
    return new Promise<void>((resolve) => {
      resolveFlip = resolve
    }).then(() => {
      next_card_side.value = 'cover'
    })
  }

  watch(() => preview_card.value?.id, settleFlip)

  return {
    next_card_side,
    preview_card,
    handoff,
    onNextCardFlipped,
    settleFlip,
    startHandoff,
    endHandoff,
    awaitFlip
  }
}
