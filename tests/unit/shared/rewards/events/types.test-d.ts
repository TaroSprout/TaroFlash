import { expectTypeOf } from 'vite-plus/test'
import type { RewardEvent } from '@shared/rewards'
import { isEvent } from '@shared/rewards/events/registry.ts'

expectTypeOf<RewardEvent['type']>().toEqualTypeOf<'card.rated' | 'session.finished'>()
expectTypeOf<'card.unknown'>().not.toExtend<Parameters<typeof isEvent>[0]>()
expectTypeOf(isEvent('card.rated')).parameter(0).toEqualTypeOf<RewardEvent>()
