<script setup lang="ts">
import { useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import UiClippedChip from '@/components/ui-kit/clipped-chip.vue'
import UiIcon from '@/components/ui-kit/icon.vue'
import UiListRow from '@/components/ui-kit/list-row.vue'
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
  <ui-list-row
    :as="UiTappable"
    data-testid="shop-item-row"
    :data-active="active"
    data-palette="yellow"
    :data-expanded="expanded || undefined"
    active_on_hover
    bgx_color="var(--color-accent-pattern)"
    :sfx="{ hover: !active && 'ui.hover', press: 'ui.select' }"
    class="w-full cursor-pointer text-left data-[active=true]:bg-(--color-accent) data-[active=true]:text-(--color-on-accent) data-[tap-active]:bg-(--color-accent) data-[tap-active]:text-(--color-on-accent) data-[expanded]:h-18 data-[expanded]:pb-2 data-[expanded]:rounded-none data-[expanded]:wave-bottom-[26px]"
    @tap="emit('select')"
  >
    <template #leading>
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
    </template>

    <span data-testid="shop-item-row__name">{{ t(`shop.item.${item.key}.name`) }}</span>

    <template #trailing>
      <ui-paperclips data-testid="shop-item-row__price" :amount="item.cost" />
    </template>
  </ui-list-row>
</template>
