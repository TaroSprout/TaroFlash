BEGIN;

SELECT plan(26);

UPDATE public.capabilities SET state = 'on' WHERE key = 'session_rewards';

SELECT tests.create_user('58585858-5858-5858-5858-585858585801'::uuid, 'award_member_alice');
SELECT tests.create_user('58585858-5858-5858-5858-585858585802'::uuid, 'award_member_bob');

SELECT tests.set_claims('58585858-5858-5858-5858-585858585801'::uuid);
INSERT INTO public.decks (id, title, is_public) VALUES (5801, 'Alice Award Deck', false);
INSERT INTO public.cards (id, deck_id, front_text, back_text, rank)
SELECT 58000 + n, 5801, 'Q' || n, 'A' || n, lpad(n::text, 4, '0')
  FROM generate_series(1, 20) AS n;

INSERT INTO public.study_sessions (id, member_id) VALUES
  ('58585858-0000-0000-0000-000000000001', '58585858-5858-5858-5858-585858585801'),
  ('58585858-0000-0000-0000-000000000002', '58585858-5858-5858-5858-585858585801'),
  ('58585858-0000-0000-0000-000000000004', '58585858-5858-5858-5858-585858585801'),
  ('58585858-0000-0000-0000-000000000005', '58585858-5858-5858-5858-585858585801'),
  ('58585858-0000-0000-0000-000000000006', '58585858-5858-5858-5858-585858585801');

INSERT INTO public.review_logs (card_id, member_id, rating, state, due, review, session_id)
SELECT 58000 + n, '58585858-5858-5858-5858-585858585801', 3, 2, now(), now() - n * interval '1 minute',
       '58585858-0000-0000-0000-000000000001'
  FROM generate_series(1, 9) AS n;

INSERT INTO public.review_logs (card_id, member_id, rating, state, due, review, session_id) VALUES
  (58001, '58585858-5858-5858-5858-585858585801', 4, 2, now(), now() - interval '1 hour', '58585858-0000-0000-0000-000000000001');

INSERT INTO public.review_logs (card_id, member_id, rating, state, due, review, session_id)
SELECT 58000 + n, '58585858-5858-5858-5858-585858585801', 3, 2, now(), now() - interval '1 day' - n * interval '1 minute',
       '58585858-0000-0000-0000-000000000002'
  FROM generate_series(1, 10) AS n;

INSERT INTO public.review_logs (card_id, member_id, rating, state, due, review, session_id)
SELECT 58000 + n, '58585858-5858-5858-5858-585858585801', 2, 2, now(), now() - interval '2 days' - n * interval '1 minute',
       '58585858-0000-0000-0000-000000000004'
  FROM generate_series(1, 5) AS n;

INSERT INTO public.review_logs (card_id, member_id, rating, state, due, review, session_id)
SELECT 58000 + n, '58585858-5858-5858-5858-585858585801', 3, 2, now(), now() - interval '3 days' - n * interval '1 minute',
       '58585858-0000-0000-0000-000000000005'
  FROM generate_series(1, 4) AS n;

INSERT INTO public.review_logs (card_id, member_id, rating, state, due, review, session_id)
SELECT 58000 + n, '58585858-5858-5858-5858-585858585801', 1, 3, now(), now() - interval '4 days' - n * interval '1 minute',
       '58585858-0000-0000-0000-000000000006'
  FROM generate_series(1, 5) AS n;

SELECT tests.set_claims('58585858-5858-5858-5858-585858585802'::uuid);
INSERT INTO public.decks (id, title, is_public) VALUES (5802, 'Bob Award Deck', false);
INSERT INTO public.cards (id, deck_id, front_text, back_text, rank)
SELECT 58100 + n, 5802, 'Q' || n, 'A' || n, lpad(n::text, 4, '0')
  FROM generate_series(1, 10) AS n;

INSERT INTO public.study_sessions (id, member_id) VALUES
  ('58585858-0000-0000-0000-000000000003', '58585858-5858-5858-5858-585858585802');

INSERT INTO public.review_logs (card_id, member_id, rating, state, due, review, session_id)
SELECT 58100 + n, '58585858-5858-5858-5858-585858585802', 3, 2, now(), now() - n * interval '1 minute',
       '58585858-0000-0000-0000-000000000003'
  FROM generate_series(1, 5) AS n;

INSERT INTO public.review_logs (card_id, member_id, rating, state, due, review, session_id)
SELECT 58100 + n, '58585858-5858-5858-5858-585858585802', 3, 2, now(), now() - interval '1 hour' - n * interval '1 minute',
       '58585858-0000-0000-0000-000000000001'
  FROM generate_series(6, 10) AS n;

SELECT tests.set_claims('58585858-5858-5858-5858-585858585801'::uuid);
SET LOCAL role = 'authenticated';

SELECT is(
  public.get_paperclip_balance(),
  0::bigint,
  'get_paperclip_balance is 0 for a member with no ledger rows'
);

SELECT is(
  public.award_paperclips('[{"key":"study.session_score","occasion":"session:58585858-0000-0000-0000-000000000001:score","amount":50}]'::jsonb),
  1::bigint,
  'a session score is bounded by a fifth of the member''s distinct passed cards in that session'
);

