<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Card from '@/components/card/index.vue'

const FLIP_MS = 2400

const SIDES: CardSide[] = ['cover', 'front', 'back']

const PAIRS: [string, string][] = [
  [
    'welcome-view.app-sign-in.card-hand.pair-1-front',
    'welcome-view.app-sign-in.card-hand.pair-1-back'
  ],
  [
    'welcome-view.app-sign-in.card-hand.pair-2-front',
    'welcome-view.app-sign-in.card-hand.pair-2-back'
  ],
  [
    'welcome-view.app-sign-in.card-hand.pair-3-front',
    'welcome-view.app-sign-in.card-hand.pair-3-back'
  ]
]

const BACK_COVERS: DeckCover[] = [
  { palette: 'green', pattern: 'leaf', icon: 'tree-2' },
  { palette: 'pink', pattern: 'squiggle', icon: 'symbol-hearts' }
]

const FRONT_COVER: DeckCover = { palette: 'yellow', pattern: 'endless-clouds', icon: 'flame' }

const ATTRIBUTES: DeckCardAttributes = {
  front: { horizontal_alignment: 'center', vertical_alignment: 'center', text_size: 8 },
  back: { horizontal_alignment: 'center', vertical_alignment: 'center', text_size: 7 }
}

const { t } = useI18n()
const pair = ref(0)
const side = ref<CardSide>('cover')
let timer: ReturnType<typeof setInterval> | undefined

onMounted(() => {
  timer = setInterval(step, FLIP_MS)
})

onBeforeUnmount(() => clearInterval(timer))

// Cover, front, back, then the next pair from its cover again.
function step() {
  const next = SIDES[(SIDES.indexOf(side.value) + 1) % SIDES.length]
  if (next === 'cover') pair.value = (pair.value + 1) % PAIRS.length
  side.value = next
}
</script>

<template>
  <div data-testid="card-hand" class="relative w-(--card-w-full) aspect-(--aspect-card)">
    <card
      v-for="(cover, index) in BACK_COVERS"
      :key="cover.palette"
      side="cover"
      :cover_config="cover"
      :card_attributes="ATTRIBUTES"
      class="absolute! inset-0 w-(--card-w-full) origin-[50%_120%]"
      :class="index === 0 ? '-rotate-15' : 'rotate-15'"
    />

    <card
      :side="side"
      :front_text="t(PAIRS[pair][0])"
      :back_text="t(PAIRS[pair][1])"
      :cover_config="FRONT_COVER"
      :card_attributes="ATTRIBUTES"
      class="absolute! inset-0 w-(--card-w-full)"
    />
  </div>
</template>
