BEGIN;

SELECT plan(26);

UPDATE public.capabilities SET state = 'on' WHERE key = 'session_rewards';

SELECT tests.create_user('58585858-5858-5858-5858-585858585801'::uuid, 'award_member_alice');
SELECT tests.create_user('58585858-5858-5858-5858-585858585802'::uuid, 'award_member_bob');

SELECT tests.set_claims('58585858-5858-5858-5858-585858585801'::uuid);
SET LOCAL role = 'authenticated';

SELECT is(
  public.get_paperclip_balance(),
  0::bigint,
  'get_paperclip_balance is 0 for a member with no ledger rows'
);

SELECT is(
  public.award_paperclips('[{"key":"study.card_passed","occasion":"session:s1:passes:5","amount":1}]'::jsonb),
  1::bigint,
  'a valid award returns the new whole-clip balance'
);

SELECT is(
  public.get_paperclip_balance(),
  1::bigint,
  'get_paperclip_balance reads the awarded clip'
);

SELECT results_eq(
  $$ SELECT rule_key, occasion, amount FROM public.paperclip_ledger
      WHERE member_id = '58585858-5858-5858-5858-585858585801'::uuid $$,
  $$ VALUES ('study.card_passed'::text, 'session:s1:passes:5'::text, 1::bigint) $$,
  'the award lands as one ledger row with its key, occasion and amount'
);

SELECT is(
  public.award_paperclips('[{"key":"study.unknown","occasion":"session:s1:x","amount":1}]'::jsonb),
  1::bigint,
  'an unknown rule key is skipped and the balance is unchanged'
);

SELECT is(
  public.award_paperclips('[{"key":"study.card_passed","occasion":"","amount":1}]'::jsonb),
  1::bigint,
  'an empty occasion is skipped'
);

SELECT is(
  public.award_paperclips('[{"key":"study.card_passed","amount":1}]'::jsonb),
  1::bigint,
  'a missing occasion is skipped'
);

SELECT is(
  public.award_paperclips('[{"key":"study.card_passed","occasion":"session:s1:zero","amount":0},{"key":"study.card_passed","occasion":"session:s1:negative","amount":-2},{"key":"study.card_passed","occasion":"session:s1:tiny","amount":0.5}]'::jsonb),
  1::bigint,
  'a zero, negative or sub-clip amount is skipped'
);

SELECT is(
  (SELECT count(*)::int FROM public.paperclip_ledger WHERE member_id = '58585858-5858-5858-5858-585858585801'::uuid),
  1,
  'skipped awards write no ledger rows'
);

SELECT is(
  public.award_paperclips('[{"key":"study.card_passed","occasion":"session:s1:passes:10","amount":50}]'::jsonb),
  2::bigint,
  'an amount above the card_passed cap of 1 is clamped to 1'
);

SELECT is(
  public.award_paperclips('[{"key":"study.session_completion_bonus","occasion":"session:s1","amount":250}]'::jsonb),
  102::bigint,
  'an amount above the session bonus cap of 100 is clamped to 100'
);

SELECT is(
  public.award_paperclips('[{"key":"study.session_completion_bonus","occasion":"session:s2","amount":2.9}]'::jsonb),
  104::bigint,
  'a fractional amount is floored to whole clips'
);

SELECT is(
  public.award_paperclips('[{"key":"study.card_passed","occasion":"session:s1:passes:5","amount":1}]'::jsonb),
  104::bigint,
  'repeating an award in a later call adds nothing'
);

SELECT is(
  public.award_paperclips('[{"key":"study.card_passed","occasion":"session:s3:passes:5","amount":1},{"key":"study.card_passed","occasion":"session:s3:passes:5","amount":1}]'::jsonb),
  105::bigint,
  'repeating an award inside one call adds it once'
);

SELECT is(
  public.award_paperclips('[{"key":"study.card_passed","occasion":"session:s3:passes:10","amount":1}]'::jsonb),
  106::bigint,
  'the same rule on a new occasion is awarded'
);

SELECT is(
  public.award_paperclips('[]'::jsonb),
  106::bigint,
  'an empty batch returns the current balance'
);

SELECT lives_ok(
  $$ SELECT public.award_paperclips(
       (SELECT jsonb_agg(jsonb_build_object('key', 'study.card_passed', 'occasion', 'session:big:passes:' || n, 'amount', 1))
          FROM generate_series(1, 100) AS n)
     ) $$,
  'exactly 100 awards in one call are accepted'
);

SELECT is(
  public.get_paperclip_balance(),
  206::bigint,
  'all 100 awards of the full batch were credited'
);

SELECT throws_ok(
  $$ SELECT public.award_paperclips(
       (SELECT jsonb_agg(jsonb_build_object('key', 'study.card_passed', 'occasion', 'session:over:passes:' || n, 'amount', 1))
          FROM generate_series(1, 101) AS n)
     ) $$,
  '54000',
  NULL,
  'more than 100 awards in one call is refused'
);

SELECT throws_ok(
  $$ SELECT public.award_paperclips('{"key":"study.card_passed"}'::jsonb) $$,
  '22023',
  'Awards must be a JSON array',
  'a payload that is not an array is refused'
);

SELECT tests.set_claims('58585858-5858-5858-5858-585858585802'::uuid);
SET LOCAL role = 'authenticated';

SELECT is(
  public.get_paperclip_balance(),
  0::bigint,
  'another member does not see the first member''s balance'
);

SELECT is(
  public.award_paperclips('[{"key":"study.card_passed","occasion":"session:s1:passes:5","amount":1}]'::jsonb),
  1::bigint,
  'another member can earn the same rule and occasion, and sees only their own balance'
);

SET LOCAL role = 'postgres';
UPDATE public.capabilities SET state = 'off' WHERE key = 'session_rewards';

SELECT tests.set_claims('58585858-5858-5858-5858-585858585802'::uuid);
SET LOCAL role = 'authenticated';

SELECT is(
  public.award_paperclips('[{"key":"study.card_passed","occasion":"session:off:passes:5","amount":1},{"key":"study.session_completion_bonus","occasion":"session:off","amount":3}]'::jsonb),
  1::bigint,
  'study awards are skipped while session_rewards is not live for the member'
);

SELECT is(
  (SELECT count(*)::int FROM public.paperclip_ledger WHERE member_id = '58585858-5858-5858-5858-585858585802'::uuid),
  1,
  'skipped study awards write no ledger rows'
);

SET LOCAL role = 'anon';

SELECT throws_ok(
  $$ SELECT public.award_paperclips('[]'::jsonb) $$,
  '42501',
  NULL,
  'anon cannot call award_paperclips'
);

SET LOCAL role = 'postgres';

SELECT is(
  (has_function_privilege('authenticated', 'public.award_paperclips(jsonb)', 'EXECUTE'),
   has_function_privilege('anon', 'public.award_paperclips(jsonb)', 'EXECUTE'),
   has_function_privilege('authenticated', 'public.get_paperclip_balance()', 'EXECUTE'),
   has_function_privilege('anon', 'public.get_paperclip_balance()', 'EXECUTE'))::text,
  '(t,f,t,f)',
  'authenticated can execute both functions and anon neither'
);

SELECT * FROM finish();
ROLLBACK;
