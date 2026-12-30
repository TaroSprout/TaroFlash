import { effectScope, h } from 'vue'
import { vi } from 'vite-plus/test'
import { useSessionScene } from '@/game/scenes/session/session-scene'
import { openRun } from '@/game/session/run'
import { useRun } from '@/game/session/use-run'
import { GameStage } from '@tests/support/game/stage/stage'

export function laySessionTable(started, { cards, space }) {
  const run = { ...openRun(), ...started }
  const opened = useRun(run, { cards, now: new Date(2026, 0, 10) }, vi.fn())
  const scene = effectScope().run(() => useSessionScene({ ...opened, cards, space }))
  const Table = () => h(GameStage.component, { arrangement: scene.arrangement.value })
  const stage = GameStage.mount_within(Table, { attachTo: document.body })

  return { ...opened, scene, stage }
}
