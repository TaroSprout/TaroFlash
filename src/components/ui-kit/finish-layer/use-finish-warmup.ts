import { onBeforeUnmount, onMounted } from 'vue'
import { useMotionStore } from '@/stores/motion'
import { configureFinishEngine, holdFinishEngine, type FinishName } from '@/utils/finish'
import { engineConfig } from './use-finish-surface'

export function useFinishWarmup(finishes: readonly FinishName[]) {
  const motion = useMotionStore()
  let release: (() => void) | null = null

  onMounted(() => {
    const config = engineConfig(motion)
    configureFinishEngine(config)
    release = holdFinishEngine(finishes)
  })

  onBeforeUnmount(() => release?.())
}
