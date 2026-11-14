<script setup lang="ts">
import SplashNav from './splash-nav.vue'
import SplashCopy from './splash-copy.vue'
import SplashPreview from './splash-preview.vue'
import SplashActions from './splash-actions.vue'
import { useWelcomeHeight } from '../welcome-layout'

type SplashProps = {
  signup: (payment?: boolean) => void
  seeMore: () => void
}

const { signup, seeMore } = defineProps<SplashProps>()
const height = useWelcomeHeight()
</script>

<template>
  <div data-testid="welcome-hero__wave-backdrop" class="bg-surface">
    <section
      data-testid="welcome-hero"
      data-station="window"
      class="flex flex-col w-full pl-(--content-start) pr-(--welcome-bleed-end) h-[95lvh] min-h-160 pt-safe-7.5 pb-7.5 max-content-lg:pb-10 max-h-250 relative bg-surface wave-bottom-[30px] bgx-dot-grid bgx-size-15 bgx-opacity-25 dark:bgx-opacity-10 bgx-color-(--color-raised-pattern) bg-center overflow-hidden"
    >
      <splash-nav />

      <div
        data-testid="welcome-hero__content"
        class="w-full max-w-250 mx-auto grow grid grid-cols-1 content-lg:grid-cols-[auto_auto] content-lg:grid-rows-2 gap-4 content-lg:gap-x-12 content-lg:gap-y-7 items-center justify-between max-content-lg:justify-items-center relative z-3"
        :class="height === 'short' ? 'content-around' : 'content-center'"
      >
        <splash-copy
          class="order-1 content-lg:col-start-1 content-lg:row-start-1 content-lg:self-end"
        />
        <splash-preview
          class="order-2 content-lg:col-start-2 content-lg:row-start-1 content-lg:row-span-2"
        />
        <splash-actions
          :signup="signup"
          :see-more="seeMore"
          class="order-3 content-lg:col-start-1 content-lg:row-start-2 content-lg:self-start"
        />
      </div>
    </section>
  </div>
</template>
