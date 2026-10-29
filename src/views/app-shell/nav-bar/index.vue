<script setup lang="ts">
import { onBeforeUnmount, onMounted, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { useStatusBarText } from '@/composables/ui/status-bar-text'
import UiIcon from '@/components/ui-kit/icon.vue'
import BackButton from '@/views/app-shell/nav-bar/back-button.vue'

const { t } = useI18n()
const nav_bar = useTemplateRef('nav-bar')
let resize_observer: ResizeObserver | undefined

useStatusBarText('light') // Keep light in both themes, not useThemeStatusBarText: the nav bar's accent band sits behind the status bar.

onMounted(() => {
  publishHeight()

  if (!nav_bar.value) return

  resize_observer = new ResizeObserver(publishHeight)
  resize_observer.observe(nav_bar.value)
})

onBeforeUnmount(() => resize_observer?.disconnect())

function publishHeight() {
  const height = (nav_bar.value?.clientHeight ?? 0) + 24
  document.documentElement.style.setProperty('--nav-height', `${height}px`)
}
</script>

<template>
  <div
    data-testid="nav-bar__overscroll-fill"
    aria-hidden="true"
    class="absolute top-0 inset-x-0 -translate-y-full h-screen pointer-events-none bg-(--color-accent)"
  />
  <nav
    data-testid="nav-bar-container"
    ref="nav-bar"
    class="w-full sticky top-0 z-50 transform-[translateZ(0)] pt-safe-2 pb-8 sm:pt-safe-4 bg-(--color-accent) wave-bottom-[30px] flex justify-center"
  >
    <div
      data-testid="nav-bar"
      class="flex w-full max-w-(--page-width) items-center gap-4 px-safe-4 sm:px-safe-(--page-px) relative"
    >
      <back-button class="sm:absolute! sm:left-[max(--spacing(4),env(safe-area-inset-left))]" />
      <div
        data-testid="nav-bar__logo-lockup"
        class="max-sm:absolute max-sm:left-1/2 max-sm:top-1/2 max-sm:-translate-x-1/2 max-sm:-translate-y-1/2 flex items-center gap-1 min-h-9 text-3xl sm:text-4xl text-(--color-on-accent)"
      >
        <ui-icon src="logo" class="h-8 sm:h-9" />
        <div data-testid="nav-bar__wordmark" class="hidden sm:block">{{ t('app.title') }}</div>
      </div>
    </div>
  </nav>
</template>
