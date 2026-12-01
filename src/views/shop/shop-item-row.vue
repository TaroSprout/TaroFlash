<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import UiIcon from '@/components/ui-kit/icon.vue'
import UiPaperclips from '@/components/ui-kit/paperclips.vue'
import UiTappable from '@/components/ui-kit/tappable.vue'
import { ownedCountOf } from './owned-counts'
import type { ShopItem } from './catalog'

type ShopItemRowProps = {
  item: ShopItem
  active: boolean
  expanded?: boolean
}

const { item, active, expanded = false } = defineProps<ShopItemRowProps>()

const emit = defineEmits<{ select: [] }>()

const { t } = useI18n()

const owned_count = computed(() => ownedCountOf(item.key))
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
    class="flex h-12 w-full cursor-pointer items-center gap-3 rounded-1_5 bg-raised px-3 text-left text-ink data-[active=true]:bg-(--color-accent) data-[active=true]:text-(--color-on-accent) data-[active=true]:not-data-[tap-active]:bgx-diagonal-stripes data-[active=true]:not-data-[tap-active]:bgx-color-(--color-accent-pattern) data-[tap-active]:bg-(--color-accent) data-[tap-active]:text-(--color-on-accent) data-[expanded]:h-18 data-[expanded]:pb-2 data-[expanded]:rounded-none data-[expanded]:wave-bottom-[26px]"
    @tap="emit('select')"
  >
    <span
      data-testid="shop-item-row__medal"
      :data-palette="item.appearance.palette"
      class="flex size-8.5 shrink-0 items-center justify-center rounded-2_5 bg-(--reward-foil-panel) text-(--reward-foil-flame-on-dark)"
    >
      <ui-icon :src="item.icon" class="size-5" />
    </span>
    <span data-testid="shop-item-row__owned" class="min-w-5.5 text-base">
      {{ t('shop.item-row.owned-label', { count: owned_count }) }}
    </span>
    <span data-testid="shop-item-row__name" class="min-w-0 flex-1 truncate text-xl">
      {{ t(`shop.item.${item.key}.name`) }}
    </span>
    <ui-paperclips
      data-testid="shop-item-row__price"
      ink-amount
      class="text-xl"
      :amount="item.cost"
    />
  </ui-tappable>
</template>
