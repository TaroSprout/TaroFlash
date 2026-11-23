import { useI18n } from 'vue-i18n'
import { useDockDeclaration, type DockDeclaration, type DockSlot } from '@/composables/dock'
import { playbackActions } from './playback-actions'
import type { AudioPlayer } from './audio-player'

export const READER_SETTINGS_POPOVER = 'reader-settings'

export function useReaderDock(player: AudioPlayer): void {
  const { t } = useI18n()
  const { toggle, skipForward, skipBack } = playbackActions(player)

  useDockDeclaration(declaration)

  function playKey(): DockSlot {
    const playing = player.is_playing.value

    return {
      kind: 'key',
      main: true,
      key: {
        id: 'reader-play',
        icon: playing ? 'pause' : 'play',
        label: playing ? t('audio-reader.dock.pause-label') : t('audio-reader.dock.play-label'),
        palette: 'brand',
        onPress: toggle
      }
    }
  }

  function declaration(): DockDeclaration {
    const phone: DockSlot = { kind: 'taro-phone' }
    const skip_back: DockSlot = {
      kind: 'key',
      key: {
        id: 'reader-skip-back',
        icon: 'skip-backward-10',
        label: t('audio-reader.dock.skip-back-label'),
        onPress: skipBack
      }
    }
    const skip_forward: DockSlot = {
      kind: 'key',
      key: {
        id: 'reader-skip-forward',
        icon: 'skip-forward-10',
        label: t('audio-reader.dock.skip-forward-label'),
        onPress: skipForward
      }
    }
    const settings: DockSlot = {
      kind: 'key',
      key: {
        icon: 'page-setting',
        label: t('audio-reader.dock.reader-settings-label'),
        popover: READER_SETTINGS_POPOVER
      }
    }

    return {
      back_key: true,
      bottom_dock: null,
      side_dock: { top: [phone], foot: [skip_back, skip_forward, settings, playKey()] }
    }
  }
}
