<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { useStatusBarText } from '@/composables/ui/status-bar-text'
import { useLayoutContext } from '@/layout-context/context'
import { useResolvedDock } from '@/components/dock/declarations'
import UiIcon from '@/components/ui-kit/icon.vue'
import BackKey from '@/components/dock/back-key.vue'

const route = useRoute()
const { answer } = useLayoutContext()
const resolved = useResolvedDock()

useStatusBarText('light') // Keep light in both themes, not useThemeStatusBarText: the nav bar's accent band sits behind the status bar.

const layout_mode = computed(() => answer.value?.layout_mode)

const show_back_key = computed(() => {
  if (layout_mode.value === 'bottom-dock') return resolved.value.back_key
  if (layout_mode.value === 'side-dock') return false

  return route.name !== 'dashboard'
})

const back_key_look = computed(() =>
  layout_mode.value === 'bottom-dock' ? 'faceless' : 'inverted'
)
</script>

<template>
  <div
    data-testid="nav-bar__overscroll-fill"
    aria-hidden="true"
    class="absolute top-0 inset-x-0 -translate-y-full h-screen pointer-events-none bg-(--color-accent)"
  />
  <nav
    data-testid="nav-bar-container"
    class="w-full sticky top-0 z-50 transform-[translateZ(0)] h-(--header-height) pt-safe-2 pb-8 bg-(--color-accent) wave-bottom-[30px] flex"
  >
    <div
      data-testid="nav-bar"
      class="relative flex w-full items-center gap-4 pl-(--content-start) pr-(--content-end)"
    >
      <back-key v-if="show_back_key" :look="back_key_look" class="nav-bar__back-key" />
      <div
        data-testid="nav-bar__logo-lockup"
        class="nav-bar__leaf flex items-center text-(--color-on-accent)"
      >
        <ui-icon src="logo" class="h-8" />
      </div>
    </div>
  </nav>
</template>

<style scoped>
.layout-frame[data-layout-mode='bottom-dock'] .nav-bar__leaf {
  position: absolute;
  left: 50%;
  top: 50%;
  translate: -50% -50%;
}

.layout-frame[data-layout-mode='bottom-dock'] .nav-bar__back-key {
  position: absolute;
  left: calc(env(safe-area-inset-left) + 14px);
  top: 50%;
  translate: 0 -50%;
}

.layout-frame[data-layout-mode='side-dock'] .nav-bar__leaf {
  position: absolute;
  right: calc(env(safe-area-inset-right) + var(--dock-lane-width) / 2);
  top: 50%;
  translate: 50% -50%;
}

.layout-frame[data-layout-mode='side-dock'][data-dock-lane='app'][data-top-status-bar='true']
  .nav-bar__leaf {
  right: auto;
  left: 50%;
  translate: -50% -50%;
}

.layout-frame[data-layout-mode='side-dock'][data-dock-lane='os'] .nav-bar__leaf {
  position: static;
  translate: none;
}

.layout-frame[data-camera-corner='top-left'][data-layout-mode='bottom-dock'] .nav-bar__leaf,
.layout-frame[data-camera-corner='top-left'][data-dock-lane='app'][data-top-status-bar='true']
  .nav-bar__leaf {
  left: env(safe-area-inset-left);
  right: env(safe-area-inset-left);
  width: fit-content;
  margin-inline: auto;
  translate: 0 -50%;
}

.layout-frame[data-layout-mode='desktop'] .nav-bar__back-key {
  position: absolute;
  left: calc(var(--content-start) - var(--content-padding) + 16px);
}
</style>
