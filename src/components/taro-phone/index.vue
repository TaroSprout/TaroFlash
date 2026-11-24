<script setup lang="ts">
import { computed, onBeforeUnmount, useTemplateRef } from 'vue'
import { useShortcuts } from '@/stores/shortcuts'
import { useMatchMedia } from '@/platform/media-query'
import { isDockModeOn } from '@/composables/dock-mode'
import { useLayoutContext } from '@/layout-context'
import { useTaroPhoneStore } from '@/stores/taro-phone'
import { isDockPopoverLive, useDockPopover } from '@/composables/dock'
import AnchoredPopover from '@/components/layout-kit/anchored-popover/index.vue'
import TaroPhoneBase from '@/components/taro-phone/taro-phone-base.vue'
import {
  slideDownBlurIn,
  slideUpBlurOut,
  slideUpBlurIn,
  slideDownBlurOut
} from '@/utils/animations/phone'

const PHONE_MOTION = { enter: onOpenBasePhone, leave: onCloseBasePhone }

const shortcuts = useShortcuts('taro-phone', { priority: 'background' })
const is_pointer_coarse = useMatchMedia('coarse')
const { answer } = useLayoutContext()
const store = useTaroPhoneStore()
const phone_base = useTemplateRef<InstanceType<typeof TaroPhoneBase>>('phone-base')
const popover = useDockPopover('taro-phone', panelElement, { covers_key: true })

const popover_motion = computed(() =>
  answer.value?.layout_mode === 'side-dock' ? PHONE_MOTION : undefined
)

store.bind({ popover })

shortcuts.register({
  combo: 'esc',
  when: opensOnEsc,
  handler: store.open
})

onBeforeUnmount(() => store.bind(null))

function panelElement(): HTMLElement | null {
  return phone_base.value?.$el ?? null
}

function opensOnEsc() {
  return !store.is_open && !isDockModeOn() && isDockPopoverLive('taro-phone')
}

function onOpenBasePhone(el: Element, done: () => void) {
  const animation = is_pointer_coarse.value ? slideDownBlurIn : slideUpBlurIn
  animation(el, done)
}

function onCloseBasePhone(el: Element, done: () => void) {
  const animation = is_pointer_coarse.value ? slideUpBlurOut : slideDownBlurOut
  animation(el, done)
}
</script>

<template>
  <anchored-popover name="taro-phone" :motion="popover_motion">
    <taro-phone-base ref="phone-base" @close="store.close" />
  </anchored-popover>
</template>

<style>
:root[data-motion='full'] [data-phone-blur] {
  --phone-duration: 100ms;
}

/* Ramps to blurred on its own curve, not the fade's — sharing one would resolve
   the blur in lockstep with opacity and hide it behind the motion. */
:root[data-motion='full'] [data-phone-blur='true'] {
  filter: blur(12px);

  transition: filter var(--phone-duration) cubic-bezier(0.22, 1, 0.36, 1);
}

/* Clears the blur on its own curve too, decoupled from `true`'s and the fade's. */
:root[data-motion='full'] [data-phone-blur='false'] {
  transition: filter var(--phone-duration) cubic-bezier(0.4, 0, 1, 1);
}
</style>
