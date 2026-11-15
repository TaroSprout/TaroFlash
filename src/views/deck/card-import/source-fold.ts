export type SourceFoldInput = {
  ok: boolean
  card_count: number
}

export type SourceFold = 'close' | 'stay'

export function foldSources({ ok, card_count }: SourceFoldInput): SourceFold {
  if (!ok) return 'stay'
  if (card_count < 1) return 'stay'

  return 'close'
}
