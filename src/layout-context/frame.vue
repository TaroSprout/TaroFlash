<script setup lang="ts">
import { computed } from 'vue'
import { useLayoutContext } from './context'
import { frameFlags } from './frame-flags'
import './frame.css'

const { answer } = useLayoutContext()

const flags = computed(() => frameFlags(answer.value))
</script>

<template>
  <div data-testid="layout-frame" class="layout-frame" v-bind="flags">
    <slot />
  </div>
</template>
