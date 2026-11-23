<script setup lang="ts">
import SidebarLayout from '@/components/layout-kit/sidebar-layout.vue'
import DeckHeroSkeleton from './deck-hero/skeleton.vue'
import CardGridSkeleton from './card-grid/skeleton.vue'
import { onMounted, onUnmounted } from 'vue'

onMounted(() => (document.documentElement.style.overflow = 'hidden'))
onUnmounted(() => (document.documentElement.style.overflow = ''))
</script>

<template>
  <section data-testid="deck-skeleton" class="h-full pt-(--page-pt) pb-24">
    <sidebar-layout>
      <template #sidebar>
        <deck-hero-skeleton class="side-dock:max-content-msm:pl-(--content-padding)" />
      </template>

      <template #main>
        <div
          class="relative w-full pb-4 side-dock:w-[calc(100%+var(--content-padding))] side-dock:mr-[calc(var(--content-padding)*-1)]"
        >
          <card-grid-skeleton />
        </div>
      </template>
    </sidebar-layout>
  </section>
</template>
