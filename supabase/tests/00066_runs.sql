BEGIN;

SELECT plan(20);

SELECT tests.create_user('66666666-6666-6666-6666-666666666666'::uuid, 'owner_member_00066');
SELECT tests.create_user('66666666-6666-6666-6666-666666666667'::uuid, 'other_member_00066');

SELECT tests.set_claims('66666666-6666-6666-6666-666666666666'::uuid);
SET LOCAL role = 'authenticated';

SELECT is(
  (SELECT count(*) FROM public.runs)::int,
  0,
  'a member who has recorded no round has no run'
);

SELECT public.record_round('eeee0001-0000-0000-0000-000000000001'::uuid, 10, 12, true);

SELECT is(
  (SELECT row(stage, tier)::text FROM public.runs),
  row(2, 0)::text,
  'the first round creates the run, and clearing stage 1 climbs to stage 2'
);

SELECT is((SELECT moons FROM public.runs), '{}'::text[], 'a run starts with no moons');

SELECT public.record_round('eeee0002-0000-0000-0000-000000000002'::uuid, 10, 12, true);

SELECT is(
  (SELECT row(stage, tier)::text FROM public.runs),
  row(3, 0)::text,
  'clearing stage 2 climbs to stage 3 at the same tier'
);

SELECT public.record_round('eeee0003-0000-0000-0000-000000000003'::uuid, 10, 12, true);

SELECT is(
  (SELECT row(stage, tier)::text FROM public.runs),
  row(4, 1)::text,
  'clearing the stage 3 boss climbs to stage 4 and raises the tier'
);

SELECT public.record_round('eeee0004-0000-0000-0000-000000000004'::uuid, 10, 2, false);

SELECT is(
  (SELECT row(stage, tier)::text FROM public.runs),
  row(1, 0)::text,
  'failing a round resets the run to stage 1, tier 0'
);

SELECT is(
  (SELECT array_agg(round_stage ORDER BY id) FROM public.study_sessions
   WHERE id IN (
     'eeee0001-0000-0000-0000-000000000001',
     'eeee0002-0000-0000-0000-000000000002',
     'eeee0003-0000-0000-0000-000000000003',
     'eeee0004-0000-0000-0000-000000000004'
   )),
  ARRAY[1, 2, 3, 4],
  'each round stores the stage it was played at'
);

SELECT is(
  (SELECT count(*) FROM public.study_sessions
   WHERE round_recorded_at IS NOT NULL
     AND id IN (
       'eeee0001-0000-0000-0000-000000000001',
       'eeee0002-0000-0000-0000-000000000002',
       'eeee0003-0000-0000-0000-000000000003',
       'eeee0004-0000-0000-0000-000000000004'
     ))::int,
  4,
  'each round stores when it was recorded'
);

SELECT public.record_round('eeee0003-0000-0000-0000-000000000003'::uuid, 10, 12, true);

SELECT is(
  (SELECT row(stage, tier)::text FROM public.runs),
  row(1, 0)::text,
  'recording the same session again does not climb the run'
);

SELECT public.close_study_session('eeee0005-0000-0000-0000-000000000005'::uuid);

SELECT tests.set_claims('66666666-6666-6666-6666-666666666667'::uuid);
SET LOCAL role = 'authenticated';

SELECT public.record_round('eeee0005-0000-0000-0000-000000000005'::uuid, 10, 12, true);

SELECT is(
  (SELECT row(stage, tier)::text FROM public.runs),
  row(1, 0)::text,
  'recording on another member''s session does not climb the caller''s run'
);

SET LOCAL role = 'postgres';

SELECT is(
  (SELECT row(s.round_target, r.stage)::text
   FROM public.study_sessions s
   JOIN public.runs r ON r.member_id = s.member_id
   WHERE s.id = 'eeee0005-0000-0000-0000-000000000005'),
  row(NULL::double precision, 1)::text,
  'another member cannot record a round on the owner''s session or climb the owner''s run'
);

SELECT tests.set_claims('66666666-6666-6666-6666-666666666666'::uuid);
SET LOCAL role = 'authenticated';

SELECT is(
  (SELECT array_agg(member_id) FROM public.runs),
  ARRAY['66666666-6666-6666-6666-666666666666'::uuid],
  'a member reads their own run and not another''s'
);

SET LOCAL role = 'postgres';

SELECT ok(NOT has_table_privilege('anon', 'public.runs', 'SELECT'), 'anon cannot read runs');
SELECT ok(has_table_privilege('authenticated', 'public.runs', 'SELECT'), 'authenticated can read runs');
SELECT ok(NOT has_table_privilege('authenticated', 'public.runs', 'INSERT'), 'authenticated cannot insert runs');
SELECT ok(NOT has_table_privilege('authenticated', 'public.runs', 'UPDATE'), 'authenticated cannot update runs');

UPDATE public.runs SET moons = ARRAY['eclipse', 'eclipse', 'crescent']
WHERE member_id = '66666666-6666-6666-6666-666666666666';

SELECT tests.set_claims('66666666-6666-6666-6666-666666666666'::uuid);
SET LOCAL role = 'authenticated';

SELECT public.record_round('eeee0006-0000-0000-0000-000000000006'::uuid, 10, 12, true);

SELECT is(
  (SELECT moons FROM public.runs),
  ARRAY['eclipse', 'eclipse', 'crescent'],
  'clearing a round keeps every moon, duplicates included'
);

SELECT public.record_round('eeee0007-0000-0000-0000-000000000007'::uuid, 10, 4, true);

SELECT is(
  (SELECT moons FROM public.runs),
  ARRAY['eclipse', 'eclipse', 'crescent'],
  'a round cleared with a score below its target keeps the moons'
);

SELECT public.record_round('eeee0008-0000-0000-0000-000000000008'::uuid, 10, 2, false);

SELECT is(
  (SELECT moons FROM public.runs),
  '{}'::text[],
  'failing a round empties the moons'
);

SET LOCAL role = 'postgres';

UPDATE public.runs SET moons = ARRAY['blue_moon']
WHERE member_id = '66666666-6666-6666-6666-666666666666';

SELECT tests.set_claims('66666666-6666-6666-6666-666666666666'::uuid);
SET LOCAL role = 'authenticated';

SELECT public.record_round('eeee0008-0000-0000-0000-000000000008'::uuid, 10, 2, false);

SELECT is(
  (SELECT moons FROM public.runs),
  ARRAY['blue_moon'],
  'recording a failed session again leaves moons gained since'
);

SET LOCAL role = 'postgres';

SELECT * FROM finish();
ROLLBACK;
