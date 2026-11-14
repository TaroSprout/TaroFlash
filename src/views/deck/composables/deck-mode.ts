import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useDockMode, type DockMode } from '@/composables/dock-mode'
import type { CardSelection } from '@/composables/card'
import type { DockDeclaration, DockSlot } from '@/components/dock/resolve'
import type { SfxRole } from '@/sfx/roles'
import type { CardActions } from './actions'
import type { CardImport } from './card-import'

export type DeckMode = 'select' | 'import' | 'edit' | 'reorder'

export type DeckModes = ReturnType<typeof useDockMode<DeckMode>>

const BASE_SFX: Record<DeckMode, SfxRole> = {
  select: 'ui.deselect',
  import: 'ui.select',
  edit: 'ui.select',
  reorder: 'dialog.close'
}

export function deckBaseSfx(from: DeckMode): SfxRole {
  return BASE_SFX[from]
}

function declare(slots: DockSlot[], side_top: DockSlot[] = []): DockDeclaration {
  const foot = slots.filter((slot) => !side_top.includes(slot))

  return { back_key: true, bottom_dock: slots, side_dock: { top: side_top, foot } }
}

export function selectMode(selection: CardSelection, actions: CardActions): DockMode {
  const { t } = useI18n()

  const has_selection = computed(
    () => selection.select_all_mode.value || selection.selected_count.value > 0
  )

  const cancel_label = t('deck-view.dock.cancel-label')
  const deselect_all_label = t('deck-view.dock.deselect-all-label')
  const select_all_label = t('deck-view.dock.select-all-label')
  const move_to_label = t('deck-view.dock.move-to-label')
  const export_selected_label = t('deck-view.dock.export-selected-label')
  const delete_label = t('deck-view.dock.delete-label')

  return {
    sfx: 'ui.select',
    esc_leaves: true,
    on_enter: () => selection.enterSelection(),
    on_leave: () => selection.exitSelection(),
    keys: ({ leave }) => {
      const cancel: DockSlot = {
        kind: 'key',
        key: { icon: 'close', label: cancel_label, onPress: leave }
      }

      return declare(
        [
          cancel,
          {
            kind: 'key',
            key: {
              icon: selection.all_cards_selected.value ? 'close-window-remove' : 'data-check',
              label: selection.all_cards_selected.value ? deselect_all_label : select_all_label,
              onPress: () => selection.toggleSelectAll()
            }
          },
          {
            kind: 'key',
            key: {
              icon: 'move-item',
              label: move_to_label,
              disabled: !has_selection.value,
              onPress: () => actions.onMoveCards()
            }
          },
          {
            kind: 'key',
            key: {
              icon: 'card-lift',
              label: export_selected_label,
              disabled: !has_selection.value,
              onPress: () => actions.onExportSelection(null)
            }
          },
          {
            kind: 'key',
            main: true,
            key: {
              icon: 'delete',
              label: delete_label,
              badge: selection.selected_count.value,
              palette: 'danger',
              disabled: !has_selection.value,
              onPress: () => actions.onDeleteCards()
            }
          }
        ],
        [cancel]
      )
    }
  }
}

export function importMode(card_import: CardImport, openSources: () => void): DockMode {
  const { t } = useI18n()

  const cancel_label = t('deck-view.dock.cancel-label')
  const import_label = t('deck-view.dock.import-label')
  const import_options_label = t('deck-view.dock.import-options-label')

  return {
    sfx: 'ui.select',
    esc_leaves: false,
    on_enter: openSources,
    on_leave: () => card_import.discardDraft(),
    keys: ({ leave }) => {
      const cancel: DockSlot = {
        kind: 'key',
        key: { icon: 'close', label: cancel_label, onPress: leave }
      }

      return declare(
        [
          cancel,
          {
            kind: 'key',
            main: true,
            key: {
              icon: 'card-place',
              label: import_label,
              badge: card_import.cards.value.length,
              palette: 'brand',
              loading: card_import.importing.value,
              disabled: !card_import.has_cards.value || card_import.importing.value,
              onPress: () => card_import.commit()
            }
          },
          {
            kind: 'key',
            key: {
              icon: 'carat-down',
              label: import_options_label,
              onPress: openSources
            }
          }
        ],
        [cancel]
      )
    }
  }
}

function doneMode(sfx: SfxRole): DockMode {
  const { t } = useI18n()

  const done_label = t('deck-view.dock.done-label')

  return {
    sfx,
    esc_leaves: true,
    keys: ({ leave }) => {
      const phone: DockSlot = { kind: 'taro-phone' }
      const done: DockSlot = {
        kind: 'key',
        main: true,
        key: {
          icon: 'stop',
          label: done_label,
          palette: 'yellow',
          icon_only: true,
          onPress: leave
        }
      }

      return declare([phone, done], [phone])
    }
  }
}

export function editMode(): DockMode {
  return doneMode('ui.select')
}

export function reorderMode(): DockMode {
  return doneMode('dialog.open')
}
