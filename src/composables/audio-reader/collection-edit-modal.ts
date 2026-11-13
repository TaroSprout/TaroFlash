import { useOverlay } from '@/overlay/open'
import CollectionEdit, {
  type CollectionEditResponse
} from '@/views/audio-reader/collection-edit-modal.vue'

/**
 * Open the edit-collection modal (manage a collection's chapters + danger zone)
 * for `collection_id`. Resolves when the modal closes.
 */
export function useCollectionEditModal() {
  const { open } = useOverlay()

  function open_collection_edit(collection_id: number) {
    return open<CollectionEditResponse>(CollectionEdit, {
      props: { collection_id },
      placement: { base: 'center', sheet_below: '160x160' },
      open_sfx: 'dialog.open',
      close_sfx: 'dialog.close'
    })
  }

  return { open: open_collection_edit }
}
