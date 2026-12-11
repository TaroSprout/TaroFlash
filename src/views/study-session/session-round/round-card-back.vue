<script setup lang="ts">
import UiImage from '@/components/ui-kit/image.vue'

type RoundCardBackProps = {
  boss: boolean
}

const { boss } = defineProps<RoundCardBackProps>()
</script>

<template>
  <div
    data-testid="round-card__back"
    :data-boss="boss || undefined"
    aria-hidden="true"
    class="size-full rounded-[calc(54*var(--round-px))] [box-shadow:calc(var(--bevel-lg)*var(--round-lift,0))_calc(var(--bevel-lg)*var(--round-lift,0))_0_0_var(--shadow-color)]"
  >
    <ui-image :src="boss ? 'round-boss-back' : 'round-card-back'" class="size-full" />
  </div>
</template>
