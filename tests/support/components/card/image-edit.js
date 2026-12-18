import { vi } from 'vite-plus/test'
import { ref, shallowRef } from 'vue'

export function makeImageEdit(overrides = {}) {
  return {
    accept: 'image/png,image/jpeg,image/webp,image/gif',
    file_input: shallowRef(null),
    root: shallowRef(null),
    image_url: ref(undefined),
    has_image: ref(false),
    can_upload: ref(true),
    hovered: ref(false),
    dragging: ref(false),
    pending: ref(false),
    active: ref(false),
    covered: ref(false),
    error_message: ref(''),
    onFileChange: vi.fn(),
    onDragEnter: vi.fn(),
    onDragLeave: vi.fn(),
    onDragOver: vi.fn(),
    onDrop: vi.fn(),
    onPointerEnter: vi.fn(),
    onPointerLeave: vi.fn(),
    openPicker: vi.fn(),
    onRemove: vi.fn(),
    onDismissError: vi.fn(),
    ...overrides
  }
}
