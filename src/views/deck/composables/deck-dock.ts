import type { Ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useDockDeclaration } from '@/components/dock/declarations'
import type { DockDeclaration, DockMenuItem, DockSlot } from '@/components/dock/resolve'
import type { DropdownOption } from '@/components/ui-kit/dropdown-button/index.vue'
import type { CardEditMenu } from './edit-menu'
import type { EditorSurface } from './editor-surface'
import type { DeckMode, DeckModes } from './deck-mode'

export type DeckDockState = {
  loading: Readonly<Ref<boolean>>
  has_cards: Readonly<Ref<boolean>>
  modes: DeckModes
  surface: EditorSurface
  menu: CardEditMenu
}

const MODE_OF_OPTION: Record<string, DeckMode> = {
  select: 'select',
  rearrange: 'reorder',
  import: 'import'
}

const EMPTY_DECK_DISABLED = new Set(['select', 'rearrange', 'export'])

const LOADING_DECLARATION: DockDeclaration = {
  back_key: true,
  bottom_dock: [],
  side_dock: { top: [], foot: [] }
}

export function useDeckDock(state: DeckDockState): void {
  const { t } = useI18n()

  function pick(option: DropdownOption, anchor: HTMLElement | null) {
    const option_key = String(option.value)
    const mode = MODE_OF_OPTION[option_key]

    if (mode) return state.modes.enter(mode)

    state.menu.onSelect(option, anchor)
  }

  function menuItem(option: DropdownOption): DockMenuItem {
    const option_key = String(option.value)
    const empty_disabled = !state.has_cards.value && EMPTY_DECK_DISABLED.has(option_key)

    return {
      icon: option.icon ?? '',
      label: option.label,
      disabled: option.disabled || empty_disabled,
      onPick: (anchor) => pick(option, anchor)
    }
  }

  function declaration(): DockDeclaration {
    const phone: DockSlot = { kind: 'taro-phone' }
    const more: DockSlot = { kind: 'more', items: state.menu.options.value.map(menuItem) }
    const page_settings: DockSlot = {
      kind: 'key',
      key: {
        icon: 'page-setting',
        label: t('deck-view.dock.page-settings-label'),
        popover: 'page-settings'
      }
    }
    const new_card: DockSlot = {
      kind: 'key',
      main: true,
      key: {
        icon: 'card-add',
        label: t('deck-view.dock.new-card-label'),
        onPress: state.surface.openNewCard
      }
    }
    const edit_cards: DockSlot = {
      kind: 'key',
      key: {
        icon: 'edit',
        label: t('deck-view.dock.edit-cards-label'),
        onPress: state.surface.startEditing
      }
    }

    return {
      back_key: true,
      bottom_dock: [phone, page_settings, new_card, more],
      side_dock: { top: [phone], foot: [new_card, edit_cards, page_settings, more] }
    }
  }

  useDockDeclaration(() => (state.loading.value ? LOADING_DECLARATION : declaration()))
}
