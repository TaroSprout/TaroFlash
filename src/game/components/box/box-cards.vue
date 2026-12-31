<script setup lang="ts">
type BoxCardsProps = {
  cards: readonly string[]
  shade: string
}

const { cards, shade } = defineProps<BoxCardsProps>()
</script>

<template>
  <g>
    <path
      v-for="card in cards"
      :key="card"
      data-testid="box__card"
      :d="card"
      stroke-width="0.88"
      stroke-linejoin="round"
      class="fill-box-card stroke-box-sliver-edge"
    />
    <path data-testid="box__run-shade" :d="shade" fill-opacity="0.36" class="fill-(--box-joint)" />
  </g>
</template>
