<script setup lang="ts">
import { onMounted, onUpdated, useTemplateRef } from 'vue'
import { useEventListener } from '@/composables/ui'
import { readInlineWidth } from '@/layout-context'
import type { Thought } from './line'
import tail from './tail.svg?url'

type DealerBubbleProps = {
  thoughts: readonly Thought[]
  max_width: number
}

const { thoughts, max_width } = defineProps<DealerBubbleProps>()

const words = useTemplateRef('words')
const lines = useTemplateRef<HTMLElement[]>('lines')

useEventListener(() => document.fonts, 'loadingdone', hugWords)

onMounted(hugWords)
onUpdated(hugWords)

function hugWords() {
  if (!words.value || !lines.value) return

  words.value.style.width = ''
  const widths = lines.value.map(readInlineWidth)
  const widest = Math.max(0, ...widths)

  words.value.style.width = `${widest}px`
}
</script>

<template>
  <div
    data-testid="dealer-bubble"
    class="flex origin-[calc(100%-71.3px)_0] -rotate-[1.2deg] flex-col drop-shadow-on-table"
    :style="{ maxWidth: `${max_width}px` }"
  >
    <img
      :src="tail"
      alt=""
      draggable="false"
      data-testid="dealer-bubble__tail"
      class="mr-14 -mb-1 h-[19.37px] w-[18px] shrink-0 self-end"
    />
    <div data-testid="dealer-bubble__body" class="rounded-7 bg-dealer-bubble px-6.5 pt-3.25 pb-3.5">
      <div ref="words" data-testid="dealer-bubble__words">
        <p
          v-for="(thought, thought_index) in thoughts"
          :key="thought_index"
          data-testid="dealer-bubble__thought"
          class="text-center font-display text-[20px] leading-[25px] text-balance text-dealer-line"
        >
          <span ref="lines">
            <span
              v-for="(phrase, phrase_index) in thought"
              :key="phrase_index"
              data-testid="dealer-bubble__phrase"
              :class="{ 'text-dealer-target': phrase.tone === 'target' }"
            >
              {{ phrase.text }}
            </span>
          </span>
        </p>
      </div>
    </div>
  </div>
</template>
