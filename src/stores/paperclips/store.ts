import { defineStore } from 'pinia'
import { computed } from 'vue'
import { useLedgerStore } from '@/stores/ledger'

export const usePaperclipStore = defineStore('paperclips', () => {
  const ledger = useLedgerStore()

  const balance = computed(() => ledger.visible.balance)

  return { balance }
})
