<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import PayoutCardBonus from './payout-card-bonus.vue'
import PayoutCardPaperclips from './payout-card-paperclips.vue'
import {
  cashAward,
  dealAward,
  liftAward,
  lowerStack,
  placeAward,
  pushBackAward,
  releaseAward,
  restingDepth,
  riseStack,
  stackPose,
  stackScale,
  swapAward,
  type AwardPose,
  type AwardStack
} from '@/utils/animations/payout-awards'
import { emitSfx } from '@/sfx/bus'
import { useMotionStore } from '@/stores/motion'
import type { Motion, MotionHandle } from '@/utils/motion/types'
import type { PayoutAward } from './payout'

const DEAL_SFX = [
  'payout.deal-1',
  'payout.deal-2',
  'payout.deal-3',
  'payout.deal-4',
  'payout.deal-5'
] as const

type PayoutAwardStackProps = {
  awards: PayoutAward[]
  is_dealt: boolean
}

const { awards, is_dealt } = defineProps<PayoutAwardStackProps>()

defineExpose({ deal, cash, cancel, rise })

const { t } = useI18n()
const motion_store = useMotionStore()

const section = useTemplateRef<HTMLElement>('section')
const cards = useTemplateRef<HTMLElement[]>('cards')

const order = ref<string[]>(is_dealt ? awards.map(({ key }) => key).reverse() : [])
const busy = ref(false)
const cashing = ref(false)

let handles: MotionHandle[] = []
let epoch = 0
let rising: MotionHandle | undefined

const front_key = computed(() => (cashing.value ? undefined : order.value[0]))

onMounted(() => {
  if (!is_dealt && section.value) lowerStack(section.value)
})

onBeforeUnmount(() => rising?.cancel())

onBeforeUnmount(cancel)

function run(motions: MotionHandle[]) {
  handles = motions

  return drain()
}

function drain(): Promise<void> {
  const finished = handles.map(({ done }) => done)

  return Promise.all(finished).then(() => (handles.length > finished.length ? drain() : undefined))
}

function depthOf(key: string) {
  return order.value.indexOf(key)
}

function domIndexOf(key: string) {
  return awards.findIndex((award) => award.key === key)
}

function poseOf(key: string, stack: AwardStack): AwardPose {
  const index = domIndexOf(key)
  const depth = depthOf(key)

  return stackPose(index, depth, stack)
}

function zIndexOf(key: string) {
  const depth = depthOf(key)

  return depth < 0 ? 0 : awards.length - depth
}

function isTappable(key: string) {
  return !cashing.value && !busy.value && depthOf(key) > 0
}

function measure(els: HTMLElement[]): AwardStack {
  const [first, second] = els
  const peek = first && second ? second.offsetTop - first.offsetTop : 0
  const stage = offstageDistance(section.value)

  return { count: els.length, peek, stage }
}

function offstageDistance(el: HTMLElement | null) {
  const stage = el?.offsetParent

  if (!el || !stage) return 0

  return stage.clientHeight - el.offsetTop
}

function play(build: (index: number, stack: AwardStack) => Motion) {
  const els = cards.value ?? []
  const stack = measure(els)

  return els.map((el, index) => build(index, stack)(el))
}

function deal() {
  order.value = []

  const motions = play((index, stack) => dealAward(index, stack, () => arrive(index)))

  return run(motions).then(() => {
    if (!cashing.value) release()
  })
}

function arrive(index: number) {
  const key = awards[index]!.key

  order.value = [key, ...order.value]
  emitDealSfx(index)
  settleOrder(pushBackAward, key)
}

function settleOrder(build: (pose: AwardPose) => Motion, skip?: string) {
  const els = cards.value ?? []
  const stack = measure(els)
  const keys = order.value.filter((key) => key !== skip)

  for (const key of keys) {
    const pose = poseOf(key, stack)
    const handle = build(pose)(els[domIndexOf(key)]!)

    handles.push(handle)
  }
}

function placeOrder() {
  const els = cards.value ?? []
  const stack = measure(els)

  for (const key of order.value) {
    const index = domIndexOf(key)
    const pose = poseOf(key, stack)

    placeAward(els[index]!, pose)
  }
}

function release() {
  const els = cards.value ?? []
  const stack = measure(els)

  for (const key of order.value) {
    const index = domIndexOf(key)
    const pose = poseOf(key, stack)

    releaseAward(els[index]!, pose)
  }
}

function reorder(key: string) {
  order.value = [key, ...order.value.filter((other) => other !== key)]
}

function tap(key: string) {
  if (!isTappable(key)) return

  if (motion_store.prefers_reduced_motion) {
    reorder(key)
    placeOrder()
    release()
    return
  }

  lift(key)
}

function lift(key: string) {
  const el = cards.value![domIndexOf(key)]!
  const ticket = epoch
  const handle = liftAward(el.offsetWidth)(el)

  busy.value = true
  handles.push(handle)
  handle.done.then(() => land(key, ticket))
}

function land(key: string, ticket: number) {
  if (ticket !== epoch) return

  reorder(key)

  const from = handles.length

  settleOrder(swapAward)

  const finished = handles.slice(from).map(({ done }) => done)

  Promise.all(finished).then(() => rest(ticket))
}

function rest(ticket: number) {
  if (ticket !== epoch) return

  busy.value = false
  release()
}

function emitDealSfx(index: number) {
  const sfx_index = Math.min(index, DEAL_SFX.length - 1)

  emitSfx(DEAL_SFX[sfx_index]!)
}

function cash() {
  cashing.value = true

  completeOrder()
  placeOrder()

  const motions = play((index, stack) => {
    const { key } = awards[index]!
    const depth = depthOf(key)

    return cashAward(index, depth, stack)
  })

  return run(motions)
}

function completeOrder() {
  const missing = awards.map(({ key }) => key).filter((key) => depthOf(key) < 0)

  order.value = [...missing.reverse(), ...order.value]
}

function restingStyle(index: number) {
  const depth = restingDepth(index, awards.length)

  return { scale: stackScale(depth) }
}

function cancel() {
  epoch++
  busy.value = false

  for (const handle of handles) handle.cancel()

  handles = []
}

function rise() {
  if (section.value) rising = riseStack(section.value)
}
</script>

<template>
  <section
    v-if="awards.length > 0"
    ref="section"
    data-testid="session-payout__awards"
    class="flex flex-col items-center [--cw:var(--card-w-full)] [--peek:calc(var(--spacing)*5)]"
  >
    <button
      v-for="(award, index) in awards"
      :key="award.key"
      ref="cards"
      type="button"
      :data-testid="`session-payout__award-${award.key}`"
      :aria-label="t(award.label_key)"
      :disabled="depthOf(award.key) < 0"
      class="block origin-top not-first:-mt-[calc(var(--cw)*8/7-var(--peek))]"
      :class="{ 'opacity-0': !is_dealt, 'cursor-pointer': isTappable(award.key) }"
      :style="{ zIndex: zIndexOf(award.key) }"
      @click="tap(award.key)"
    >
      <payout-card-paperclips
        v-if="award.key === 'base'"
        :amount="award.amount"
        :label="t(award.label_key)"
        :front="front_key === award.key"
        class="origin-top"
        :style="restingStyle(index)"
      />
      <payout-card-bonus
        v-else
        :level="award.amount"
        :label="t(award.label_key)"
        :front="front_key === award.key"
        class="origin-top"
        :style="restingStyle(index)"
      />
    </button>
  </section>
</template>
