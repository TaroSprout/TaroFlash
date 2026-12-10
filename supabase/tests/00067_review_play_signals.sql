BEGIN;

SELECT plan(9);

SELECT tests.create_user('67676767-6767-6767-6767-676767676767'::uuid, 'pia_play_signals');

SELECT tests.set_claims('67676767-6767-6767-6767-676767676767'::uuid);
SET LOCAL role = 'authenticated';

INSERT INTO public.decks (id, title, is_public) VALUES (670, 'Pia Deck', false);
INSERT INTO public.cards (id, deck_id, front_text, back_text, rank) VALUES
  (6700, 670, 'Q1', 'A1', 'a0'),
  (6701, 670, 'Q2', 'A2', 'b0'),
  (6702, 670, 'Q3', 'A3', 'c0');

CREATE FUNCTION pg_temp.save(p_card_id bigint, p_review timestamptz, p_session_id uuid, p_log jsonb)
RETURNS void LANGUAGE sql AS $$
  SELECT public.save_review(
    p_card_id := p_card_id,
    p_card := ROW(
      p_review + interval '1 day', 1.0, 5.0,
      0::smallint, 1::smallint, 1::smallint, 0::smallint,
      p_review, 1::smallint, 0::smallint
    )::public.review_card_state,
    p_log := jsonb_populate_record(
      NULL::public.review_log_entry,
      jsonb_build_object(
        'rating', 3, 'state', 1, 'due', p_review + interval '1 day',
        'stability', 1.0, 'difficulty', 5.0, 'scheduled_days', 1, 'review', p_review
      ) || p_log
    ),
    p_session_id := p_session_id
  )
$$;

SELECT lives_ok(
  $$ SELECT pg_temp.save(6700, '2026-01-01 10:00:00+00', 'eeeeeeee-0000-0000-0000-000000000001',
       '{"think_ms": 1200, "answer_ms": 800, "flip_backs": 2, "swipe_crossed_fail": true,
         "swipe_velocity": 1.5, "swipe_straightness": 0.75, "help_used": false}'::jsonb) $$,
  'a swiped answer saves with its play signals'
);

SELECT lives_ok(
  $$ SELECT pg_temp.save(6701, '2026-01-01 10:01:00+00', 'eeeeeeee-0000-0000-0000-000000000001',
       '{"think_ms": 3000, "answer_ms": null, "flip_backs": 0, "help_used": false}'::jsonb) $$,
  'an answer without a swipe saves'
);

SELECT lives_ok(
  $$ SELECT pg_temp.save(6702, '2026-01-01 10:02:00+00', 'eeeeeeee-0000-0000-0000-000000000001', '{}'::jsonb) $$,
  'an older client that sends no play signals still saves'
);

SET LOCAL role = 'postgres';

SELECT is(
  (SELECT row(think_ms, answer_ms, flip_backs, swipe_crossed_fail, swipe_velocity, swipe_straightness, help_used)::text
   FROM public.review_logs WHERE card_id = 6700),
  row(1200, 800, 2::smallint, true, 1.5::real, 0.75::real, false)::text,
  'the log stores every play signal'
);

SELECT is(
  (SELECT row(think_ms, answer_ms, flip_backs, swipe_crossed_fail, swipe_velocity, swipe_straightness, help_used)::text
   FROM public.review_logs WHERE card_id = 6701),
  row(3000, NULL::integer, 0::smallint, NULL::boolean, NULL::real, NULL::real, false)::text,
  'an answer without a swipe leaves the swipe signals null'
);

SELECT is(
  (SELECT row(think_ms, answer_ms, flip_backs, swipe_crossed_fail, swipe_velocity, swipe_straightness, help_used)::text
   FROM public.review_logs WHERE card_id = 6702),
  row(NULL::integer, NULL::integer, NULL::smallint, NULL::boolean, NULL::real, NULL::real, NULL::boolean)::text,
  'an older client save leaves every play signal null'
);

SELECT tests.set_claims('67676767-6767-6767-6767-676767676767'::uuid);
SET LOCAL role = 'authenticated';

SELECT lives_ok(
  $$ SELECT pg_temp.save(6700, '2026-01-01 10:05:00+00', 'eeeeeeee-0000-0000-0000-000000000001',
       '{"think_ms": 400, "answer_ms": 300, "flip_backs": 0, "swipe_crossed_fail": false,
         "swipe_velocity": 2.0, "swipe_straightness": 1.0, "help_used": false}'::jsonb) $$,
  'a re-grade in the same session saves'
);

SET LOCAL role = 'postgres';

SELECT is(
  (SELECT count(*) FROM public.review_logs WHERE card_id = 6700)::int,
  1,
  'a re-grade in the same session keeps a single log'
);

SELECT is(
  (SELECT row(think_ms, answer_ms, flip_backs, swipe_crossed_fail, swipe_velocity, swipe_straightness, help_used)::text
   FROM public.review_logs WHERE card_id = 6700),
  row(400, 300, 0::smallint, false, 2.0::real, 1.0::real, false)::text,
  'a re-grade replaces the play signals with the latest answer'
);

SELECT * FROM finish();
ROLLBACK;
