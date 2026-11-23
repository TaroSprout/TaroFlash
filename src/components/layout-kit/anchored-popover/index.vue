<script setup lang="ts">
import { computed } from 'vue'
import { useLayoutContext } from '@/layout-context'
import { OverlayLayer, type LayerMotion } from '@/overlay'
import { popoverSide, useDockPopoverBinding } from '@/composables/dock'

type AnchoredPopoverProps = {
  name: string
  keep_mounted?: boolean
  motion?: LayerMotion
}

const { name, keep_mounted = false, motion } = defineProps<AnchoredPopoverProps>()
const emit = defineEmits<{ 'after-leave': [] }>()
defineSlots<{ default(): unknown }>()

const { answer } = useLayoutContext()
const binding = useDockPopoverBinding(name)

const side = computed(() => popoverSide(answer.value?.layout_mode))
</script>

<template>
  <overlay-layer
    v-if="binding"
    :key="binding.layer_id"
    :layer-id="binding.layer_id"
    weight="light"
    :placement="binding.placement"
    :keep-mounted="keep_mounted"
    :motion="motion"
    @after-leave="emit('after-leave')"
  >
    <div data-testid="anchored-popover" :data-side="side" class="flex min-h-0 flex-col">
      <div
        data-testid="anchored-popover__scroller"
        class="-m-(--bevel-sm) min-h-0 flex-1 overflow-y-auto"
      >
        <div data-testid="anchored-popover__content" class="p-(--bevel-sm)">
          <slot />
        </div>
      </div>
    </div>
  </overlay-layer>
</template>
