import type { ComputedRef, Ref, ShallowRef } from 'vue'

export type CardImageEdit = {
  accept: string
  file_input: ShallowRef<HTMLInputElement | null>
  root: ShallowRef<HTMLElement | null>
  image_url: ComputedRef<string | undefined>
  has_image: ComputedRef<boolean>
  can_upload: ComputedRef<boolean>
  hovered: Readonly<Ref<boolean>>
  dragging: Readonly<Ref<boolean>>
  pending: Readonly<Ref<boolean>>
  active: ComputedRef<boolean>
  covered: ComputedRef<boolean>
  error_message: ComputedRef<string>
  onFileChange: (e: Event) => void
  onDragEnter: (e: DragEvent) => void
  onDragLeave: (e: DragEvent) => void
  onDragOver: (e: DragEvent) => void
  onDrop: (e: DragEvent) => void
  onPointerEnter: () => void
  onPointerLeave: () => void
  openPicker: () => void | Promise<void>
  onRemove: () => Promise<void>
  onDismissError: () => void
}
