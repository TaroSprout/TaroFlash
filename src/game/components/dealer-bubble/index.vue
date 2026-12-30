<script setup lang="ts">
import type { Thought } from './line'
import tail from './tail.svg?url'

type DealerBubbleProps = {
  thoughts: readonly Thought[]
}

const { thoughts } = defineProps<DealerBubbleProps>()
</script>

<template>
  <div
    data-testid="dealer-bubble"
    class="flex origin-[calc(100%-71.3px)_0] -rotate-[1.2deg] flex-col drop-shadow-on-table"
  >
    <img
      :src="tail"
      alt=""
      draggable="false"
      data-testid="dealer-bubble__tail"
      class="mr-14 -mb-1 h-[19.37px] w-[18px] shrink-0 self-end"
    />
    <div data-testid="dealer-bubble__body" class="rounded-7 bg-dealer-bubble px-6.5 pt-3.25 pb-3.5">
      <p
        v-for="(thought, thought_index) in thoughts"
        :key="thought_index"
        data-testid="dealer-bubble__thought"
        class="text-center font-display text-[20px] leading-[25px] text-dealer-line"
      >
        <span
          v-for="(phrase, phrase_index) in thought"
          :key="phrase_index"
          data-testid="dealer-bubble__phrase"
          :class="{ 'text-dealer-target': phrase.tone === 'target' }"
        >
          {{ phrase.text }}
        </span>
      </p>
    </div>
  </div>
</template>
