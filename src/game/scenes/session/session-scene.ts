import { computed } from 'vue'
import type { Scene } from '@/game/use-game'
import { useDealScene, type DealScene } from './deal-scene'
import { useStudyScene, type StudyScene } from './study-scene'

export function useSessionScene(table: DealScene & StudyScene): Scene {
  const studied = useStudyScene(table)
  const dealt = useDealScene(table)

  const arrangement = computed(() => [...studied.value, ...dealt.arrangement.value])

  return { ...dealt, arrangement }
}
