<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import UiButton from '@/components/ui-kit/button/index.vue'
import UiClippedChip from '@/components/ui-kit/clipped-chip.vue'
import type { SfxOptions } from '@/sfx/roles'
import { useInventoryStore } from '@/stores/inventory'
import { formatCount } from '@/utils/number'

type HandPouchButtonProps = {
  open?: boolean
}

const { open = false } = defineProps<HandPouchButtonProps>()

const emit = defineEmits<{
  (e: 'press'): void
}>()

const { t } = useI18n()
const inventory = useInventoryStore()

const count = computed(() => inventory.pouched.length)

const show_badge = computed(() => count.value > 0 && !inventory.loadoutFull)

const disabled = computed(() => count.value === 0 && !open)

const sfx = computed<SfxOptions>(() => ({ press: open ? 'ui.deselect' : 'ui.select' }))
</script>

<template>
  <span data-testid="hand-pouch-button" class="flex">
    <span data-testid="hand-pouch-button__anchor" class="relative flex">
      <ui-button
        neutral
        data-testid="session-header__pouch"
        icon-left="pouch"
        icon-only
        :disabled="disabled"
        :sfx="sfx"
        :aria-expanded="open"
        @press="emit('press')"
      >
        {{ t('study-session.hand.pouch-button') }}
      </ui-button>
      <ui-clipped-chip
        v-if="show_badge"
        data-testid="session-header__pouch-badge"
        class="pointer-events-none absolute -top-1.5 -right-2 flex h-4.5 min-w-4.5 items-center justify-center px-1.5 text-sm leading-none [--chip-cut-x:calc(--spacing(4.5)*0.22)] [--chip-cut-y:calc(--spacing(4.5)*0.22)]"
      >
        <span data-testid="session-header__pouch-count" aria-hidden="true">
          {{ formatCount(count) }}
        </span>
        <span data-testid="session-header__pouch-sr" class="sr-only">{{
          t('study-session.hand.pouch-badge-sr-label', { count })
        }}</span>
      </ui-clipped-chip>
    </span>
  </span>
</template>
