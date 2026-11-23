import { useOverlay } from '@/overlay'
import alert, { type AlertType } from '@/components/ui-kit/alert.vue'
import type { SfxRole } from '@/sfx/roles'
import { translate, type Copy } from '@/i18n'

type AlertArgs = {
  title?: Copy
  message?: Copy
  confirmLabel?: Copy
  cancelLabel?: Copy
  openAudio?: SfxRole
  cancelAudio?: SfxRole
  confirmAudio?: SfxRole
}

/**
 * Confirm/cancel prompt opened on the overlay stack. `warn` and `info` both
 * resolve `response` to the user's choice — `true` on confirm, `false` (or
 * `undefined`) on cancel/dismiss.
 */
export function useAlert() {
  const { open } = useOverlay()

  function warn(args?: AlertArgs) {
    return _openAlert('warn', args)
  }

  function info(args?: AlertArgs) {
    return _openAlert('info', args)
  }

  function _openAlert(type: AlertType, args?: AlertArgs) {
    const {
      openAudio = 'notice.error',
      cancelAudio = 'dialog.dismiss',
      title,
      message,
      confirmLabel,
      cancelLabel,
      ...props
    } = args ?? {}

    const copy = {
      title: translate(title),
      message: translate(message),
      confirmLabel: translate(confirmLabel),
      cancelLabel: translate(cancelLabel)
    }

    const { result, close } = open<boolean>(alert, {
      open_sfx: openAudio,
      props: { type, cancelAudio, ...copy, ...props }
    })

    return { response: result, close }
  }

  return { warn, info }
}
