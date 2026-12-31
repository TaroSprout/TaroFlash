<script setup lang="ts">
import { computed } from 'vue'
import BoxCards from './box-cards.vue'
import DividerName from './divider-name.vue'
import { GONE_ONCE_UP, LID_NUDGE, LID_SHIFT } from './lid-slide'
import { BODY, viewBoxOf, type BoxGroup } from './size'
import { DIVIDER, DIVIDER_PLACES, LID_SHADE, RUN, SIDES } from './tray-drawings'

type BoxTrayProps = {
  groups: readonly BoxGroup[]
  loose: boolean
}

const { groups, loose } = defineProps<BoxTrayProps>()

const GROUP_PLACES = DIVIDER_PLACES.slice(0, -1)

const named = computed(() =>
  GROUP_PLACES.slice(0, groups.length).map(({ top }, index) => ({ top, name: groups[index].name }))
)
const back_to_front = computed(() => {
  const count = loose ? named.value.length + 1 : named.value.length

  return DIVIDER_PLACES.slice(0, count).reverse()
})
</script>

<template>
  <div data-testid="box__inside" class="pointer-events-none absolute inset-0">
    <svg
      :viewBox="viewBoxOf(BODY)"
      aria-hidden="true"
      class="absolute inset-0 size-full overflow-hidden"
    >
      <g v-for="divider in back_to_front" :key="divider.top">
        <rect
          data-testid="box__divider"
          :x="DIVIDER.x"
          :y="divider.top"
          :width="DIVIDER.width"
          :height="DIVIDER.bottom - divider.top"
          class="fill-(--box-lid)"
        />
        <rect
          :x="DIVIDER.x"
          :y="divider.top"
          :width="DIVIDER.width"
          :height="DIVIDER.edge"
          class="fill-(--box-rim)"
        />
        <box-cards data-testid="box__run" v-bind="RUN" :transform="divider.run_transform" />
      </g>
      <path
        :d="SIDES"
        fill="none"
        stroke-width="1.3"
        stroke-linecap="round"
        stroke-opacity="0.6"
        class="stroke-(--box-inside)"
      />
      <path
        data-testid="box__lid-shade"
        :d="LID_SHADE"
        :style="[LID_SHIFT, GONE_ONCE_UP]"
        class="fill-box-lid-shade"
        :class="LID_NUDGE"
      />
    </svg>
    <divider-name
      v-for="divider in named"
      :key="divider.top"
      :name="divider.name"
      :top="divider.top"
    />
  </div>
</template>
