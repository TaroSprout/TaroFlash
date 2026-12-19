<script setup lang="ts">
import { RouterView } from 'vue-router'
import { useNoticeStore } from '@/stores/notice-store'
import { Panel as NoticePanel, Toast as NoticeToast } from '@/components/ui-kit/notice'
import { OverlayHost } from '@/overlay'
import { OverlayFrame, overlayTarget } from '@/layout-context'
import { springScaleIn } from '@/utils/animations/modal'
import { noticeToastListLeave } from '@/utils/animations/notice-toast'
import { applyMemberVolumes, setupAudio } from '@/sfx/volume-seam'
import { installAudioLifecycle } from '@/sfx/lifecycle'
import { useSessionStore } from '@/stores/session'
import { onMounted, onBeforeUnmount, defineAsyncComponent, watch } from 'vue'
import logger from '@/utils/logger'
import { useThemeStore } from '@/stores/theme'
import { useMemberStore } from '@/stores/member'
import { useQueryErrorNotice } from '@/composables/query-error-notice'
import { useDeviceDatabaseNotice } from '@/composables/device-database-notice'
import { useLedgerStore } from '@/stores/ledger'
import { withMemberPreferencesDefaults } from '@/utils/member/preferences'

const notice = useNoticeStore()
const session = useSessionStore()
const theme = useThemeStore()
const member = useMemberStore()
useLedgerStore()
useQueryErrorNotice(() => member.error, 'member.load-error', {
  subMessage: 'member.load-error-sub',
  variant: 'panel',
  closable: false,
  actions: [{ label: 'notice.refresh-label', onClick: () => location.reload() }]
})
useDeviceDatabaseNotice()

// `false` in a production build, so the dynamic import below is dead code Rollup drops from the bundle.
const PerfOverlay = import.meta.env.DEV
  ? defineAsyncComponent(() => import('@/components/dev').then((module) => module.PerfOverlay))
  : null

watch(
  () => member.profile_missing,
  (missing) => {
    if (!missing) return

    session.forceLogout('account-deleted')
  },
  { immediate: true }
)

watch(
  () => member.preferences,
  (prefs) => {
    const resolved = withMemberPreferencesDefaults(prefs)
    document.documentElement.setAttribute(
      'data-left-hand',
      String(resolved.accessibility.left_hand)
    )
    applyMemberVolumes(resolved.audio)
  },
  { immediate: true, deep: true }
)

let teardownAudioLifecycle: (() => void) | undefined

const scheduleIdle =
  typeof window !== 'undefined' && 'requestIdleCallback' in window
    ? (cb: () => void) => (window as any).requestIdleCallback(cb, { timeout: 3000 })
    : (cb: () => void) => setTimeout(cb, 0)

onMounted(() => {
  try {
    theme.load()
    session.startLoading()
  } catch (e: any) {
    logger.error(e.message, e)
  } finally {
    session.stopLoading()
  }

  scheduleIdle(() => {
    setupAudio()
      .then(() => {
        teardownAudioLifecycle = installAudioLifecycle()
      })
      .catch((e: any) => logger.error(e.message, e))
  })
})

onBeforeUnmount(() => {
  teardownAudioLifecycle?.()
})
</script>

<template>
  <router-view :key="member.id" />

  <overlay-frame />

  <teleport defer :to="overlayTarget('toasts')">
    <transition-group
      :css="false"
      move-class="transition-transform duration-200 ease-out"
      @enter="springScaleIn"
      @leave="noticeToastListLeave"
    >
      <notice-toast
        v-for="item in notice.toast_notices"
        :key="item.id"
        :notice="item"
        @close="notice.removeNotice"
      />
    </transition-group>
  </teleport>

  <notice-panel
    v-for="item in notice.panel_notices"
    :key="item.id"
    :notice="item"
    @close="notice.removeNotice"
  />

  <overlay-host />

  <component :is="PerfOverlay" v-if="PerfOverlay" />
</template>
