<script setup lang="ts">
import { RouterView } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useNoticeStore } from '@/stores/notice-store'
import NoticeToast from '@/components/ui-kit/notice/toast.vue'
import NoticePanel from '@/components/ui-kit/notice/panel.vue'
import OverlayHost from '@/components/overlay/host.vue'
import OverlayFrame from '@/layout-context/overlay-frame.vue'
import { overlayTarget } from '@/layout-context/overlay-layers'
import { springScaleIn } from '@/utils/animations/modal'
import { noticeToastListLeave } from '@/utils/animations/notice-toast'
import { applyMemberVolumes, setupAudio } from '@/sfx/volume-seam'
import { installAudioLifecycle } from '@/sfx/lifecycle'
import { useSessionStore } from '@/stores/session'
import { onMounted, onBeforeUnmount, defineAsyncComponent } from 'vue'
import logger from '@/utils/logger'
import { useThemeStore } from '@/stores/theme'
import { useMotionStore } from '@/stores/motion'
import { useMemberStore } from '@/stores/member'
import { withMemberPreferencesDefaults } from '@/utils/member/preferences'
import { watch } from 'vue'

const { t } = useI18n()
const notice = useNoticeStore()
const session = useSessionStore()
const theme = useThemeStore()
const motion = useMotionStore()
const member = useMemberStore()

// `false` in a production build, so the dynamic import below is dead code Rollup drops from the bundle.
const PerfOverlay = import.meta.env.DEV
  ? defineAsyncComponent(() => import('@/components/dev/perf-overlay.vue'))
  : null

watch(
  () => member.error,
  (err) => {
    if (!err) return

    notice.error(t('member.load-error'), {
      subMessage: t('member.load-error-sub'),
      variant: 'panel',
      closable: false,
      actions: [{ label: t('notice.refresh-label'), onClick: () => location.reload() }]
    })
  }
)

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
    motion.load()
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
  <router-view />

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

  <teleport defer :to="overlayTarget('notices')">
    <notice-panel
      v-for="item in notice.panel_notices"
      :key="item.id"
      :notice="item"
      @close="notice.removeNotice"
    />
  </teleport>

  <teleport defer :to="overlayTarget('dialogs')">
    <overlay-host />
  </teleport>

  <component :is="PerfOverlay" v-if="PerfOverlay" />
</template>
