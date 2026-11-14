<script setup lang="ts">
import DeckShell from './deck-shell.vue'
import DeckHeroSkeleton from './deck-hero/skeleton.vue'
import ModeToolbarSkeleton from './mode-toolbar/skeleton.vue'
import CardGridSkeleton from './card-grid/skeleton.vue'
import { onMounted, onUnmounted } from 'vue'

onMounted(() => (document.documentElement.style.overflow = 'hidden'))
onUnmounted(() => (document.documentElement.style.overflow = ''))
</script>

<template>
  <section data-testid="deck-skeleton" class="h-full pt-(--page-pt) pb-24">
    <deck-shell>
      <template #hero>
        <deck-hero-skeleton
          class="relative z-30 desktop:sticky desktop:top-[calc(var(--header-height)+--spacing(6))]"
        />
      </template>

      <template #main>
        <div
          class="relative w-full pb-4 side-dock:w-[calc(100%+var(--content-padding))] side-dock:mr-[calc(var(--content-padding)*-1)]"
        >
          <mode-toolbar-skeleton class="hidden desktop:block" />
          <card-grid-skeleton class="desktop:mt-6" />
        </div>
      </template>
    </deck-shell>
  </section>
</template>
