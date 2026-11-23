<script setup lang="ts">
import { computed, onBeforeUnmount, useTemplateRef } from 'vue'
import { useShortcuts } from '@/stores/shortcuts'
import { useMatchMedia } from '@/platform/media-query'
import { isDockModeOn } from '@/composables/dock-mode'
import { useLayoutContext } from '@/layout-context'
import { useTaroPhoneStore } from '@/stores/taro-phone'
import { isDockPopoverLive, useDockPopover, useDockPopoverOpener } from '@/composables/dock'
import AnchoredPopover from '@/components/layout-kit/anchored-popover/index.vue'
import TaroPhoneSm from '@/components/taro-phone/taro-phone-sm.vue'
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
const phone_sm = useTemplateRef<InstanceType<typeof TaroPhoneSm>>('phone-sm')
const popover = useDockPopover('taro-phone', panelElement, { covers_key: true })
useDockPopoverOpener('taro-phone', smallPhoneElement)

const is_desktop = computed(() => answer.value?.layout_mode === 'desktop')
const popover_motion = computed(() =>
  answer.value?.layout_mode === 'side-dock' ? PHONE_MOTION : undefined
)

store.bind({ popover, is_desktop: () => is_desktop.value })

shortcuts.register({
  combo: 'esc',
  when: opensOnEsc,
  handler: store.open
})

onBeforeUnmount(() => store.bind(null))

function panelElement(): HTMLElement | null {
  return phone_base.value?.$el ?? null
}

function smallPhoneElement(): HTMLElement | null {
  return phone_sm.value?.$el ?? null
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

function onOpenPhoneSm(el: Element, done: () => void) {
  slideUpBlurIn(el, done)
}

function onClosePhoneSm(el: Element, done: () => void) {
  slideDownBlurOut(el, done)
}
</script>

<template>
  <div
    v-if="is_desktop"
    data-testid="phone-stage"
    class="fixed inset-0 z-100 flex justify-center pointer-events-none pt-safe-0 pb-safe-0"
  >
    <div
      data-testid="phone-dock"
      class="w-full max-w-(--content-max) flex items-center justify-center mx-safe-(--content-padding) relative"
    >
      <transition :css="false" @enter="onOpenBasePhone" @leave="onCloseBasePhone">
        <taro-phone-base
          v-if="store.is_open"
          ref="phone-base"
          class="absolute top-7 right-0 z-10"
          @close="store.close"
        />
      </transition>

      <transition :css="false" @enter="onOpenPhoneSm" @leave="onClosePhoneSm">
        <taro-phone-sm v-show="!store.is_open" ref="phone-sm" class="absolute top-0 right-0 mt-1" />
      </transition>
    </div>
  </div>

  <anchored-popover v-else name="taro-phone" :motion="popover_motion">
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
