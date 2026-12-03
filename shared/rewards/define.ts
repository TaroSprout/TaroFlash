export type Reward<Key extends string = string> = {
  key: Key
}

export function defineReward<const R extends Reward>(reward: R): R {
  return reward
}

export function occasion(...parts: readonly (string | number)[]): string {
  return parts.join(':')
}