SELECT results_eq(
  $$ SELECT rule_key, occasion, amount FROM public.paperclip_ledger
      WHERE member_id = '58585858-5858-5858-5858-585858585801'::uuid $$,
  $$ VALUES ('study.session_score'::text, 'session:58585858-0000-0000-0000-000000000001:score'::text, 1::bigint) $$,
  'the award lands as one ledger row with its key, occasion and bounded amount'
);

SELECT is(
  public.award_paperclips('[{"key":"study.session_score","occasion":"session:58585858-0000-0000-0000-000000000001:score","amount":1}]'::jsonb),
  1::bigint,
  'repeating a session score in a later call adds nothing'
);

SELECT is(
  public.award_paperclips('[{"key":"study.session_score","occasion":"session:58585858-0000-0000-0000-000000000002:score","amount":2}]'::jsonb),
  3::bigint,
  'a score within the bound is awarded in full'
);

SELECT is(
  public.award_paperclips('[{"key":"study.session_score","occasion":"session:58585858-0000-0000-0000-000000000004:score","amount":1},{"key":"study.session_score","occasion":"session:58585858-0000-0000-0000-000000000004:score","amount":1}]'::jsonb),
  4::bigint,
  'repeating a score inside one call adds it once'
);

SELECT is(
  public.award_paperclips('[{"key":"study.session_score","occasion":"session:58585858-0000-0000-0000-000000000005:score","amount":1}]'::jsonb),
  4::bigint,
  'a session with too few passes banks nothing, and other sessions'' passes do not count'
);

SELECT is(
  public.award_paperclips('[{"key":"study.session_score","occasion":"session:58585858-0000-0000-0000-000000000006:score","amount":1}]'::jsonb),
  5::bigint,
  'a card that passed and was then failed in the session still counts toward the bound'
);

SELECT is(
  public.award_paperclips('[{"key":"study.session_score","occasion":"session:58585858-0000-0000-0000-000000000003:score","amount":1}]'::jsonb),
  5::bigint,
  'another member''s session reviews do not count'
);

SELECT is(
  public.award_paperclips('[{"key":"study.session_score","occasion":"session:not-a-uuid:score","amount":1},{"key":"study.session_score","occasion":"session:58585858-0000-0000-0000-000000000002","amount":1},{"key":"study.session_score","occasion":"session:58585858-0000-0000-0000-000000000002:passes:5","amount":1},{"key":"study.session_score","occasion":"deck:58585858-0000-0000-0000-000000000002:score","amount":1}]'::jsonb),
  5::bigint,
  'a malformed occasion is dropped'
);

SELECT is(
  public.award_paperclips('[{"key":"study.unknown","occasion":"session:58585858-0000-0000-0000-000000000002:score","amount":1}]'::jsonb),
  5::bigint,
  'an unknown rule key is skipped'
);

SELECT is(
  public.award_paperclips('[{"key":"study.pass_clip","occasion":"session:s9:passes:5","amount":1},{"key":"study.close_call","occasion":"session:s9:close-call:1","amount":1},{"key":"study.hot_streak","occasion":"session:s9:hot-streak","amount":1}]'::jsonb),
  5::bigint,
  'the retired pass_clip, close_call and hot_streak keys are dropped'
);

SELECT is(
  public.award_paperclips('[{"key":"study.session_completion_bonus","occasion":"session:s1","amount":100},{"key":"study.card_passed","occasion":"session:s1:passes:20","amount":1}]'::jsonb),
  5::bigint,
  'the retired session_completion_bonus and card_passed keys are dropped'
);

SELECT is(
  public.award_paperclips('[{"key":"study.session_score","occasion":"","amount":1},{"key":"study.session_score","amount":1}]'::jsonb),
  5::bigint,
  'an empty or missing occasion is skipped'
);

SELECT is(
  public.award_paperclips('[{"key":"study.session_score","occasion":"session:58585858-0000-0000-0000-000000000002:score","amount":0},{"key":"study.session_score","occasion":"session:58585858-0000-0000-0000-000000000002:score","amount":-2},{"key":"study.session_score","occasion":"session:58585858-0000-0000-0000-000000000002:score","amount":0.5}]'::jsonb),
  5::bigint,
  'a zero, negative or sub-clip amount is skipped'
);

SELECT is(
  (SELECT count(*)::int FROM public.paperclip_ledger WHERE member_id = '58585858-5858-5858-5858-585858585801'::uuid),
  4,
  'skipped awards write no ledger rows'
);

SELECT is(
  public.award_paperclips('[]'::jsonb),
  5::bigint,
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
  1::bigint,
  'another member earns the same occasion from their own reviews, and sees only their own balance'
);

SET LOCAL role = 'postgres';
UPDATE public.capabilities SET state = 'off' WHERE key = 'session_rewards';

SELECT tests.set_claims('58585858-5858-5858-5858-585858585802'::uuid);
SET LOCAL role = 'authenticated';

SELECT is(
  public.award_paperclips('[{"key":"study.session_score","occasion":"session:58585858-0000-0000-0000-000000000003:score","amount":1}]'::jsonb),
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
