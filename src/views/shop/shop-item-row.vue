<script setup lang="ts">
import { useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import UiClippedChip from '@/components/ui-kit/clipped-chip.vue'
import UiIcon from '@/components/ui-kit/icon.vue'
import UiPaperclips from '@/components/ui-kit/paperclips.vue'
import UiTappable from '@/components/ui-kit/tappable.vue'
import { useOwnedCount } from './composables/use-owned-count'
import type { ShopItem } from './catalog'

type ShopItemRowProps = {
  item: ShopItem
  active: boolean
  expanded?: boolean
}

const { item, active, expanded = false } = defineProps<ShopItemRowProps>()

const emit = defineEmits<{ select: [] }>()

const { t } = useI18n()
const owned = useTemplateRef<InstanceType<typeof UiClippedChip>>('owned')
const owned_count = useOwnedCount({
  item_key: () => item.key,
  target: () => (owned.value?.$el as HTMLElement | undefined) ?? null
})
</script>

<template>
  <ui-tappable
    data-testid="shop-item-row"
    :data-active="active"
    data-palette="yellow"
    :data-expanded="expanded || undefined"
    active_on_hover
    bgx_color="var(--color-accent-pattern)"
    :sfx="{ hover: !active && 'ui.hover', press: 'ui.select' }"
    class="flex h-12 w-full cursor-pointer items-center gap-3 rounded-1_5 bg-raised px-3 text-left text-ink data-[active=true]:bg-(--color-accent) data-[active=true]:text-(--color-on-accent) data-[tap-active]:bg-(--color-accent) data-[tap-active]:text-(--color-on-accent) data-[expanded]:h-18 data-[expanded]:pb-2 data-[expanded]:rounded-none data-[expanded]:wave-bottom-[26px]"
    @tap="emit('select')"
  >
    <span
      data-testid="shop-item-row__medal"
      :data-palette="item.palette"
      class="relative flex size-8.5 shrink-0 items-center justify-center rounded-2_5 bg-(--reward-foil-panel) text-(--reward-foil-flame-on-dark)"
    >
      <ui-icon :src="item.icon" class="size-5" />
      <ui-clipped-chip
        ref="owned"
        data-testid="shop-item-row__owned"
        data-palette="yellow"
        :data-active="active"
        class="absolute -top-1.5 -right-2 flex h-4.5 min-w-4.5 items-center justify-center px-1.5 text-sm leading-none group-data-[tap-active=true]/tappable:[--chip-bg:var(--color-raised)] group-data-[tap-active=true]/tappable:[--chip-fg:var(--color-ink)] data-[active=true]:[--chip-bg:var(--color-raised)] data-[active=true]:[--chip-fg:var(--color-ink)]"
      >
        {{ t('shop.item-row.owned-label', { count: owned_count }) }}
      </ui-clipped-chip>
    </span>
    <span data-testid="shop-item-row__name" class="min-w-0 flex-1 truncate text-xl">
      {{ t(`shop.item.${item.key}.name`) }}
    </span>
    <ui-paperclips data-testid="shop-item-row__price" class="text-xl" :amount="item.cost" />
  </ui-tappable>
</template>
