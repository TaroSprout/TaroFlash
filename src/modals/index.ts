import { dialogCardPlacement, type ModalTable } from '@/overlay'

export const MODALS: ModalTable = {
  admin: {
    load: () => import('@/views/admin/index.vue').then((module) => module.default),
    placement: { base: 'center', sheet_below: '240x224' },
    open_sfx: 'dialog.open',
    close_sfx: 'dialog.close'
  },
  settings: {
    load: () => import('@/views/settings/index.vue').then((module) => module.default),
    placement: { base: 'center', sheet_below: '224x208' },
    open_sfx: 'dialog.open',
    close_sfx: 'dialog.close'
  },
  'account-access': {
    load: () => import('@/views/settings').then((module) => module.AccountAccess),
    placement: dialogCardPlacement('sm'),
    open_sfx: 'dialog.open-chime',
    close_sfx: 'dialog.close'
  },
  'study-session': {
    load: () => import('@/views/study-session/index.vue').then((module) => module.default),
    placement: dialogCardPlacement('lg'),
    open_sfx: 'notice.info',
    close_sfx: 'dialog.close'
  },
  'deck-settings': {
    load: () => import('@/views/deck-settings').then((module) => module.DeckSettings),
    placement: { base: 'center', sheet_below: '208x208' },
    open_sfx: 'dialog.open',
    close_sfx: 'dialog.close'
  },
  'collection-create': {
    load: () => import('@/views/audio-reader').then((module) => module.CollectionCreateModal),
    placement: { base: 'center', sheet_below: '160x160' },
    open_sfx: 'dialog.open',
    close_sfx: 'dialog.close'
  },
  'collection-edit': {
    load: () => import('@/views/audio-reader').then((module) => module.CollectionEditModal),
    placement: { base: 'center', sheet_below: '160x160' },
    open_sfx: 'dialog.open',
    close_sfx: 'dialog.close'
  },
  feedback: {
    load: () => import('@/components/feedback').then((module) => module.FeedbackBoard),
    placement: { base: 'center', sheet_below: '176x208' },
    open_sfx: 'dialog.open',
    close_sfx: 'dialog.close'
  },
  shop: {
    load: () => import('@/views/shop').then((module) => module.Shop),
    placement: dialogCardPlacement('xl'),
    open_sfx: 'dialog.open',
    close_sfx: 'dialog.close'
  },
  'upload-lesson': {
    load: () => import('@/views/audio-reader').then((module) => module.UploadLessonModal),
    placement: { base: 'center', sheet_below: '160x160' },
    open_sfx: 'dialog.open',
    close_sfx: 'dialog.close'
  }
}
