import { expectTypeOf } from 'vite-plus/test'
import { key, type RewardEvent, type RewardKey, type RuleKey } from '@shared/rewards'
import { isEvent } from '@shared/rewards/internal/registry/events.ts'
import { id, type Id } from '@shared/rewards/internal/registry/ids.ts'
import type { KeyParts } from '@shared/rewards/internal/registry/keys.ts'
import type { RewardRule } from '@shared/rewards/types.ts'

type FinishedRule = RewardRule<'session.finished'>
type BothRule = RewardRule<'card.rated' | 'session.finished'>

expectTypeOf<'study.card_passed'>().toExtend<RuleKey>()
expectTypeOf<'study.card_pased'>().not.toExtend<RuleKey>()
expectTypeOf<string>().not.toExtend<RuleKey>()
expectTypeOf<RewardRule['key']>().toEqualTypeOf<RuleKey>()

expectTypeOf(id).parameter(0).toEqualTypeOf<'session' | 'card'>()
expectTypeOf<'user'>().not.toExtend<Parameters<typeof id>[0]>()
expectTypeOf(id('card', 'x')).toEqualTypeOf<Id<'card'>>()
expectTypeOf<string>().not.toExtend<Id<'card'>>()
expectTypeOf<Id<'card'>>().not.toExtend<Id<'session'>>()
expectTypeOf<Id<'session'>>().toExtend<string>()

expectTypeOf(key).parameter(0).toEqualTypeOf<'session' | 'cardPass'>()
expectTypeOf<'sesion'>().not.toExtend<Parameters<typeof key>[0]>()
expectTypeOf<{ session: Id<'session'> }>().toEqualTypeOf<KeyParts<'session'>>()
expectTypeOf<{ session: Id<'card'> }>().not.toExtend<KeyParts<'session'>>()
expectTypeOf<{ session: string }>().not.toExtend<KeyParts<'session'>>()
expectTypeOf<{ session: Id<'session'>; card: Id<'card'> }>().toEqualTypeOf<KeyParts<'cardPass'>>()
expectTypeOf<{ session: Id<'session'> }>().not.toExtend<KeyParts<'cardPass'>>()
expectTypeOf<{ session: Id<'card'>; card: Id<'session'> }>().not.toExtend<KeyParts<'cardPass'>>()

expectTypeOf(key('session', { session: id('session', 's') })).toExtend<RewardKey>()
expectTypeOf<string>().not.toExtend<RewardKey>()
expectTypeOf<'session:s'>().not.toExtend<RewardKey>()
expectTypeOf<ReturnType<typeof key<'session'>>>().not.toEqualTypeOf<
  ReturnType<typeof key<'cardPass'>>
>()

expectTypeOf<RewardEvent['type']>().toEqualTypeOf<'card.rated' | 'session.finished'>()
expectTypeOf<'card.unknown'>().not.toExtend<Parameters<typeof isEvent>[0]>()
expectTypeOf(isEvent('card.rated')).parameter(0).toEqualTypeOf<RewardEvent>()

expectTypeOf<(payload: { session_id: Id<'session'> }) => RewardKey>().toExtend<
  FinishedRule['bucket']
>()
expectTypeOf<(payload: { card_id: Id<'card'> }) => RewardKey>().not.toExtend<
  FinishedRule['bucket']
>()
expectTypeOf<(payload: { card_id: Id<'card'> }) => RewardKey>().not.toExtend<BothRule['bucket']>()
expectTypeOf<(payload: { session_id: Id<'session'> }) => RewardKey>().toExtend<BothRule['bucket']>()

expectTypeOf<readonly ['session.finished']>().toExtend<FinishedRule['triggers']>()
expectTypeOf<readonly ['card.rated']>().not.toExtend<FinishedRule['triggers']>()
expectTypeOf<readonly ['card.rated']>().toExtend<BothRule['triggers']>()
