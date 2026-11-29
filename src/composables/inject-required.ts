import { inject, type InjectionKey } from 'vue'

export function injectRequired<T>(key: InjectionKey<T>, missing_message: string): T {
  const value = inject(key)

  if (!value) throw new Error(missing_message)

  return value
}
