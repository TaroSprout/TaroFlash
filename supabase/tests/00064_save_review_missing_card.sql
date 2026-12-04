BEGIN;

SELECT plan(10);

SELECT tests.create_user('55555555-5555-5555-5555-555555555555'::uuid, 'erin_missing_card');

SELECT tests.set_claims('55555555-5555-5555-5555-555555555555'::uuid);
SET LOCAL role = 'authenticated';

INSERT INTO public.decks (id, title, is_public) VALUES (500, 'Erin Deck', false);
INSERT INTO public.cards (id, deck_id, front_text, back_text, rank) VALUES
  (5000, 500, 'Q1', 'A1', 'a0');

CREATE FUNCTION pg_temp.save(p_card_id bigint, p_session_id uuid) RETURNS void LANGUAGE sql AS $$
  SELECT public.save_review(
    p_card_id := p_card_id,
    p_card := ROW(
      '2026-01-02 10:00:00+00'::timestamptz, 2.5, 5.0,
      0::smallint, 1::smallint, 1::smallint, 0::smallint,
      '2026-01-01 10:00:00+00'::timestamptz, 1::smallint, 0::smallint
    )::public.review_card_state,
    p_log := ROW(
      3::smallint, 0::smallint, '2026-01-02 10:00:00+00'::timestamptz,
      2.5, 5.0, 1::smallint, '2026-01-01 10:00:00+00'::timestamptz
    )::public.review_log_entry,
    p_session_id := p_session_id
  )
$$;

SELECT lives_ok(
  $$ SELECT pg_temp.save(5999, 'eeeeeeee-0000-0000-0000-000000000001') $$,
  'a save for a card that no longer exists does not error'
);

SET LOCAL role = 'postgres';

SELECT is(
  (SELECT count(*) FROM public.reviews WHERE card_id = 5999)::int,
  0,
  'a save for a missing card writes no reviews row'
);

SELECT is(
  (SELECT count(*) FROM public.review_logs WHERE card_id = 5999)::int,
  0,
  'a save for a missing card writes no review log'
);

SELECT is(
  (SELECT count(*) FROM public.study_sessions WHERE id = 'eeeeeeee-0000-0000-0000-000000000001')::int,
  0,
  'a save for a missing card opens no study session'
);

SELECT tests.set_claims('55555555-5555-5555-5555-555555555555'::uuid);
SET LOCAL role = 'authenticated';

SELECT lives_ok(
  $$ SELECT pg_temp.save(5000, 'eeeeeeee-0000-0000-0000-000000000001') $$,
  'a save for a real card after a missing one still saves'
);

SET LOCAL role = 'postgres';

SELECT is(
  (SELECT count(*) FROM public.review_logs WHERE card_id = 5000)::int,
  1,
  'the real card save lands its review log'
);

INSERT INTO public.cards (id, deck_id, front_text, back_text, rank) VALUES
  (5001, 500, 'Q2', 'A2', 'b0');
UPDATE public.cards SET member_id = NULL WHERE id = 5001;

SELECT tests.set_claims('55555555-5555-5555-5555-555555555555'::uuid);
SET LOCAL role = 'authenticated';

SELECT lives_ok(
  $$ SELECT pg_temp.save(5001, 'eeeeeeee-0000-0000-0000-000000000002') $$,
  'a save for a card with no owner does not error'
);

SET LOCAL role = 'postgres';

SELECT is(
  (SELECT count(*) FROM public.reviews WHERE card_id = 5001)::int,
  0,
  'a save for a card with no owner writes no reviews row'
);

SELECT is(
  (SELECT count(*) FROM public.review_logs WHERE card_id = 5001)::int,
  0,
  'a save for a card with no owner writes no review log'
);

SELECT is(
  (SELECT count(*) FROM public.study_sessions WHERE id = 'eeeeeeee-0000-0000-0000-000000000002')::int,
  0,
  'a save for a card with no owner opens no study session'
);

SELECT * FROM finish();
ROLLBACK;
