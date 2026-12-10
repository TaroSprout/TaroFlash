BEGIN;

SELECT plan(17);

SELECT tests.create_user('44444444-4444-4444-4444-444444444444'::uuid, 'dana_session_logs');

SELECT tests.set_claims('44444444-4444-4444-4444-444444444444'::uuid);
SET LOCAL role = 'authenticated';

INSERT INTO public.decks (id, title, is_public) VALUES (400, 'Dana Deck', false);
INSERT INTO public.cards (id, deck_id, front_text, back_text, rank) VALUES
  (4000, 400, 'Q1', 'A1', 'a0'),
  (4001, 400, 'Q2', 'A2', 'b0');

CREATE FUNCTION pg_temp.save(
  p_card_id bigint,
  p_rating smallint,
  p_stability real,
  p_review timestamptz,
  p_session_id uuid
) RETURNS void LANGUAGE sql AS $$
  SELECT public.save_review(
    p_card_id := p_card_id,
    p_card := ROW(
      p_review + interval '1 day', p_stability, 5.0,
      0::smallint, 1::smallint, 1::smallint, 0::smallint,
      p_review, 1::smallint, 0::smallint
    )::public.review_card_state,
    p_log := ROW(
      p_rating, 0::smallint, p_review,
      p_stability, 5.0, 1::smallint, p_review, NULL, NULL, NULL, NULL, NULL, NULL, NULL
    )::public.review_log_entry,
    p_session_id := p_session_id
  )
$$;

SELECT lives_ok(
  $$ SELECT pg_temp.save(4000, 1::smallint, 1.0, '2026-01-01 10:00:00+00', 'dddddddd-0000-0000-0000-000000000001') $$,
  'a first grade in a session saves'
);

SELECT lives_ok(
  $$ SELECT pg_temp.save(4000, 3::smallint, 2.0, '2026-01-01 10:05:00+00', 'dddddddd-0000-0000-0000-000000000001') $$,
  'a re-grade of the same card in the same session saves'
);

SET LOCAL role = 'postgres';

SELECT is(
  (SELECT count(*) FROM public.review_logs
   WHERE card_id = 4000 AND session_id = 'dddddddd-0000-0000-0000-000000000001')::int,
  1,
  'a re-grade in the same session keeps a single review log'
);

SELECT is(
  (SELECT row(rating, review)::text FROM public.review_logs
   WHERE card_id = 4000 AND session_id = 'dddddddd-0000-0000-0000-000000000001'),
  row(3::smallint, '2026-01-01 10:05:00+00'::timestamptz)::text,
  'the single log carries the re-grade'
);

SELECT is(
  (SELECT stability FROM public.reviews WHERE card_id = 4000),
  2.0::real,
  'the reviews row carries the re-grade'
);

CREATE TEMP TABLE _regraded_log AS
SELECT id, created_at FROM public.review_logs
WHERE card_id = 4000 AND session_id = 'dddddddd-0000-0000-0000-000000000001';

SELECT tests.set_claims('44444444-4444-4444-4444-444444444444'::uuid);
SET LOCAL role = 'authenticated';

SELECT lives_ok(
  $$ SELECT pg_temp.save(4000, 1::smallint, 1.0, '2026-01-01 10:00:00+00', 'dddddddd-0000-0000-0000-000000000001') $$,
  'a late retry of the earlier grade does not error'
);

SET LOCAL role = 'postgres';

SELECT is(
  (SELECT row(id, rating, review)::text FROM public.review_logs
   WHERE card_id = 4000 AND session_id = 'dddddddd-0000-0000-0000-000000000001'),
  row((SELECT id FROM _regraded_log), 3::smallint, '2026-01-01 10:05:00+00'::timestamptz)::text,
  'a late retry of the earlier grade leaves the log on the re-grade'
);

SELECT is(
  (SELECT stability FROM public.reviews WHERE card_id = 4000),
  2.0::real,
  'a late retry of the earlier grade leaves the reviews row on the re-grade'
);

SELECT tests.set_claims('44444444-4444-4444-4444-444444444444'::uuid);
SET LOCAL role = 'authenticated';

SELECT lives_ok(
  $$ SELECT pg_temp.save(4000, 3::smallint, 2.0, '2026-01-01 10:05:00+00', 'dddddddd-0000-0000-0000-000000000001') $$,
  'an exact replay of the re-grade does not error'
);

SET LOCAL role = 'postgres';

SELECT is(
  (SELECT row(id, created_at, rating, review)::text FROM public.review_logs
   WHERE card_id = 4000 AND member_id = '44444444-4444-4444-4444-444444444444'),
  (SELECT row(id, created_at, 3::smallint, '2026-01-01 10:05:00+00'::timestamptz)::text FROM _regraded_log),
  'an exact replay leaves the single log unchanged'
);

SELECT tests.set_claims('44444444-4444-4444-4444-444444444444'::uuid);
SET LOCAL role = 'authenticated';

SELECT lives_ok(
  $$
    SELECT pg_temp.save(4001, 1::smallint, 1.0, '2026-01-01 11:00:00+00', NULL);
    SELECT pg_temp.save(4001, 3::smallint, 2.0, '2026-01-01 11:05:00+00', NULL);
    SELECT pg_temp.save(4001, 3::smallint, 2.0, '2026-01-01 11:05:00+00', NULL);
  $$,
  'saves without a session id succeed'
);

SET LOCAL role = 'postgres';

SELECT is(
  (SELECT array_agg(rating ORDER BY review) FROM public.review_logs WHERE card_id = 4001),
  ARRAY[1, 3]::smallint[],
  'saves without a session id append one log per review event and swallow the exact replay'
);

SELECT is(
  (SELECT count(*) FROM public.review_logs WHERE card_id = 4001 AND session_id IS NOT NULL)::int,
  0,
  'saves without a session id leave session_id NULL'
);

SELECT is(
  (SELECT stability FROM public.reviews WHERE card_id = 4001),
  2.0::real,
  'saves without a session id upsert the reviews row'
);

SELECT ok(
  has_function_privilege('anon', 'public.save_review(bigint, public.review_card_state, public.review_log_entry, uuid)', 'EXECUTE'),
  'anon keeps EXECUTE on save_review'
);

SELECT ok(
  has_function_privilege('authenticated', 'public.save_review(bigint, public.review_card_state, public.review_log_entry, uuid)', 'EXECUTE'),
  'authenticated keeps EXECUTE on save_review'
);

SELECT ok(
  has_function_privilege('service_role', 'public.save_review(bigint, public.review_card_state, public.review_log_entry, uuid)', 'EXECUTE'),
  'service_role keeps EXECUTE on save_review'
);

SELECT * FROM finish();
ROLLBACK;
