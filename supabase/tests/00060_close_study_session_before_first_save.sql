BEGIN;

SELECT plan(14);

SELECT tests.create_user('60606060-6060-6060-6060-606060606060'::uuid, 'owner_member_00060');
SELECT tests.create_user('60606060-6060-6060-6060-606060606061'::uuid, 'other_member_00060');

SELECT tests.set_claims('60606060-6060-6060-6060-606060606060'::uuid);
SET LOCAL role = 'authenticated';

INSERT INTO public.decks (id, title, is_public) VALUES (600, 'Owner Deck 00060', false);
INSERT INTO public.cards (id, deck_id, front_text, back_text, rank) VALUES
  (6000, 600, 'Q1', 'A1', 'a0'),
  (6001, 600, 'Q2', 'A2', 'b0');

CREATE FUNCTION pg_temp.save(
  p_card_id bigint,
  p_review timestamptz,
  p_session_id uuid
) RETURNS void LANGUAGE sql AS $$
  SELECT public.save_review(
    p_card_id := p_card_id,
    p_card := ROW(
      p_review + interval '1 day', 1.0, 5.0,
      0::smallint, 1::smallint, 1::smallint, 0::smallint,
      p_review, 1::smallint, 0::smallint
    )::public.review_card_state,
    p_log := ROW(
      3::smallint, 0::smallint, p_review,
      1.0, 5.0, 1::smallint, p_review, NULL, NULL, NULL, NULL, NULL, NULL, NULL
    )::public.review_log_entry,
    p_session_id := p_session_id
  )
$$;

SELECT lives_ok(
  $$ SELECT public.close_study_session('eeee0001-0000-0000-0000-000000000001'::uuid) $$,
  'closing a session before its first save lands does not raise'
);

SET LOCAL role = 'postgres';

SELECT is(
  (SELECT row(member_id, closed_at IS NOT NULL)::text FROM public.study_sessions
   WHERE id = 'eeee0001-0000-0000-0000-000000000001'),
  row('60606060-6060-6060-6060-606060606060'::uuid, true)::text,
  'closing before the first save creates the owner''s session already closed'
);

CREATE TEMP TABLE _early_close AS
SELECT closed_at FROM public.study_sessions WHERE id = 'eeee0001-0000-0000-0000-000000000001';

SELECT tests.set_claims('60606060-6060-6060-6060-606060606060'::uuid);
SET LOCAL role = 'authenticated';

SELECT lives_ok(
  $$ SELECT pg_temp.save(6000, '2026-01-01 10:00:00+00', 'eeee0001-0000-0000-0000-000000000001') $$,
  'a save landing after the close does not raise'
);

SET LOCAL role = 'postgres';

SELECT is(
  (SELECT closed_at FROM public.study_sessions WHERE id = 'eeee0001-0000-0000-0000-000000000001'),
  (SELECT closed_at FROM _early_close),
  'a save landing after the close leaves the session closed'
);

SELECT is(
  (SELECT count(*) FROM public.review_logs
   WHERE card_id = 6000 AND session_id = 'eeee0001-0000-0000-0000-000000000001')::int,
  1,
  'a save landing after the close still records its review log'
);

SELECT tests.set_claims('60606060-6060-6060-6060-606060606060'::uuid);
SET LOCAL role = 'authenticated';

SELECT pg_temp.save(6001, '2026-01-01 11:00:00+00', 'eeee0002-0000-0000-0000-000000000002');

SET LOCAL role = 'postgres';

SELECT is(
  (SELECT closed_at FROM public.study_sessions WHERE id = 'eeee0002-0000-0000-0000-000000000002'),
  NULL,
  'a first save opens the session'
);

SELECT tests.set_claims('60606060-6060-6060-6060-606060606060'::uuid);
SET LOCAL role = 'authenticated';

SELECT public.close_study_session('eeee0002-0000-0000-0000-000000000002'::uuid);

SET LOCAL role = 'postgres';

SELECT isnt(
  (SELECT closed_at FROM public.study_sessions WHERE id = 'eeee0002-0000-0000-0000-000000000002'),
  NULL,
  'closing after the first save closes the session'
);

CREATE TEMP TABLE _normal_close AS
SELECT closed_at FROM public.study_sessions WHERE id = 'eeee0002-0000-0000-0000-000000000002';

SELECT tests.set_claims('60606060-6060-6060-6060-606060606060'::uuid);
SET LOCAL role = 'authenticated';

SELECT lives_ok(
  $$ SELECT public.close_study_session('eeee0002-0000-0000-0000-000000000002'::uuid) $$,
  'closing the same session again does not raise'
);

SET LOCAL role = 'postgres';

SELECT is(
  (SELECT closed_at FROM public.study_sessions WHERE id = 'eeee0002-0000-0000-0000-000000000002'),
  (SELECT closed_at FROM _normal_close),
  'closing again leaves closed_at unchanged'
);

SELECT is(
  (SELECT count(*) FROM public.study_sessions WHERE id = 'eeee0002-0000-0000-0000-000000000002')::int,
  1,
  'closing again does not add a session row'
);

SELECT tests.set_claims('60606060-6060-6060-6060-606060606060'::uuid);
SET LOCAL role = 'authenticated';

SELECT pg_temp.save(6000, '2026-01-02 10:00:00+00', 'eeee0003-0000-0000-0000-000000000003');

SELECT tests.set_claims('60606060-6060-6060-6060-606060606061'::uuid);
SET LOCAL role = 'authenticated';

SELECT lives_ok(
  $$ SELECT public.close_study_session('eeee0003-0000-0000-0000-000000000003'::uuid) $$,
  'another member closing the owner''s session does not raise'
);

SET LOCAL role = 'postgres';

SELECT is(
  (SELECT row(member_id, closed_at)::text FROM public.study_sessions
   WHERE id = 'eeee0003-0000-0000-0000-000000000003'),
  row('60606060-6060-6060-6060-606060606060'::uuid, NULL::timestamptz)::text,
  'another member cannot close or take over the owner''s session'
);

SELECT tests.set_claims('60606060-6060-6060-6060-606060606061'::uuid);
SET LOCAL role = 'authenticated';

SELECT public.close_study_session('eeee0004-0000-0000-0000-000000000004'::uuid);

SET LOCAL role = 'postgres';

SELECT is(
  (SELECT member_id FROM public.study_sessions WHERE id = 'eeee0004-0000-0000-0000-000000000004'),
  '60606060-6060-6060-6060-606060606061'::uuid,
  'a session created by an early close belongs to the caller'
);

SELECT tests.set_claims('60606060-6060-6060-6060-606060606060'::uuid);
SET LOCAL role = 'authenticated';

SELECT lives_ok(
  $$ SELECT public.close_study_session(NULL) $$,
  'closing a null session id is a no-op that does not raise'
);

SELECT * FROM finish();
ROLLBACK;
