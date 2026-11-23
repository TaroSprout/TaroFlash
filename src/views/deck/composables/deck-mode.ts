import { useI18n } from 'vue-i18n'
import { useDockMode, type DockMode } from '@/composables/dock-mode'
import type { CardSelection } from '@/composables/card'
import type { DockDeclaration, DockKey, DockSlot } from '@/composables/dock'
import type { SfxRole } from '@/sfx/roles'
import type { CardActions } from './actions'
import type { CardImport } from './card-import'

export type DeckMode = 'select' | 'import' | 'edit' | 'reorder'

export type DeckModes = ReturnType<typeof useDockMode<DeckMode>>

type DockLabels = ReturnType<typeof useDockLabels>

const BASE_SFX: Record<DeckMode, SfxRole> = {
  select: 'ui.deselect',
  import: 'ui.select',
  edit: 'ui.select',
  reorder: 'dialog.close'
}

export function deckBaseSfx(from: DeckMode): SfxRole {
  return BASE_SFX[from]
}

function useDockLabels() {
  const { t } = useI18n()

  return {
    cancel: t('deck-view.dock.cancel-label'),
    deselect_all: t('deck-view.dock.deselect-all-label'),
    select_all: t('deck-view.dock.select-all-label'),
    move_to: t('deck-view.dock.move-to-label'),
    export_selected: t('deck-view.dock.export-selected-label'),
    delete: t('deck-view.dock.delete-label'),
    import: t('deck-view.dock.import-label'),
    import_options: t('deck-view.dock.import-options-label'),
    done: t('deck-view.dock.done-label'),
    new_card: t('deck-view.dock.new-card-label')
  }
}

function declare(slots: DockSlot[], side_top: DockSlot[] = []): DockDeclaration {
  const foot = slots.filter((slot) => !side_top.includes(slot) && slot.kind !== 'taro-phone')

  return { back_key: true, bottom_dock: slots, side_dock: { top: side_top, foot } }
}

function keySlot(key: DockKey): DockSlot {
  return { kind: 'key', key }
}

function mainKeySlot(key: DockKey): DockSlot {
  return { kind: 'key', main: true, key }
}

function cancelKey(labels: DockLabels, leave: () => void): DockSlot {
  return keySlot({ icon: 'close', label: labels.cancel, onPress: leave })
}

function selectAllKey(selection: CardSelection, labels: DockLabels): DockSlot {
  const all_selected = selection.all_cards_selected.value

  return keySlot({
    id: 'select-all',
    icon: all_selected ? 'close-window-remove' : 'data-check',
    label: all_selected ? labels.deselect_all : labels.select_all,
    onPress: () => selection.toggleSelectAll()
  })
}

function selectionActionKeys(
  selection: CardSelection,
  actions: CardActions,
  labels: DockLabels
): DockSlot[] {
  const count = selection.selected_count.value
  const disabled = count === 0

  const move = keySlot({
    icon: 'move-item',
    label: labels.move_to,
    disabled,
    onPress: () => actions.onMoveCards()
  })
  const exported = keySlot({
    icon: 'card-lift',
    label: labels.export_selected,
    disabled,
    onPress: (anchor) => actions.onExportSelection(anchor)
  })
  const remove = mainKeySlot({
    icon: 'delete',
    label: labels.delete,
    badge: count,
    palette: 'danger',
    disabled,
    onPress: () => actions.onDeleteCards()
  })

  return [move, exported, remove]
}

function importKey(card_import: CardImport, labels: DockLabels): DockSlot {
  const importing = card_import.importing.value

  return mainKeySlot({
    icon: 'card-place',
    label: labels.import,
    badge: card_import.cards.value.length,
    palette: 'brand',
    loading: importing,
    disabled: !card_import.has_cards.value || importing,
    onPress: () => card_import.commit()
  })
}

function doneKey(labels: DockLabels, leave: () => void): DockSlot {
  return mainKeySlot({
    icon: 'stop',
    label: labels.done,
    palette: 'yellow',
    icon_only: true,
    onPress: leave
  })
}

export function selectMode(selection: CardSelection, actions: CardActions): DockMode {
  const labels = useDockLabels()

  return {
    sfx: 'ui.select',
    esc_leaves: true,
    on_enter: () => selection.enterSelection(),
    on_leave: () => selection.exitSelection(),
    keys: ({ leave }) => {
      const cancel = cancelKey(labels, leave)
      const select_all = selectAllKey(selection, labels)
      const action_keys = selectionActionKeys(selection, actions, labels)

      return declare([cancel, select_all, ...action_keys], [cancel])
    }
  }
}

export function importMode(card_import: CardImport, openSources: () => void): DockMode {
  const labels = useDockLabels()

  return {
    sfx: 'ui.select',
    esc_leaves: false,
    on_enter: openSources,
    on_leave: () => card_import.discardDraft(),
    keys: ({ leave }) => {
      const cancel = cancelKey(labels, leave)
      const commit = importKey(card_import, labels)
      const options = keySlot({
        icon: 'carat-down',
        label: labels.import_options,
        popover: 'import-sources'
      })

      return declare([cancel, commit, options], [cancel])
    }
  }
}

function doneMode(sfx: SfxRole, addCard?: () => void): DockMode {
  const labels = useDockLabels()

  return {
    sfx,
    esc_leaves: true,
    keys: ({ leave }) => {
      const phone: DockSlot = { kind: 'taro-phone' }
      const done = doneKey(labels, leave)
      const declaration = declare([phone, done])

      if (!addCard) return declaration

      const new_card = keySlot({ icon: 'card-add', label: labels.new_card, onPress: addCard })

      return { ...declaration, side_dock: { top: [], foot: [new_card, done] } }
    }
  }
}

export function editMode(addCard: () => void): DockMode {
  return doneMode('ui.select', addCard)
}

export function reorderMode(): DockMode {
  return doneMode('dialog.open')
}
