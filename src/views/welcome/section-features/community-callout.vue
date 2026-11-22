<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import UiButton from '@/components/ui-kit/button/index.vue'
import UiImage from '@/components/ui-kit/image.vue'
import UiWobbleBox from '@/components/ui-kit/wobble-box.vue'

type CommunityCalloutProps = {
  seeRoadmap: () => void
}

const { seeRoadmap } = defineProps<CommunityCalloutProps>()

const { t } = useI18n()
</script>

<template>
  <ui-wobble-box
    data-testid="community-callout"
    data-palette="blue"
    class="flex flex-col content-sm:flex-row items-center justify-center gap-6 content-sm:gap-10 px-8 py-10 content-sm:px-12 mx-auto content-sm:mt-16"
  >
    <ui-image
      data-testid="community-callout__image"
      src="feedback-hover"
      size="xl"
      class="relative shrink-0"
    />

    <div
      data-testid="community-callout__copy"
      class="relative flex flex-col gap-4 text-center content-sm:text-left"
    >
      <div data-testid="community-callout__text" class="flex flex-col">
        <h3 class="text-3xl text-(--color-on-accent)">
          {{ t('welcome-view.features.callout.heading') }}
        </h3>

        <p class="text-lg leading-relaxed text-(--color-on-accent)">
          {{ t('welcome-view.features.callout.description') }}
        </p>
      </div>

      <ui-button
        data-testid="community-callout__roadmap-link"
        inverted
        size="sm"
        icon-left="arrow-down"
        class="self-center content-sm:self-start"
        :sfx="{ press: 'ui.press' }"
        @press="seeRoadmap()"
      >
        {{ t('welcome-view.features.callout.roadmap-link') }}
      </ui-button>
    </div>
  </ui-wobble-box>
</template>
