BEGIN;

SELECT plan(9);

SELECT tests.create_user('64646464-6464-6464-6464-646464646464'::uuid, 'owner_member_00064');
SELECT tests.create_user('64646464-6464-6464-6464-646464646465'::uuid, 'other_member_00064');

SELECT tests.set_claims('64646464-6464-6464-6464-646464646464'::uuid);
SET LOCAL role = 'authenticated';

SELECT public.close_study_session('ffff0001-0000-0000-0000-000000000001'::uuid);

SELECT lives_ok(
  $$ SELECT public.record_round('ffff0001-0000-0000-0000-000000000001'::uuid, 12.5, 14.25, 1.125, true) $$,
  'the owner records a round on a closed session'
);

SET LOCAL role = 'postgres';

SELECT is(
  (SELECT row(round_target, round_score, retention_factor, round_cleared)::text
   FROM public.study_sessions WHERE id = 'ffff0001-0000-0000-0000-000000000001'),
  row(12.5::double precision, 14.25::double precision, 1.125::double precision, true)::text,
  'the round stores its target, score, retention factor and result'
);

SELECT tests.set_claims('64646464-6464-6464-6464-646464646464'::uuid);
SET LOCAL role = 'authenticated';

SELECT public.record_round('ffff0001-0000-0000-0000-000000000001'::uuid, 99, 1, 0.5, false);

SET LOCAL role = 'postgres';

SELECT is(
  (SELECT row(round_target, round_score, retention_factor, round_cleared)::text
   FROM public.study_sessions WHERE id = 'ffff0001-0000-0000-0000-000000000001'),
  row(12.5::double precision, 14.25::double precision, 1.125::double precision, true)::text,
  'recording the round again changes nothing'
);

SELECT is(
  (SELECT count(*) FROM public.study_sessions WHERE id = 'ffff0001-0000-0000-0000-000000000001')::int,
  1,
  'recording the round again adds no session row'
);

SELECT tests.set_claims('64646464-6464-6464-6464-646464646464'::uuid);
SET LOCAL role = 'authenticated';

SELECT public.record_round('ffff0002-0000-0000-0000-000000000002'::uuid, 8, 4, 0.5, false);

SET LOCAL role = 'postgres';

SELECT is(
  (SELECT row(member_id, closed_at, round_cleared)::text
   FROM public.study_sessions WHERE id = 'ffff0002-0000-0000-0000-000000000002'),
  row('64646464-6464-6464-6464-646464646464'::uuid, NULL::timestamptz, false)::text,
  'recording before the close creates the owner''s session with its round'
);

SELECT tests.set_claims('64646464-6464-6464-6464-646464646464'::uuid);
SET LOCAL role = 'authenticated';

SELECT public.close_study_session('ffff0003-0000-0000-0000-000000000003'::uuid);

SELECT tests.set_claims('64646464-6464-6464-6464-646464646465'::uuid);
SET LOCAL role = 'authenticated';

SELECT lives_ok(
  $$ SELECT public.record_round('ffff0003-0000-0000-0000-000000000003'::uuid, 5, 6, 1, true) $$,
  'another member recording on the owner''s session does not raise'
);

SET LOCAL role = 'postgres';

SELECT is(
  (SELECT row(member_id, round_target)::text
   FROM public.study_sessions WHERE id = 'ffff0003-0000-0000-0000-000000000003'),
  row('64646464-6464-6464-6464-646464646464'::uuid, NULL::double precision)::text,
  'another member cannot record a round on the owner''s session'
);

SELECT ok(
  NOT has_function_privilege(
    'anon',
    'public.record_round(uuid, double precision, double precision, double precision, boolean)',
    'EXECUTE'
  ),
  'anon cannot execute record_round'
);

SELECT ok(
  has_function_privilege(
    'authenticated',
    'public.record_round(uuid, double precision, double precision, double precision, boolean)',
    'EXECUTE'
  ),
  'authenticated can execute record_round'
);

SELECT * FROM finish();
ROLLBACK;
