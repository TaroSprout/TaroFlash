<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import UiIcon from '@/components/ui-kit/icon.vue'
import UiButton from '@/components/ui-kit/button.vue'
import { NOTICE_ICON, NOTICE_PALETTE } from './state-config'
import { useSwipeDismiss } from './use-swipe-dismiss'
import { usePausableTimer } from './use-pausable-timer'
import { useMatchMedia } from '@/composables/ui/media-query'
import { emitSfx } from '@/sfx/bus'
import { type Notice, type NoticeAction } from '@/stores/notice-store'

type NoticeToastProps = {
  notice: Notice
}

const { notice } = defineProps<NoticeToastProps>()

const emit = defineEmits<{
  (e: 'close', notice: Notice): void
}>()

const { t } = useI18n()
const root_ref = ref<HTMLElement | null>(null)
const is_coarse = useMatchMedia('coarse')

useSwipeDismiss(root_ref, { directions: ['up'], onDismiss: () => closeToast() })
const { stop: stopAutoClose } = usePausableTimer(root_ref, closeToast, {
  delay: notice.delay,
  persist: notice.persist
})

onMounted(() => {
  if (notice.sfx?.open) emitSfx(notice.sfx.open)
})

function closeToast(): void {
  stopAutoClose()
  notice.onDismiss?.()
  emit('close', notice)
}

function onActionClick(action: NoticeAction) {
  action.onClick()
  if (action.closesOnClick) closeToast()
}
</script>

<template>
  <div
    ref="root_ref"
    data-testid="ui-kit-notice-toast"
    :data-palette="NOTICE_PALETTE[notice.state]"
    data-station="float"
    class="group/notice-toast relative rounded-4 pointer-events-auto grid grid-cols-[auto_1fr] items-center w-full side-dock:w-72 desktop:w-72 gap-x-4 gap-y-3 bg-surface p-4 text-ink bevel-drop-sm"
  >
    <ui-icon
      :src="NOTICE_ICON[notice.state]"
      class="size-7.5 place-self-center text-(--color-accent-text)"
    />

    <div
      data-testid="ui-kit-notice-toast__body"
      class="flex flex-1 flex-col"
      :class="notice.closable && !is_coarse ? 'pr-5.5' : ''"
    >
      <p class="text-lg">{{ notice.message }}</p>
      <p class="text-ink-muted" v-if="notice.subMessage">{{ notice.subMessage }}</p>
    </div>

    <div
      v-if="notice.actions?.length"
      data-testid="ui-kit-notice-toast__actions"
      class="col-span-2 w-full flex gap-1 justify-end"
    >
      <ui-button
        neutral
        v-for="action in notice.actions"
        :key="action.label"
        size="sm"
        :sfx="{ press: action.sfx?.press || 'ui.press' }"
        @press="onActionClick(action)"
      >
        {{ action.label }}
      </ui-button>
    </div>

    <ui-button
      neutral
      v-if="notice.closable && !is_coarse"
      data-testid="ui-kit-notice-toast__close"
      icon-only
      icon-left="close"
      class="absolute! -right-2 -top-2 [--btn-bg-color:var(--color-well)]! opacity-0 transition-opacity group-hover/notice-toast:opacity-100 group-focus-within/notice-toast:opacity-100"
      :sfx="{ press: 'ui.press' }"
      @press="closeToast"
    >
      {{ t('notice.close-label') }}
    </ui-button>
  </div>
</template>
