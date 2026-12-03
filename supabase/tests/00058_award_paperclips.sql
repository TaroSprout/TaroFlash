BEGIN;

SELECT plan(22);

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
  public.award_paperclips('[{"key":"study.session_score","occasion":"session:58585858-0000-0000-0000-000000000001:score","amount":50}]'::jsonb),
  50::bigint,
  'a session score is banked as sent'
);

SELECT results_eq(
  $$ SELECT rule_key, occasion, amount FROM public.paperclip_ledger
      WHERE member_id = '58585858-5858-5858-5858-585858585801'::uuid $$,
  $$ VALUES ('study.session_score'::text, 'session:58585858-0000-0000-0000-000000000001:score'::text, 50::bigint) $$,
  'the award lands as one ledger row with its key, occasion and amount'
);

SELECT is(
  public.award_paperclips('[{"key":"study.session_score","occasion":"session:58585858-0000-0000-0000-000000000001:score","amount":1}]'::jsonb),
  50::bigint,
  'repeating a session score in a later call adds nothing'
);

SELECT is(
  public.award_paperclips('[{"key":"study.session_score","occasion":"session:58585858-0000-0000-0000-000000000002:score","amount":2}]'::jsonb),
  52::bigint,
  'a second session''s score is awarded in full'
);

SELECT is(
  public.award_paperclips('[{"key":"study.session_score","occasion":"session:58585858-0000-0000-0000-000000000004:score","amount":1},{"key":"study.session_score","occasion":"session:58585858-0000-0000-0000-000000000004:score","amount":1}]'::jsonb),
  53::bigint,
  'repeating a score inside one call adds it once'
);

SELECT is(
  public.award_paperclips('[{"key":"study.unknown","occasion":"session:58585858-0000-0000-0000-000000000002:score","amount":1}]'::jsonb),
  53::bigint,
  'an unknown rule key is skipped'
);

SELECT is(
  public.award_paperclips('[{"key":"study.pass_clip","occasion":"session:s9:passes:5","amount":1},{"key":"study.close_call","occasion":"session:s9:close-call:1","amount":1},{"key":"study.hot_streak","occasion":"session:s9:hot-streak","amount":1}]'::jsonb),
  53::bigint,
  'the retired pass_clip, close_call and hot_streak keys are dropped'
);

SELECT is(
  public.award_paperclips('[{"key":"study.session_completion_bonus","occasion":"session:s1","amount":100},{"key":"study.card_passed","occasion":"session:s1:passes:20","amount":1}]'::jsonb),
  53::bigint,
  'the retired session_completion_bonus and card_passed keys are dropped'
);

SELECT is(
  public.award_paperclips('[{"key":"study.session_score","occasion":"","amount":1},{"key":"study.session_score","amount":1}]'::jsonb),
  53::bigint,
  'an empty or missing occasion is skipped'
);

SELECT is(
  public.award_paperclips('[{"key":"study.session_score","occasion":"session:58585858-0000-0000-0000-000000000002:score","amount":0},{"key":"study.session_score","occasion":"session:58585858-0000-0000-0000-000000000002:score","amount":-2},{"key":"study.session_score","occasion":"session:58585858-0000-0000-0000-000000000002:score","amount":0.5}]'::jsonb),
  53::bigint,
  'a zero, negative or sub-clip amount is skipped'
);

SELECT is(
  (SELECT count(*)::int FROM public.paperclip_ledger WHERE member_id = '58585858-5858-5858-5858-585858585801'::uuid),
  3,
  'skipped awards write no ledger rows'
);

SELECT is(
  public.award_paperclips('[]'::jsonb),
  53::bigint,
  'an empty batch returns the current balance'
);

SELECT lives_ok(
  $$ SELECT public.award_paperclips(
       (SELECT jsonb_agg(jsonb_build_object('key', 'study.session_score', 'occasion', 'session:' || gen_random_uuid() || ':score', 'amount', 1))
          FROM generate_series(1, 100) AS n)
     ) $$,
  'exactly 100 awards in one call are accepted'
);

SELECT throws_ok(
  $$ SELECT public.award_paperclips(
       (SELECT jsonb_agg(jsonb_build_object('key', 'study.session_score', 'occasion', 'session:' || gen_random_uuid() || ':score', 'amount', 1))
          FROM generate_series(1, 101) AS n)
     ) $$,
  '54000',
  NULL,
  'more than 100 awards in one call is refused'
);

SELECT throws_ok(
  $$ SELECT public.award_paperclips('{"key":"study.session_score"}'::jsonb) $$,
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
  public.award_paperclips('[{"key":"study.session_score","occasion":"session:58585858-0000-0000-0000-000000000001:score","amount":50}]'::jsonb),
  50::bigint,
  'another member banks the same occasion separately and sees only their own balance'
);

SET LOCAL role = 'postgres';
UPDATE public.capabilities SET state = 'off' WHERE key = 'session_rewards';

SELECT tests.set_claims('58585858-5858-5858-5858-585858585802'::uuid);
SET LOCAL role = 'authenticated';

SELECT is(
  public.award_paperclips('[{"key":"study.session_score","occasion":"session:58585858-0000-0000-0000-000000000003:score","amount":1}]'::jsonb),
  50::bigint,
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
