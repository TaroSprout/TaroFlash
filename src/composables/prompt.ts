import { useOverlay } from '@/overlay'
import prompt from '@/components/ui-kit/prompt.vue'
import type { SfxRole } from '@/sfx/roles'
import { translate, type Copy } from '@/i18n'

type PromptArgs = {
  title: Copy
  message?: Copy
  label?: Copy
  placeholder?: Copy
  initialValue?: string
  confirmLabel: Copy
  cancelLabel?: Copy
  maxLength?: number
  openAudio?: SfxRole
  cancelAudio?: SfxRole
  confirmAudio?: SfxRole
}

/**
 * Single-text-field counterpart to {@link useAlert} — for actions that need a
 * name before they can run (naming a new preset, renaming an existing one).
 *
 * `response` resolves to the trimmed string, or `undefined` when cancelled or
 * dismissed. The modal blocks confirm on an empty value, so a resolved string
 * is always non-empty.
 */
export function usePrompt() {
  const { open } = useOverlay()

  function ask(args: PromptArgs) {
    const {
      openAudio = 'notice.error',
      cancelAudio = 'dialog.dismiss',
      title,
      message,
      label,
      placeholder,
      confirmLabel,
      cancelLabel,
      ...props
    } = args

    const copy = {
      title: translate(title),
      message: translate(message),
      label: translate(label),
      placeholder: translate(placeholder),
      confirmLabel: translate(confirmLabel),
      cancelLabel: translate(cancelLabel)
    }

    const { result } = open<string>(prompt, {
      open_sfx: openAudio,
      props: { cancelAudio, ...copy, ...props }
    })

    return { response: result }
  }

  return { ask }
}
