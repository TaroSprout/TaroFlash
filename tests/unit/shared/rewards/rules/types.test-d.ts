import { expectTypeOf } from 'vite-plus/test'
import type { Id, RewardKey, RuleKey } from '@shared/rewards'
import type { RewardRule } from '@shared/rewards/rules/rule.ts'

type FinishedRule = RewardRule<'session.finished'>
type BothRule = RewardRule<'card.rated' | 'session.finished'>

expectTypeOf<RewardRule['key']>().toEqualTypeOf<RuleKey>()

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
