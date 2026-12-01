<script setup lang="ts">
import { useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import UiIcon from '@/components/ui-kit/icon.vue'
import { RewardCard } from '@/components/rewards'
import { useCardTilt } from '@/composables/rewards'
import ShopBuyButton from './shop-buy-button.vue'
import { useOwnedCount } from './composables/use-owned-count'
import type { ShopItem } from './catalog'

type ShopDetailProps = {
  item: ShopItem
}

const { item } = defineProps<ShopDetailProps>()

const { t } = useI18n()
const tilt = useCardTilt()

const frame = useTemplateRef<HTMLElement>('frame')
const tilt_target = useTemplateRef<HTMLElement>('tilt_target')
const owned = useTemplateRef<HTMLElement>('owned')
const owned_count = useOwnedCount({ item_key: () => item.key, target: () => owned.value })

function onPointer(event: PointerEvent) {
  if (!frame.value || !tilt_target.value) return

  tilt.point(frame.value, tilt_target.value, event)
}
</script>

<template>
  <section
    data-testid="shop-detail"
    class="flex w-(--card-w-md) shrink-0 flex-col items-center gap-8 self-stretch [--cw:var(--card-w-md)]"
  >
    <div data-testid="shop-detail__showcase" class="flex flex-col items-center gap-5">
      <div
        ref="frame"
        data-testid="shop-detail__frame"
        @pointerenter="onPointer"
        @pointermove="onPointer"
        @pointerleave="tilt.rest"
        @pointerup="tilt.lift"
        @pointercancel="tilt.rest"
      >
        <div ref="tilt_target" data-testid="shop-detail__tilt">
          <reward-card
            data-testid="shop-detail__card"
            :data-palette="item.appearance.palette"
            :finish="item.appearance.finish"
            :label="t(`shop.item.${item.key}.name`)"
            front
            class="[--card-tilt:-1.5deg] [--card-shadow-depth:var(--bevel-sm)]"
          >
            <template #medal>
              <ui-icon :src="item.icon" class="size-[62%] overflow-visible" />
            </template>
          </reward-card>
        </div>
      </div>

      <div
        data-testid="shop-detail__copy"
        class="flex flex-col items-center gap-1.5 text-center text-(--color-on-accent)"
      >
        <div
          data-testid="shop-detail__title"
          class="flex items-baseline justify-center gap-2 text-3xl"
        >
          <h2 data-testid="shop-detail__name">
            {{ t(`shop.item.${item.key}.name`) }}
          </h2>
          <span ref="owned" data-testid="shop-detail__owned" class="flex items-baseline gap-0.5">
            <ui-icon src="pouch" class="size-[0.7em]" />
            <span data-testid="shop-detail__owned-count" class="relative -top-[0.7em] text-base">
              {{ t('shop.item-row.owned-label', { count: owned_count }) }}
            </span>
          </span>
        </div>
        <p data-testid="shop-detail__description" class="text-lg">
          {{ t(`shop.item.${item.key}.description`) }}
        </p>
      </div>
    </div>

    <shop-buy-button :item class="mt-auto" />
  </section>
</template>
