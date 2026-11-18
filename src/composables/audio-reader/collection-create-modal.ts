import { useOverlay } from '@/overlay'
import {
  CollectionCreateModal as CollectionCreate,
  type CollectionCreateResponse
} from '@/views/audio-reader'

/**
 * Open the create-collection modal. Resolves to the created LessonCollection,
 * or undefined if cancelled.
 */
export function useCollectionCreateModal() {
  const { open } = useOverlay()

  function open_collection_create() {
    return open<CollectionCreateResponse>(CollectionCreate, {
      placement: { base: 'center', sheet_below: '160x160' },
      open_sfx: 'dialog.open',
      close_sfx: 'dialog.close'
    })
  }

  return { open: open_collection_create }
}
