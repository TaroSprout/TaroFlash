export type Reward<Key extends string = string> = {
  key: Key
  amount: number
  cap?: number
}

export function defineReward<const Key extends string>(reward: Reward<Key>): Reward<Key> {
  return reward
}

export function occasion(...parts: readonly (string | number)[]): string {
  return parts.join(':')
}
