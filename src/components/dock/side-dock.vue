<script setup lang="ts">
import { computed, ref } from 'vue'
import DockKey from './dock-key.vue'
import BackKey from './back-key.vue'
import { dockPillKeyEnter, dockPillKeyLeave } from '@/utils/animations/dock-pill'
import { useStageDriver } from '@/components/layout-kit/stage'
import { dockSlotKey, type DockSlot } from '@/composables/dock'

type SideDockProps = {
  back_key: boolean
  top: DockSlot[]
  foot: DockSlot[]
  phone: boolean
}

const { back_key, top, foot, phone } = defineProps<SideDockProps>()

defineSlots<{ phone?: () => unknown }>()

const top_pill = ref<HTMLElement | null>(null)
const foot_pill = ref<HTMLElement | null>(null)

const { driveHeight: driveTopPill } = useStageDriver(top_pill)
const { driveHeight: driveFootPill } = useStageDriver(foot_pill)

const top_enter = dockPillKeyEnter(driveTopPill)
const top_leave = dockPillKeyLeave(driveTopPill)
const foot_enter = dockPillKeyEnter(driveFootPill)
const foot_leave = dockPillKeyLeave(driveFootPill)

const top_group = computed(() => keyed(top))
const foot_group = computed(() => keyed(foot))

function keyed(group: DockSlot[]) {
  const seen = new Map<string, number>()

  return group.map((dock_slot) => {
    const base = dockSlotKey(dock_slot)
    const count = seen.get(base) ?? 0
    seen.set(base, count + 1)

    return { id: count ? `${base}#${count}` : base, dock_slot }
  })
}
</script>

<template>
  <div
    data-testid="side-dock"
    class="side-dock group/side-dock ui-kit-btn-tokens--xl absolute top-(--dock-box-top) bottom-(--dock-box-bottom) right-[calc(var(--dock-box-end)+var(--frame-gutter))] data-[dock-box=previous]:top-(--dock-prev-box-top) data-[dock-box=previous]:bottom-(--dock-prev-box-bottom) data-[dock-box=previous]:right-[calc(var(--dock-prev-box-end)+var(--frame-gutter))] w-(--dock-lane-width) data-[dock-box=previous]:w-(--dock-prev-lane-width) transition-[top,bottom] duration-(--dock-move)"
  >
    <div
      data-testid="side-dock__rail"
      class="side-dock__rail absolute inset-y-0 left-(--dock-axis) group-data-[dock-box=previous]/side-dock:left-(--dock-prev-axis) -translate-x-1/2 w-max flex flex-col items-center justify-between transition-[left] duration-(--dock-move)"
    >
      <div data-testid="side-dock__head" class="side-dock__head flex flex-col items-center">
        <div
          v-if="phone"
          data-testid="side-dock__phone"
          class="side-dock__phone pointer-events-auto"
        >
          <slot name="phone" />
        </div>

        <div
          ref="top_pill"
          data-testid="side-dock__top-pill"
          class="side-dock__pill dock-lane-glass pointer-events-auto data-[empty=true]:h-0"
          :data-empty="!back_key && !top_group.length"
        >
          <transition-group
            tag="div"
            data-testid="side-dock__top"
            class="side-dock__keys relative flex flex-col items-center"
            :css="false"
            @enter="top_enter"
            @leave="top_leave"
          >
            <div v-if="back_key" key="back-key" data-testid="side-dock__back-key">
              <back-key look="solid" />
            </div>
            <div v-for="{ id, dock_slot } in top_group" :key="id" data-testid="side-dock__slot">
              <dock-key :dock_slot="dock_slot" vertical />
            </div>
          </transition-group>
        </div>
      </div>

      <div
        ref="foot_pill"
        data-testid="side-dock__foot-pill"
        class="side-dock__pill dock-lane-glass pointer-events-auto data-[empty=true]:h-0"
        :data-empty="!foot_group.length"
      >
        <transition-group
          tag="div"
          data-testid="side-dock__foot"
          class="side-dock__keys relative flex flex-col items-center"
          :css="false"
          @enter="foot_enter"
          @leave="foot_leave"
        >
          <div v-for="{ id, dock_slot } in foot_group" :key="id" data-testid="side-dock__slot">
            <dock-key :dock_slot="dock_slot" vertical />
          </div>
        </transition-group>
      </div>
    </div>
  </div>
</template>

<style scoped>
.side-dock {
  --side-dock-gap: 10px;
  --side-dock-foot-gap: 24px;
  --side-dock-top-gap: 12px;
  --side-dock-pill-radius: calc(var(--btn-border-radius) + var(--side-dock-pad));
  --side-dock-phone-scale: 0.7;
  --side-dock-phone-hang: 2px;
  --side-dock-phone-width: calc(var(--spacing) * 16.25 * var(--side-dock-phone-scale));
  --side-dock-phone-height: calc(var(--spacing) * 22 * var(--side-dock-phone-scale));
}

.layout-frame[data-dock-lane='os'] .side-dock {
  --side-dock-phone-scale: 0.62;
  --side-dock-top-gap: 0px;
}

.side-dock__rail {
  padding-top: var(--side-dock-top-gap);
  padding-bottom: calc(var(--side-dock-foot-gap) + var(--dock-safe-bottom));
}

.side-dock[data-dock-box='previous'] .side-dock__rail {
  padding-bottom: calc(var(--side-dock-foot-gap) + var(--dock-prev-safe-bottom));
}

.side-dock__head {
  gap: var(--side-dock-gap);
}

.side-dock__phone {
  --phone-sm-scale: var(--side-dock-phone-scale);

  width: var(--side-dock-phone-width);
  height: var(--side-dock-phone-height);
}

.layout-frame[data-dock-lane='app'] .side-dock__phone {
  margin-top: calc(
    var(--side-dock-phone-hang) - var(--side-dock-top-gap) - var(--side-dock-phone-height)
  );
}

.side-dock__pill {
  overflow: hidden;
  border-radius: var(--side-dock-pill-radius);
}

.side-dock__keys {
  padding: var(--side-dock-pad);
  gap: var(--side-dock-gap);
}
</style>
