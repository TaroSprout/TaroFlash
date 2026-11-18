<script setup lang="ts">
import { Skeleton as DashboardSkeleton } from '@/views/dashboard'
import { Skeleton as DeckSkeleton } from '@/views/deck'
import { Skeleton as ReaderSkeleton } from '@/views/reader'

defineProps<{ name: string | symbol | null | undefined }>()
</script>

<template>
  <dashboard-skeleton v-if="name === 'dashboard'" />
  <deck-skeleton v-else-if="name === 'deck'" />
  <reader-skeleton v-else-if="name === 'lesson'" />
  <div v-else data-testid="route-skeleton" class="h-full w-full" />
</template>
