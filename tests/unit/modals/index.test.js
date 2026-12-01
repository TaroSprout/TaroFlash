import { describe, test, expect } from 'vite-plus/test'
import { MODALS } from '@/modals'
import AdminComponent from '@/views/admin/index.vue'
import SettingsComponent from '@/views/settings/index.vue'
import StudySession from '@/views/study-session/index.vue'
import { AccountAccess } from '@/views/settings'
import { DeckSettings } from '@/views/deck-settings'
import { CollectionCreateModal, CollectionEditModal, UploadLessonModal } from '@/views/audio-reader'
import { FeedbackBoard } from '@/components/feedback'
import { Shop } from '@/views/shop'

const DIALOG_SOUNDS = { open_sfx: 'dialog.open', close_sfx: 'dialog.close' }

describe('MODALS', () => {
  test('registers exactly the page modals callers open by key', () => {
    expect(Object.keys(MODALS).sort((a, b) => a.localeCompare(b))).toEqual([
      'account-access',
      'admin',
      'collection-create',
      'collection-edit',
      'deck-settings',
      'feedback',
      'settings',
      'shop',
      'study-session',
      'upload-lesson'
    ])
  })

  test.each([
    ['admin', AdminComponent],
    ['settings', SettingsComponent],
    ['account-access', AccountAccess],
    ['study-session', StudySession],
    ['deck-settings', DeckSettings],
    ['collection-create', CollectionCreateModal],
    ['collection-edit', CollectionEditModal],
    ['upload-lesson', UploadLessonModal],
    ['feedback', FeedbackBoard],
    ['shop', Shop]
  ])('%s loads its page component', async (key, component) => {
    await expect(MODALS[key].load()).resolves.toBe(component)
  })

  test.each([
    ['admin', { base: 'center', sheet_below: '240x224' }, DIALOG_SOUNDS],
    ['settings', { base: 'center', sheet_below: '224x208' }, DIALOG_SOUNDS],
    [
      'account-access',
      { base: 'center', sheet_below: '160x160', full_bleed: true, dialog_card_size: 'sm' },
      { open_sfx: 'dialog.open-chime', close_sfx: 'dialog.close' }
    ],
    [
      'study-session',
      { base: 'center', sheet_below: '160x208', full_bleed: true, dialog_card_size: 'lg' },
      { open_sfx: 'notice.info', close_sfx: 'dialog.close' }
    ],
    ['deck-settings', { base: 'center', sheet_below: '208x208' }, DIALOG_SOUNDS],
    ['collection-create', { base: 'center', sheet_below: '160x160' }, DIALOG_SOUNDS],
    ['collection-edit', { base: 'center', sheet_below: '160x160' }, DIALOG_SOUNDS],
    ['upload-lesson', { base: 'center', sheet_below: '160x160' }, DIALOG_SOUNDS],
    ['feedback', { base: 'center', sheet_below: '176x208' }, DIALOG_SOUNDS],
    [
      'shop',
      { base: 'center', sheet_below: '240x208', full_bleed: true, dialog_card_size: 'xl' },
      DIALOG_SOUNDS
    ]
  ])('%s opens with its placement and sounds', (key, placement, sounds) => {
    const { placement: actual_placement, open_sfx, close_sfx } = MODALS[key]

    expect(actual_placement).toEqual(placement)
    expect({ open_sfx, close_sfx }).toEqual(sounds)
  })
})
