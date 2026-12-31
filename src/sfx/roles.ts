import type { Bus, SoundKey } from './config'

// The only place an audio filename appears. Everything else in the app names a
// role, so changing which file a cue uses is an edit here and nowhere else.

type RoleDef = {
  sound: SoundKey | SoundKey[]
  // Overrides the file's own bus, which otherwise falls back to 'interface'.
  bus?: Bus
  debounce?: number
  volume?: number
}

// Suppresses the repeat when someone leans on a control that won't move.
const REJECTED_DEBOUNCE_MS = 40

const PURCHASE_JINGLES: SoundKey[] = [
  'jingle_stick_2',
  'jingle_stick_3',
  'jingle_stick_4',
  'jingle_stick_5'
]

const TYPING_CHATTER: SoundKey[] = ['type_01', 'type_02', 'type_03', 'type_04', 'type_05', 'tap_05']

const PIECE_MOVES: SoundKey[] = [
  'piece_move_1',
  'piece_move_2',
  'piece_move_3',
  'piece_move_4',
  'piece_move_5'
]

export const ROLES = {
  'ui.press': { sound: 'snappy_button_5' },
  'ui.hover': { sound: TYPING_CHATTER, bus: 'hover' },
  'ui.focus': { sound: 'type_05' },
  'ui.select': { sound: 'select' },
  'ui.deselect': { sound: 'digi_powerdown' },
  'ui.rejected': { sound: 'digi_powerdown', debounce: REJECTED_DEBOUNCE_MS },
  'ui.toggle-on': { sound: 'toggle_on' },
  'ui.toggle-off': { sound: 'toggle_off' },

  'dialog.open': { sound: 'snappy_button_3' },
  // The softer of the two opening cues; both close on 'dialog.close'.
  'dialog.open-chime': { sound: 'wooden_chime_ring' },
  'dialog.close': { sound: 'pop_up_close' },
  'dialog.dismiss': { sound: 'digi_powerdown' },

  'phone.open': { sound: 'pop_window' },
  'phone.close': { sound: 'pop_window' },
  'phone.app-focus': { sound: 'pop_drip_mid', bus: 'hover' },

  'notice.success': { sound: 'success_1' },
  'notice.error': { sound: 'etc_woodblock_stuck' },
  'notice.info': { sound: 'generic_notification_9' },

  'card.flip-away': { sound: 'transition_up' },
  'card.flip-back': { sound: 'transition_down' },
  'card.grade-good': { sound: 'music_plink_ok' },
  'card.grade-again': { sound: 'music_plink_locancel' },
  'card.delete': { sound: 'trash_crumple_short' },
  'card.image-captured': { sound: 'etc_camera_shutter' },
  'card.saved': { sound: 'success_3' },
  'card.shuffle': { sound: 'card_drop' },

  'shop.purchase': { sound: PURCHASE_JINGLES },

  'file.accepted': { sound: 'music_plink_ok' },

  'gesture.tick': { sound: 'tap_05' },
  'gesture.zone-cross': { sound: 'music_plink_mid' },

  'nav.page-forward': { sound: 'slide_up' },
  'nav.page-back': { sound: 'slide_left' },

  'box.pass': { sound: PIECE_MOVES, debounce: 0 },
  'box.open': { sound: 'swipe_1_rattle' },
  'box.close': { sound: 'swipe_2', volume: 0.35 },

  'hand.deal': { sound: 'slide_up' },
  'hand.tile': { sound: TYPING_CHATTER, bus: 'interface', debounce: 0, volume: 0.3 },

  'round.stamp': { sound: 'deal_woody_1' },
  'round.reveal': { sound: 'slide_up' },
  'round.miss': { sound: 'short_thin_clicky' },

  'offer.stow-flip': { sound: 'slide_up' },
  'offer.stow': { sound: 'transition_down' },
  'offer.return': { sound: 'transition_up' },
  'offer.return-flip': { sound: 'slide_up' },

  'session.intro': { sound: 'music_plink_chordyes' },
  'session.complete': { sound: 'music_pizz_duo_hi' },
  'session.target-reached': { sound: 'success_3' },

  'payout.deal-1': { sound: 'deal_woody_1', debounce: 0 },
  'payout.deal-2': { sound: 'deal_woody_2', debounce: 0 },
  'payout.deal-3': { sound: 'deal_woody_3', debounce: 0 },
  'payout.deal-4': { sound: 'deal_woody_4', debounce: 0 },
  'payout.deal-5': { sound: 'deal_woody_5', debounce: 0 },
  'payout.switch': { sound: 'slide_up', debounce: 0 }
} satisfies Record<string, RoleDef>

export type SfxRole = keyof typeof ROLES

/**
 * What a component asks for when it wants a channel to make a noise.
 *
 * One shape across ui-kit and layout-kit. `false` silences that channel; a
 * channel left out falls back to whatever the primitive plays by default.
 */
export type SfxOptions = {
  // Routed through staged-tap — the directive never sees these.
  press?: SfxRole | false
  tap_pre?: SfxRole | false
  rejected?: SfxRole | false
  // Handled by the directive.
  hover?: SfxRole | false
  focus?: SfxRole | false
  // Shells: a dialog's own lifecycle, and a paged-window's page changes.
  open?: SfxRole | false
  close?: SfxRole | false
  confirm?: SfxRole | false
  cancel?: SfxRole | false
  select?: SfxRole | false
  reselect?: SfxRole | false
}

export function roleDef(role: SfxRole): RoleDef {
  return ROLES[role]
}
