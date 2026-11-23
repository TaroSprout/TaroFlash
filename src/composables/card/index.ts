// Reusable, feature-neutral card primitives — import from this barrel, never a deep path.
// Deck-editor-specific orchestration lives in `@/views/deck/composables` instead.

export { useCardMutations, type CardMutations } from './mutations'
export { useCardSelection, type CardSelection } from './selection'
export { useFaceImageUpload, CARD_IMAGE_MAX_BYTES } from './face-image-upload'
export { useImageDropzone, type ImageFileError } from './image-dropzone'
export { useCardImageGate } from './image-gate'
export { useImageReveal } from './image-reveal'
export { useCardLimitGate } from './limit-gate'
export {
  useCardGrid,
  useCardGridAlign,
  type CardGridSize,
  type CardGridAlign
} from './use-card-grid'
