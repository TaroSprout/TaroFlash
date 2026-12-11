<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import UiListRow from '@/components/ui-kit/list-row.vue'
import UiPaperclips from '@/components/ui-kit/paperclips.vue'
import UiTappable from '@/components/ui-kit/tappable.vue'
import ShopItemMedal from './shop-item-medal.vue'
import type { ShopItem } from './catalog'

type ShopItemRowProps = {
  item: ShopItem
  active: boolean
  expanded?: boolean
}

const { item, active, expanded = false } = defineProps<ShopItemRowProps>()

const emit = defineEmits<{ select: [] }>()

const { t } = useI18n()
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
      <shop-item-medal :item="item" :active="active" />
    </template>

    <span data-testid="shop-item-row__name">{{ t(`shop.item.${item.key}.name`) }}</span>

    <template #trailing>
      <ui-paperclips data-testid="shop-item-row__price" :amount="item.cost" />
    </template>
  </ui-list-row>
</template>
