<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import UiIcon from '@/components/ui-kit/icon.vue'
import { useMotionStore } from '@/stores/motion'
import { emitSfx } from '@/sfx/bus'
import { stampRoundCheck } from '@/utils/animations/round-path'
import { doneWhenSettled } from '@/utils/motion/interrupt'
import type { RoundName } from './round-look'

type RoundCardFrontProps = {
  name: RoundName
  numeral: string
  finished: boolean
  stamping?: boolean
}

const CORNERS = [
  'top-[calc(34*var(--round-px))] left-[calc(34*var(--round-px))]',
  'top-[calc(34*var(--round-px))] right-[calc(34*var(--round-px))]',
  'bottom-[calc(34*var(--round-px))] left-[calc(34*var(--round-px))]',
  'right-[calc(34*var(--round-px))] bottom-[calc(34*var(--round-px))]'
]

const { name, numeral, finished, stamping = false } = defineProps<RoundCardFrontProps>()

const emit = defineEmits<{
  (e: 'stamped'): void
}>()

defineSlots<{
  rules?: () => unknown
  window?: () => unknown
}>()

const { t } = useI18n()
const motion = useMotionStore()

function onCheckEnter(el: Element, done: () => void) {
  if (!stamping) return done()

  const stamped = () => {
    done()
    emit('stamped')
  }
  const check = el as HTMLElement
  const press = check.closest<HTMLElement>('[data-round-press]')
  const stamp = stampRoundCheck(check, {
    instant: motion.prefers_reduced_motion,
    press,
    onImpact: () => emitSfx('round.stamp')
  })

  doneWhenSettled(stamp, stamped)
}
</script>

<template>
  <div
    data-testid="round-card__front"
    class="relative size-full rounded-[calc(54*var(--round-px))] bg-(--round-face) font-display [box-shadow:calc(var(--bevel-lg)*var(--round-lift,0))_calc(var(--bevel-lg)*var(--round-lift,0))_0_0_var(--shadow-color)]"
  >
    <slot name="rules"></slot>
    <ui-icon
      v-for="corner in CORNERS"
      :key="corner"
      src="spark"
      aria-hidden="true"
      class="absolute size-[calc(12*var(--round-px))] text-(--round-sparkle)"
      :class="corner"
    />
    <span
      data-testid="round-card__numeral"
      class="absolute inset-x-0 top-[calc(21*var(--round-px))] text-center text-[calc(19*var(--round-px))] leading-[calc(24*var(--round-px))] text-(--round-ink)"
    >
      {{ numeral }}
    </span>
    <slot name="window"></slot>
    <Transition :css="false" @enter="onCheckEnter">
      <div
        v-if="finished"
        data-testid="round-card__check"
        data-palette="success"
        class="absolute top-[calc(60*var(--round-px))] left-[calc(var(--round-check-x,184)*var(--round-px))] grid size-[calc(38*var(--round-px))] place-items-center rounded-full bg-(--color-accent) text-(--color-on-accent)"
      >
        <ui-icon src="check" class="size-[calc(20*var(--round-px))]" />
      </div>
    </Transition>
    <div
      data-testid="round-card__name-row"
      class="absolute inset-x-0 top-[calc(228*var(--round-px))] flex justify-center"
    >
      <span
        data-testid="round-card__name"
        class="rounded-[calc(17*var(--round-px))] bg-(--round-pill) px-[calc(20*var(--round-px))] py-[calc(5*var(--round-px))] text-[calc(19*var(--round-px))] leading-[calc(24*var(--round-px))] text-(--round-on-pill)"
      >
        {{ t(`study-session.round.card-name.${name}`) }}
      </span>
    </div>
  </div>
</template>
