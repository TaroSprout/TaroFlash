import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import generateUID from '@/utils/uid'
import type { SfxOptions } from '@/sfx/roles'
import { translate, type Copy } from '@/i18n'

export type NoticeState = 'success' | 'error' | 'warn' | 'info'
export type NoticeVariant = 'toast' | 'panel'

export type NoticeAction = {
  label: string
  onClick: () => void
  // Dismiss the notice once onClick has run.
  closesOnClick?: boolean
  sfx?: SfxOptions
}

type NoticeActionArgs = Omit<NoticeAction, 'label'> & { label: Copy }

type NoticeOptions = {
  subMessage?: Copy
  delay?: number
  persist?: boolean
  variant?: NoticeVariant
  actions?: NoticeActionArgs[]
  onDismiss?: () => void
  // Dims the page behind a panel; a toast ignores it. Defaults to true.
  backdrop?: boolean
  // Show the close (x) button. Defaults to true.
  closable?: boolean
  // Caller-defined sound played once, when the notice opens.
  sfx?: SfxOptions
}

export type Notice = Omit<NoticeOptions, 'subMessage' | 'actions'> & {
  message: string
  subMessage?: string
  actions?: NoticeAction[]
  state: NoticeState
  id: string
}

const DEFAULT_DELAY = 3000

function translateAction(action: NoticeActionArgs): NoticeAction {
  return { ...action, label: translate(action.label) }
}

export const useNoticeStore = defineStore('notice', () => {
  const notices = ref<Notice[]>([])

  const toast_notices = computed(() => notices.value.filter((n) => n.variant !== 'panel'))
  const panel_notices = computed(() => notices.value.filter((n) => n.variant === 'panel'))

  /** Returns the created notice so a caller can dismiss it later without waiting
   * for a user action — an action whose own work decides when the notice is done. */
  function addNotice(state: NoticeState, message: Copy, options?: NoticeOptions): Notice {
    const persist = options?.persist ?? Boolean(options?.actions?.length)
    const variant = options?.variant ?? 'toast'

    // One panel at a time; a newer one replaces it. Toasts still stack.
    if (variant === 'panel') {
      const existing_panels = notices.value.filter((n) => n.variant === 'panel')
      for (const panel of existing_panels) removeNotice(panel)
    }

    const notice: Notice = {
      variant: 'toast',
      delay: DEFAULT_DELAY,
      closable: true,
      backdrop: true,
      ...options,
      subMessage: translate(options?.subMessage),
      actions: options?.actions?.map(translateAction),
      persist,
      message: translate(message),
      state,
      id: generateUID()
    }

    notices.value.push(notice)

    return notice
  }

  function removeNotice(notice: Notice): void {
    const index = notices.value.findIndex((n) => n.id === notice.id)
    if (index !== -1) notices.value.splice(index, 1)
  }

  function warn(message: Copy, options?: NoticeOptions): Notice {
    return addNotice('warn', message, {
      ...options,
      sfx: { open: 'notice.error', ...options?.sfx }
    })
  }

  function success(message: Copy, options?: NoticeOptions): Notice {
    return addNotice('success', message, {
      ...options,
      sfx: { open: 'notice.success', ...options?.sfx }
    })
  }

  function error(message: Copy, options?: NoticeOptions): Notice {
    return addNotice('error', message, {
      ...options,
      sfx: { open: 'notice.error', ...options?.sfx }
    })
  }

  function info(message: Copy, options?: NoticeOptions): Notice {
    return addNotice('info', message, {
      ...options,
      sfx: { open: 'notice.info', ...options?.sfx }
    })
  }

  return {
    notices,
    toast_notices,
    panel_notices,
    removeNotice,
    warn,
    success,
    error,
    info
  }
})
