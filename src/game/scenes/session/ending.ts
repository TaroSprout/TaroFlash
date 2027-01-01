import { computed, type Ref } from 'vue'
import type { LiveRun } from '@/game/session/run'
import { centreSpot, footSpot, type TableSpace } from '@/game/stage'
import type { SceneAction, SceneLine } from '@/game/use-game'
import { t } from '@/i18n'
import { missedThoughts } from './missed-line'
import { pileRight } from './pile'

export type Ending = {
  live: Readonly<Ref<LiveRun>>
  space: Readonly<Ref<TableSpace | null>>
  onFinish: () => void
}

export function useEnding({ live, space, onFinish }: Ending) {
  const result = computed(() => {
    const { session } = live.value

    return session.phase === 'ended' ? session.result : null
  })

  const action = computed<SceneAction | null>(() => {
    if (!space.value || !result.value) return null

    const collect = t('session-ending.collect-button')
    const leave = t('session-ending.leave-button')

    return {
      label: result.value.cleared ? collect : leave,
      spot: footSpot(space.value),
      onPress: () => onFinish()
    }
  })

  const line = computed<SceneLine | null>(() => {
    if (!space.value || !result.value || result.value.cleared) return null

    const [{ animal }] = live.value.run.dealt
    const { target, score } = result.value

    return {
      thoughts: missedThoughts({ animal, target, score }),
      over: centreSpot(space.value, { has_loadout: false }).x,
      cards_right: pileRight(space.value)
    }
  })

  return { action, line }
}
