<script setup lang="ts">
import { sessionPaneEnter, sessionPaneLeave } from '@/utils/animations/session-pane'
import { doneWhenSettled } from '@/utils/motion/interrupt'

export type DialogCardPagerProps = {
  mode?: 'in-out' | 'out-in'
  /** Skips the entering pane's pre-enter delay, for snappy reversible navigation. */
  instant?: boolean
}

const { mode, instant = false } = defineProps<DialogCardPagerProps>()

const emit = defineEmits<{
  (e: 'enter-start'): void
}>()

function onLeave(el: Element, done: () => void) {
  const fade = sessionPaneLeave(el as HTMLElement)

  doneWhenSettled(fade, done)
}

function onEnter(el: Element, done: () => void) {
  const enter = sessionPaneEnter({ instant, onStart: () => emit('enter-start') })
  const pop = enter(el as HTMLElement)

  doneWhenSettled(pop, done)
}
</script>

<template>
  <transition :css="false" :mode="mode" @leave="onLeave" @enter="onEnter">
    <slot></slot>
  </transition>
</template>
