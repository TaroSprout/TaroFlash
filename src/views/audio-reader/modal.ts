import type { CollectionCreateResponse } from './collection-create-modal.vue'
import type { CollectionEditResponse } from './collection-edit-modal.vue'
import type { UploadLessonResponse } from './upload-lesson-modal/index.vue'

declare module '@/overlay' {
  interface ModalRegistry {
    'collection-create': { props: Record<string, never>; result: CollectionCreateResponse }
    'collection-edit': { props: { collection_id: number }; result: CollectionEditResponse }
    'upload-lesson': { props: { collection_id: number }; result: UploadLessonResponse }
  }
}
