import { defineStore } from 'pinia'
import { computed, shallowRef, toValue, type MaybeRefOrGetter } from 'vue'
import { usePaperclipBalanceQuery } from '@/api/rewards'
import { useSessionStore } from '@/stores/session'

export type PaperclipSource = {
  pending: MaybeRefOrGetter<number>
  in_flight: MaybeRefOrGetter<boolean>
}

export const usePaperclipStore = defineStore('paperclips', () => {
  const session = useSessionStore()
  const sources = shallowRef<readonly PaperclipSource[]>([])
  const confirmed = usePaperclipBalanceQuery(() => session.user?.id, paused)

  const balance = computed(() => {
    const settled = confirmed.data.value

    if (settled === undefined) return undefined

    return sources.value.reduce((sum, source) => sum + toValue(source.pending), settled)
  })

  function paused(): boolean {
    return sources.value.some((source) => toValue(source.in_flight))
  }

  function contribute(source: PaperclipSource): () => void {
    sources.value = [...sources.value, source]

    return () => {
      sources.value = sources.value.filter((entry) => entry !== source)
    }
  }

  return { balance, contribute }
})
