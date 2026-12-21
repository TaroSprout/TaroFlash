type SessionDeck = {
  id: number
  title?: string
  starting_side: CardStartingSide
  shuffle: boolean
  cover_config?: DeckCover
  card_attributes?: DeckCardAttributes
}

type SessionBootstrap = {
  decks: SessionDeck[]
  cards: Card[]
  top_up: Card[]
}
