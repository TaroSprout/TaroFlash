import { onBeforeUnmount, onMounted } from 'vue'
import type { FinishName } from '@/utils/finish'
import { useFinishEngine } from './engine-key'

export function useFinishWarmup(finishes: readonly FinishName[]) {
  const engine = useFinishEngine()
  let release: (() => void) | null = null

  onMounted(() => {
    release = engine?.hold(finishes) ?? null
  })

  onBeforeUnmount(() => release?.())
}
