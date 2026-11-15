<script setup lang="ts">
import { useShortcuts } from '@/composables/shortcuts'
import { useOverlayStore } from '@/stores/overlay-stack'
import { useMatchMedia } from '@/composables/ui/media-query'
import { useTaroPhoneStore } from '@/stores/taro-phone'
import { emitSfx } from '@/sfx/bus'
import TaroPhoneSm from '@/components/taro-phone/taro-phone-sm.vue'
import TaroPhoneBase from '@/components/taro-phone/taro-phone-base.vue'
import {
  slideDownBlurIn,
  slideUpBlurOut,
  slideUpBlurIn,
  slideDownBlurOut
} from '@/utils/animations/phone'

const shortcuts = useShortcuts('taro-phone', { priority: 'background' })
const overlay = useOverlayStore()
const is_pointer_coarse = useMatchMedia('coarse')
const store = useTaroPhoneStore()

shortcuts.register({
  combo: 'esc',
  handler: togglePhone
})

function togglePhone() {
  if (store.is_open) {
    closePhone()
  } else {
    openPhone()
  }
}

function openPhone() {
  store.open()
  emitSfx('phone.open')
  document.addEventListener('pointerdown', onPageClick)
}

function closePhone() {
  store.close()
  emitSfx('phone.close')
  document.removeEventListener('pointerdown', onPageClick)
}

// Listens on pointerdown (not click) so outside-detection runs before any
// click handler in the interaction — e.g. an overlay's own close button — has a
// chance to mutate the overlay stack/is_open first, which would otherwise race
// against this check.
function onPageClick(e: Event) {
  if (!store.is_open) return

  if (!isInsidePhone(e) && overlay.entries.length === 0) {
    closePhone()
  }
}

function isInsidePhone(e: Event) {
  const path = (e.composedPath?.() ?? []) as EventTarget[]
  return path.some((n) => n instanceof HTMLElement && n.matches?.('[data-testid="phone"]'))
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
    data-testid="phone-stage"
    class="fixed inset-0 z-100 flex justify-center pointer-events-none pt-safe-0 pb-safe-0"
  >
    <div
      data-testid="phone-dock"
      class="w-full max-w-[calc(var(--page-width)-var(--page-px)*2)] flex items-center justify-center mx-safe-(--page-px) relative"
    >
      <transition :css="false" @enter="onOpenBasePhone" @leave="onCloseBasePhone">
        <taro-phone-base v-if="store.is_open" class="z-10" @close="closePhone" />
      </transition>

      <transition :css="false" @enter="onOpenPhoneSm" @leave="onClosePhoneSm">
        <taro-phone-sm v-if="!store.is_open" @open="openPhone" />
      </transition>
    </div>
  </div>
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
