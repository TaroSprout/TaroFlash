import {
  computed,
  onBeforeUnmount,
  ref,
  shallowRef,
  toValue,
  watch,
  type MaybeRefOrGetter
} from 'vue'
import { useI18n } from 'vue-i18n'
import { useCardMutations } from './mutations'
import { useCardImageGate } from './image-gate'
import { useImageDropzone } from './image-dropzone'
import type { CardImageEdit } from './image-edit'
import { cardImageUrl } from '@/api/media'
import { useNoticeStore } from '@/stores/notice-store'
import { useEventListener } from '@/composables/ui'
import { emitSfx } from '@/sfx/bus'
import { collapseFaceImage, revealFaceImage } from '@/utils/animations/face-image'
import { bytesToMbLabel } from '@/utils/file-size'

// Well below the storage bucket's 10 MiB backstop — card images render small.
export const CARD_IMAGE_MAX_BYTES = 2 * 1024 * 1024

// How long a fresh drop/pick suppresses the replace scrim, so the new image stays visible.
const SUPPRESS_HOVER_MS = 1000

type UseFaceImageUploadOptions = {
  card: MaybeRefOrGetter<Card | undefined>
  side: MaybeRefOrGetter<'front' | 'back'>
}

type FaceImageEdit = CardImageEdit & { reset: () => void }

/**
 * Drives one card face's image-upload interaction: drag/drop + file-picker
 * plumbing, the hover/drag/error overlay state, and the upload/remove actions.
 * Layout-agnostic — the consumer decides how to present `active`/`has_image`.
 */
export function useFaceImageUpload({ card, side }: UseFaceImageUploadOptions): FaceImageEdit {
  const { t } = useI18n()
  const notice = useNoticeStore()
  const { guardCardImage } = useCardImageGate()
  const mutations = useCardMutations(() => toValue(card)?.deck_id)

  const file_input = shallowRef<HTMLInputElement | null>(null)
  const root = shallowRef<HTMLElement | null>(null)
  const hovered = ref(false)
  const hover_suppressed = ref(false)
  const pending = ref(false)
  let reveal_pending = false
  let suppress_timer: ReturnType<typeof setTimeout> | undefined

  const {
    dragging,
    error: file_error,
    clearError,
    cancelDrag,
    accept,
    browse,
    onFileChange,
    onDragEnter,
    onDragLeave,
    onDragOver,
    onDrop
  } = useImageDropzone({
    maxBytes: CARD_IMAGE_MAX_BYTES,
    fileInput: file_input,
    onFile: uploadFile,
    onError: () => emitSfx('ui.rejected'),
    guard: guardCardImage,
    dragCue: () => can_upload.value
  })

  const image_path = computed(() => {
    const face_card = toValue(card)

    return toValue(side) === 'front' ? face_card?.front_image_path : face_card?.back_image_path
  })
  const image_url = computed(() => (image_path.value ? cardImageUrl(image_path.value) : undefined))
  const has_image = computed(() => !!image_path.value)
  // Temp cards (id <= 0) aren't persisted yet, and image RPCs need a real row.
  const can_upload = computed(() => (toValue(card)?.id ?? 0) > 0)
  // Also true on an error, so the image stays in its hover state behind the error scrim.
  const active = computed(
    () => ((hovered.value || dragging.value) && !hover_suppressed.value) || !!file_error.value
  )
  // Blocks focus/typing behind a drag or error overlay the user can't see past.
  const covered = computed(() => dragging.value || !!file_error.value)
  const error_message = computed(() => {
    if (file_error.value === 'invalid-type') return t('card.image-editor.invalid-type-error')
    if (file_error.value !== 'too-large') return ''

    const max = bytesToMbLabel(CARD_IMAGE_MAX_BYTES)
    return t('card.image-editor.too-large-error', { max })
  })
  const outside_press_target = computed(() => (file_error.value ? document : null))
  useEventListener(outside_press_target, 'pointerdown', onDocumentPointerDown)

  onBeforeUnmount(() => {
    clearTimeout(suppress_timer)
    document.removeEventListener('pointerdown', onDocumentPointerDown)
  })

  /** Upload a validated file to this face, suppressing the scrim afterwards. */
  async function uploadFile(file: File) {
    if (!can_upload.value) return

    suppressHover()
    pending.value = true

    try {
      await mutations.setCardImage(toValue(card)!.id!, toValue(side), file)
    } catch (err) {
      const cause = err instanceof Error ? err.cause : undefined
      notice.error(
        cause === 'insert'
          ? 'toast.error.card-image-save-failed'
          : 'toast.error.card-image-upload-failed'
      )
      pending.value = false
      return
    }

    emitSfx('file.accepted')
    reveal_pending = true
    pending.value = false
  }

  /** The currently rendered image element for this face, across layouts. */
  function faceImageEl() {
    return root.value?.querySelector<HTMLElement>(
      '[data-testid="image-dropzone__image"], [data-testid="card-face__image"]'
    )
  }

  /** Scale-in the image once the new face has rendered. */
  function revealUploadedImage() {
    const img = faceImageEl()
    if (img) revealFaceImage(img)
  }

  /**
   * Remove this face's image. Clicks snap; the image scales down before the
   * deletion runs, and the trash sfx plays once the removal lands.
   */
  async function onRemove() {
    if (!can_upload.value) return

    emitSfx('ui.press')
    clearError()

    const img = faceImageEl()
    if (img) await collapseFaceImage(img)

    pending.value = true

    try {
      await mutations.deleteCardImage(toValue(card)!.id!, toValue(side))
      emitSfx('card.delete')
    } catch {
      notice.error('toast.error.card-image-delete-failed')
    } finally {
      pending.value = false
    }
  }

  /**
   * Open the file picker, gated on the paid-images check. A free member gets the
   * upgrade alert instead; the drop path is gated via the dropzone `guard`.
   */
  async function openPicker() {
    if (!(await guardCardImage())) return

    emitSfx('ui.select')
    browse()
  }

  function onDismissError() {
    emitSfx('ui.press')
    clearError()
  }

  // Holds the replace scrim off until the pointer leaves once, or the timeout releases it.
  function suppressHover() {
    hover_suppressed.value = true
    clearTimeout(suppress_timer)
    suppress_timer = setTimeout(() => (hover_suppressed.value = false), SUPPRESS_HOVER_MS)
  }

  function onPointerEnter() {
    hovered.value = true
  }

  function onPointerLeave() {
    hovered.value = false
    clearTimeout(suppress_timer)
    hover_suppressed.value = false
  }

  function reset() {
    clearError()
    cancelDrag()
    onPointerLeave()
  }

  // Dismiss a lingering error when the user commits attention to another card.
  function onDocumentPointerDown(e: PointerEvent) {
    const el = root.value
    if (el && !el.contains(e.target as Node)) onDismissError()
  }

  // Post-flush so the freshly-mounted <img> is queryable; reveal follows the DOM, not the upload.
  watch(
    image_path,
    (path) => {
      if (!reveal_pending || !path) return

      reveal_pending = false
      revealUploadedImage()
    },
    { flush: 'post' }
  )

  return {
    accept,
    file_input,
    root,
    image_url,
    has_image,
    can_upload,
    hovered,
    dragging,
    pending,
    active,
    covered,
    error_message,
    onFileChange,
    onDragEnter,
    onDragLeave,
    onDragOver,
    onDrop,
    onPointerEnter,
    onPointerLeave,
    openPicker,
    onRemove,
    onDismissError,
    reset
  }
}
