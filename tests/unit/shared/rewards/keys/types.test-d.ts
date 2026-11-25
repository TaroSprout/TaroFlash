import { expectTypeOf } from 'vite-plus/test'
import { id, key, type Id, type RewardKey, type RuleKey } from '@shared/rewards'
import type { KeyParts } from '@shared/rewards/keys/reward-keys.ts'

expectTypeOf<'study.card_passed'>().toExtend<RuleKey>()
expectTypeOf<'study.card_pased'>().not.toExtend<RuleKey>()
expectTypeOf<string>().not.toExtend<RuleKey>()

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
