export type HandTile = {
  card_id: number
  cover?: DeckCover
}

type TileCard = Pick<Card, 'id' | 'deck_id'>

type TileDeck = Pick<SessionDeck, 'id' | 'cover_config'>

export function handTilesOf(cards: readonly TileCard[], decks: readonly TileDeck[]): HandTile[] {
  const entries = decks.map((deck) => [deck.id, deck.cover_config] as const)
  const covers = new Map(entries)

  return cards.map((card) => ({
    card_id: card.id,
    cover: card.deck_id === undefined ? undefined : covers.get(card.deck_id)
  }))
}

export function handCoverImagesOf(tiles: readonly HandTile[]): string[] {
  const paths = tiles.map((tile) => tile.cover?.image_path).filter((path): path is string => !!path)

  return [...new Set(paths)]
}
