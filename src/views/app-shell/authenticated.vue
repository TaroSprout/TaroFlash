<script setup lang="ts">
import NavBar from '@/views/app-shell/nav-bar/index.vue'
import TaroPhone from '@/components/taro-phone/index.vue'
import { Dock } from '@/components/dock'
import { TaroPhoneDockChip } from '@/components/taro-phone'
import { markScreenLoading, markScreenReady } from '@/composables/dock'
import RouteSkeleton from '@/views/app-shell/route-skeleton.vue'
import { AppFrame } from '@/layout-context'
import { computed, onScopeDispose, watch } from 'vue'
import { useRoute, type RouteRecordNameGeneric } from 'vue-router'
import { useQueryCache } from '@pinia/colada'
import { onRefresh, setRefreshable } from '@/platform/refresh'
import { useOverlayStore } from '@/overlay'
import { useRouteTransition } from '@/composables/ui'
import { useResumeStudySession } from '@/composables/resume-study-session'
import { useMemberStore } from '@/stores/member'
import ScrollRegion from '@/components/layout-kit/scroll-region/index.vue'
import PendingDeletionNotice from '@/views/app-shell/pending-deletion-notice.vue'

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

onScopeDispose(() => {
  setRefreshable(false)
  stopRefresh()
})

function onScreenPending(screen: RouteRecordNameGeneric | undefined) {
  onSuspensePending()
  markScreenLoading(screen)
}

function onScreenResolve(screen: RouteRecordNameGeneric | undefined) {
  onSuspenseResolve()
  markScreenReady(screen)
}

watch(
  () => route.meta.refreshable === true && overlays.mounted.length === 0, // Pull-to-refresh is on only for a refreshable route with no overlay open, so a pull inside a modal never refreshes the page behind it.
  (on) => setRefreshable(on),
  { immediate: true }
)
</script>

<template>
  <app-frame>
    <template #header>
      <nav-bar />
    </template>

    <template #page-scroll>
      <scroll-region data-testid="page-scroll-region" target="html" gutter="none" reveal="scroll" />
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
      <dock>
        <template #side-phone>
          <taro-phone-dock-chip />
        </template>
      </dock>
    </template>

    <pending-deletion-notice v-if="member.pending_deletion" />
  </app-frame>
</template>
