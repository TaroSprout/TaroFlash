<script setup lang="ts">
import NavBar from '@/views/app-shell/nav-bar/index.vue'
import TaroPhone from '@/components/taro-phone/index.vue'
import MobileDockHost from '@/components/mobile-dock/mobile-dock-host.vue'
import Dock from '@/components/dock/dock.vue'
import RouteSkeleton from '@/views/app-shell/route-skeleton.vue'
import AppFrame from '@/layout-context/app-frame.vue'
import { computed, onScopeDispose, watch } from 'vue'
import { useRoute, type RouteRecordNameGeneric } from 'vue-router'
import { useQueryCache } from '@pinia/colada'
import { onRefresh, setRefreshable } from '@/platform/refresh'
import { useOverlayStore } from '@/stores/overlay-stack'
import { useRouteTransition } from '@/composables/ui/route-transition'
import { useResumeStudySession } from '@/views/study-session/composables/session-resume'
import { useMemberStore } from '@/stores/member'
import { usePendingDeletionNotice } from '@/composables/member/pending-deletion-notice'
import { markScreenLoading, markScreenReady } from '@/components/dock/declarations'

const { show_skeleton_overlay, onSuspensePending, onSuspenseResolve, onLeave, onEnter } =
  useRouteTransition()
const member = useMemberStore()

useResumeStudySession()

const route = useRoute()
const overlays = useOverlayStore()
const query_cache = useQueryCache()

/**
 * Masks the real route while it's mid-transition, and also for the whole
 * time a member is pending-deletion — so their account/profile never paints
 * behind the restore dialog. Same visual state as a cold load.
 */
const show_skeleton = computed(() => show_skeleton_overlay.value || member.pending_deletion)

const stopRefresh = onRefresh(async () => {
  await query_cache.invalidateQueries()
})

function onScreenPending(screen: RouteRecordNameGeneric | undefined) {
  onSuspensePending()
  markScreenLoading(screen)
}

function onScreenResolve(screen: RouteRecordNameGeneric | undefined) {
  onSuspenseResolve()
  markScreenReady(screen)
}

/**
 * A suspended (pending-deletion) member is admitted to the shell and sees
 * the route skeleton — the checkpoint no longer diverts them to welcome.
 * The restore dialog opens over that skeleton once the member row confirms
 * the pending state. `immediate` so a cold load on an already-suspended
 * member still fires when the row resolves.
 */
watch(
  () => member.pending_deletion,
  (pending) => {
    if (pending) usePendingDeletionNotice().open()
  },
  { immediate: true }
)

watch(
  () => route.meta.refreshable === true && overlays.entries.length === 0, // Pull-to-refresh is on only for a refreshable route with no overlay open, so a pull inside a modal never refreshes the page behind it.
  (on) => setRefreshable(on),
  { immediate: true }
)

onScopeDispose(() => {
  setRefreshable(false)
  stopRefresh()
})
</script>

<template>
  <app-frame>
    <template #header>
      <nav-bar />
    </template>

    <router-view v-slot="{ Component, route }">
      <transition :css="false" @leave="onLeave" @enter="onEnter">
        <div :key="route.name as string" data-testid="route-container" class="relative">
          <suspense @pending="onScreenPending(route.name)" @resolve="onScreenResolve(route.name)">
            <component :is="Component" :class="{ invisible: show_skeleton }" />
            <template #fallback>
              <route-skeleton :name="route.name" />
            </template>
          </suspense>
          <div v-if="show_skeleton" data-testid="route-skeleton-overlay" class="absolute inset-0">
            <route-skeleton :name="route.name" />
          </div>
        </div>
      </transition>
    </router-view>

    <template #dock>
      <taro-phone />
      <mobile-dock-host />
      <dock />
    </template>
  </app-frame>
</template>
