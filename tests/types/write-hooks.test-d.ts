import { expectTypeOf } from 'vite-plus/test'
import type {
  useCardWrites,
  useDeckWrites,
  useReviewWrites,
  useStudySessionWrites
} from '@/composables/data'
import type { cards } from '@/data/cards'
import type { decks } from '@/data/decks'
import type { RateCardInput } from '@/data/reviews'
import type { RecordRoundInput } from '@/data/study-sessions'

type DeckEditable =
  | 'title'
  | 'description'
  | 'tags'
  | 'study_config'
  | 'cover_config'
  | 'card_attributes'

type CardEditable = 'front_text' | 'back_text' | 'note'

type DeckFields = Partial<Pick<typeof decks.$inferInsert, DeckEditable>>

type CardFields = Partial<Pick<typeof cards.$inferInsert, CardEditable>>

type Neighbours = { after: string | null; before: string | null }

type CardPlace = { deck_id: string; after: string | null; before: string | null }

type DeckCalls = ReturnType<typeof useDeckWrites>

type CardCalls = ReturnType<typeof useCardWrites>

type ReviewCalls = ReturnType<typeof useReviewWrites>

type SessionCalls = ReturnType<typeof useStudySessionWrites>

expectTypeOf<DeckCalls['createDeck']>().parameter(0).toEqualTypeOf<DeckFields & Neighbours>()
expectTypeOf<DeckCalls['editDeck']>()
  .parameter(0)
  .toEqualTypeOf<{ id: string; fields: DeckFields }>()
expectTypeOf<DeckCalls['deleteDeck']>().parameter(0).toEqualTypeOf<{ id: string }>()

expectTypeOf<DeckCalls['moveDeck']>().parameter(0).toEqualTypeOf<{ id: string } & Neighbours>()

expectTypeOf<CardCalls['createCard']>().parameter(0).toEqualTypeOf<CardFields & CardPlace>()
expectTypeOf<CardCalls['editCard']>()
  .parameter(0)
  .toEqualTypeOf<{ id: string; fields: CardFields }>()
expectTypeOf<CardCalls['deleteCard']>().parameter(0).toEqualTypeOf<{ id: string }>()
expectTypeOf<CardCalls['moveCard']>().parameter(0).toEqualTypeOf<{ id: string } & CardPlace>()

expectTypeOf<ReviewCalls['rateCard']>().parameter(0).toEqualTypeOf<RateCardInput>()
expectTypeOf<ReviewCalls['resetDeckReviews']>().parameter(0).toEqualTypeOf<{ deck_id: string }>()

expectTypeOf<SessionCalls['startSession']>().parameter(0).toEqualTypeOf<Record<string, never>>()
expectTypeOf<SessionCalls['closeSession']>().parameter(0).toEqualTypeOf<{ session_id: string }>()
expectTypeOf<SessionCalls['recordRound']>().parameter(0).toEqualTypeOf<RecordRoundInput>()

expectTypeOf<SessionCalls['startSession']>().returns.resolves.toEqualTypeOf<{
  session_id: string
}>()
expectTypeOf<SessionCalls['closeSession']>().returns.resolves.toEqualTypeOf<void>()
expectTypeOf<SessionCalls['recordRound']>().returns.resolves.toEqualTypeOf<void>()
expectTypeOf<DeckCalls['createDeck']>().returns.resolves.toEqualTypeOf<void>()
expectTypeOf<DeckCalls['editDeck']>().returns.resolves.toEqualTypeOf<void>()
expectTypeOf<DeckCalls['deleteDeck']>().returns.resolves.toEqualTypeOf<void>()
expectTypeOf<DeckCalls['moveDeck']>().returns.resolves.toEqualTypeOf<void>()
expectTypeOf<CardCalls['createCard']>().returns.resolves.toEqualTypeOf<void>()
expectTypeOf<CardCalls['editCard']>().returns.resolves.toEqualTypeOf<void>()
expectTypeOf<CardCalls['deleteCard']>().returns.resolves.toEqualTypeOf<void>()
expectTypeOf<CardCalls['moveCard']>().returns.resolves.toEqualTypeOf<void>()
expectTypeOf<ReviewCalls['rateCard']>().returns.resolves.toEqualTypeOf<void>()
expectTypeOf<ReviewCalls['resetDeckReviews']>().returns.resolves.toEqualTypeOf<void>()
