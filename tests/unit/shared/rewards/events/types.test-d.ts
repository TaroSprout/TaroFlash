import { expectTypeOf } from 'vite-plus/test'
import type { RewardEvent } from '@shared/rewards'
import type { PayloadFields } from '@shared/rewards/events/payload.ts'
import type { Id } from '@shared/rewards/keys/index.ts'
import { isEvent } from '@shared/rewards/events/registry.ts'

expectTypeOf<RewardEvent['type']>().toEqualTypeOf<'card.rated' | 'session.finished'>()
expectTypeOf<'card.unknown'>().not.toExtend<Parameters<typeof isEvent>[0]>()
expectTypeOf(isEvent('card.rated')).parameter(0).toEqualTypeOf<RewardEvent>()

expectTypeOf<PayloadFields<{ card: Id<'card'>; n: number; s: string }>>().toEqualTypeOf<{
  readonly card: 'id'
  readonly n: 'number'
  readonly s: 'string'
}>()
