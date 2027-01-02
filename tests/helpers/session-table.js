import { h } from 'vue'
import { vi } from 'vite-plus/test'
import { useSessionScene } from '@/game/scenes/session/session-scene'
import { openRun } from '@/game/session/run'
import { useRun } from '@/game/session/use-run'
import { GameStage } from '@tests/support/game/stage/stage'

export function laySessionTable(started, { cards, space, onFinish = vi.fn() }) {
  const run = { ...openRun(), ...started }
  const opened = useRun(run, { cards, now: new Date(2026, 0, 10) }, vi.fn())
  let scene

  const Table = {
    setup() {
      scene = useSessionScene({ ...opened, cards, space, onFinish })

      const { arrangement, row } = scene

      return () => h(GameStage.component, { arrangement: arrangement.value, row: row.value })
    }
  }

  const stage = GameStage.mount_within(Table, { attachTo: document.body })

  return { ...opened, scene, stage }
}
