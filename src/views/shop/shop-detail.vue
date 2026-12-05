<script setup lang="ts">
import { useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import UiIcon from '@/components/ui-kit/icon.vue'
import { PowerupCard } from '@/components/items'
import { useCardTilt } from '@/composables/rewards'
import { flipEnter, flipLeave } from '@/utils/animations/flip'
import ShopBuyButton from './shop-buy-button.vue'
import ShopItemDescription from './shop-item-description.vue'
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

function onCardEnter(el: Element, done: () => void) {
  flipEnter(el, 'y', done)
}

function onCardLeave(el: Element, done: () => void) {
  flipLeave(el, 'y', done)
}
</script>

<template>
  <section
    data-testid="shop-detail"
    class="flex min-h-0 w-80 shrink-0 flex-col items-center gap-8 self-stretch [--cw:var(--card-w-md)]"
  >
    <div
      data-testid="shop-detail__showcase"
      class="flex min-h-0 flex-1 flex-col items-center gap-5"
    >
      <div
        ref="frame"
        data-testid="shop-detail__frame"
        class="aspect-(--aspect-card) h-[calc(var(--card-w-md)*8/7)] shrink-0"
        @pointerenter="onPointer"
        @pointermove="onPointer"
        @pointerleave="tilt.rest"
        @pointerup="tilt.lift"
        @pointercancel="tilt.rest"
      >
        <div
          ref="tilt_target"
          data-testid="shop-detail__tilt"
          class="size-full perspective-[600px]"
        >
          <transition :css="false" mode="out-in" @enter="onCardEnter" @leave="onCardLeave">
            <powerup-card
              :key="item.key"
              data-testid="shop-detail__card"
              :division="item.division"
              :palette="item.palette"
              :icon="item.icon"
              class="[--card-tilt:-1.5deg] [--card-shadow-depth:var(--bevel-sm)]"
            />
          </transition>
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
        <shop-item-description
          data-testid="shop-detail__description"
          :item
          class="text-base leading-snug"
        />
      </div>
    </div>

    <shop-buy-button :item class="mt-auto" />
  </section>
</template>
