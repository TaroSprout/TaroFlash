import { readonly, ref } from 'vue'

const is_covered = ref(false)

export const chromeCoverMockModule = {
  useBottomChromeCover: () => ({ is_covered: readonly(is_covered) })
}
