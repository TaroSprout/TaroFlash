BEGIN;

SELECT plan(25);

CREATE FUNCTION tests.round_id(p_round integer) RETURNS uuid LANGUAGE sql IMMUTABLE AS $$
  SELECT ('69690000-0000-0000-0000-' || lpad(p_round::text, 12, '0'))::uuid;
$$;

CREATE FUNCTION tests.held_moons() RETURNS text[] LANGUAGE sql STABLE AS $$
  SELECT moons FROM public.runs WHERE member_id = '69696969-6969-6969-6969-696969696969';
$$;

SELECT tests.create_user('69696969-6969-6969-6969-696969696969'::uuid, 'owner_member_00069');
SELECT tests.create_user('69696969-6969-6969-6969-696969696970'::uuid, 'other_member_00069');

SELECT tests.set_claims('69696969-6969-6969-6969-696969696969'::uuid);
SET LOCAL role = 'authenticated';

SELECT public.record_round(tests.round_id(n), 10, 12, true) FROM generate_series(1, 2) AS n;
SELECT public.close_study_session(tests.round_id(3));

SELECT throws_ok(
  format('SELECT public.choose_moon(%L, %L)', tests.round_id(n), 'eclipse'),
  'P0001', 'Not a cleared boss round', reason
)
FROM (VALUES
  (2, 'an ordinary round is refused'),
  (3, 'a session with no recorded round is refused'),
  (99, 'an unknown session is refused')
) AS t(n, reason);

SET LOCAL role = 'postgres';

UPDATE public.runs SET moons = ARRAY['eclipse', 'blue_moon']
WHERE member_id = '69696969-6969-6969-6969-696969696969';

SELECT tests.set_claims('69696969-6969-6969-6969-696969696970'::uuid);
SET LOCAL role = 'authenticated';

SELECT public.record_round(tests.round_id(101), 10, 12, true);

SELECT tests.set_claims('69696969-6969-6969-6969-696969696969'::uuid);

SELECT public.record_round(tests.round_id(3), 10, 4, true);

SELECT throws_ok(
  format('SELECT public.choose_moon(%L, %L)', tests.round_id(3), moon),
  '22023', 'Unknown moon', format('%s is refused', coalesce(moon, 'a null moon'))
)
FROM (VALUES ('blue_moon'), ('half_moon'), (NULL)) AS t(moon);

SELECT tests.set_claims('69696969-6969-6969-6969-696969696970'::uuid);

SELECT throws_ok(
  format('SELECT public.choose_moon(%L, %L)', tests.round_id(3), 'eclipse'),
  'P0001', 'Not a cleared boss round', 'another member''s session is refused'
);

SELECT tests.set_claims('69696969-6969-6969-6969-696969696969'::uuid);

SELECT is(tests.held_moons(), ARRAY['eclipse', 'blue_moon'], 'refused choices add no moon');

SELECT lives_ok(
  format('SELECT public.choose_moon(%L, %L)', tests.round_id(3), 'eclipse'),
  'a boss cleared with a score below its target accepts a choice'
);

SELECT is(
  tests.held_moons(),
  ARRAY['eclipse', 'blue_moon', 'eclipse'],
  'the choice joins the end of the moons held, duplicates included'
);

SELECT lives_ok(
  format('SELECT public.choose_moon(%L, %L)', tests.round_id(3), moon),
  format('choosing %s after a saved choice does not raise', moon)
)
FROM (VALUES ('eclipse'), ('crescent')) AS t(moon);

SELECT public.record_round(tests.round_id(4), 10, 12, true);

SELECT lives_ok(
  format('SELECT public.choose_moon(%L, %L)', tests.round_id(3), 'crescent'),
  'choosing again after the next round is recorded does not raise'
);

SELECT is(
  tests.held_moons(),
  ARRAY['eclipse', 'blue_moon', 'eclipse'],
  'choosing again never adds a moon'
);

SELECT is(
  (SELECT chosen_moon FROM public.study_sessions WHERE id = tests.round_id(3)),
  'eclipse',
  'the session keeps the first choice'
);

SELECT public.record_round(tests.round_id(n), 10, 12, true) FROM generate_series(5, 7) AS n;

SELECT throws_ok(
  format('SELECT public.choose_moon(%L, %L)', tests.round_id(6), 'eclipse'),
  'P0001', 'Run has moved on', 'a boss is refused once the next round is cleared'
);

SELECT public.record_round(tests.round_id(n), 10, 12, n < 10) FROM generate_series(8, 10) AS n;

SELECT throws_ok(
  format('SELECT public.choose_moon(%L, %L)', tests.round_id(9), 'eclipse'),
  'P0001', 'Run has moved on', 'a boss is refused once the next round is failed'
);

SELECT public.record_round(tests.round_id(n), 10, 12, n < 13) FROM generate_series(11, 13) AS n;

SELECT throws_ok(
  format('SELECT public.choose_moon(%L, %L)', tests.round_id(13), 'eclipse'),
  'P0001', 'Not a cleared boss round', 'a failed boss is refused'
);

SELECT public.record_round(tests.round_id(n), 10, 12, n <> 17) FROM generate_series(14, 20) AS n;

SET LOCAL role = 'postgres';

UPDATE public.study_sessions SET round_recorded_at = now() - interval '1 hour'
WHERE id = tests.round_id(16);

SELECT is(
  (SELECT array_agg(round_stage ORDER BY id) FROM public.study_sessions
   WHERE id IN (tests.round_id(16), tests.round_id(20))),
  ARRAY[3, 3],
  'the old boss and the new one were both played at stage 3'
);

SELECT tests.set_claims('69696969-6969-6969-6969-696969696969'::uuid);
SET LOCAL role = 'authenticated';

SELECT throws_ok(
  format('SELECT public.choose_moon(%L, %L)', tests.round_id(16), 'eclipse'),
  'P0001', 'Run has moved on', 'an old boss is refused after climbing back to stage 4'
);

SELECT is(tests.held_moons(), '{}'::text[], 'the refused old boss adds no moon');

SELECT lives_ok(
  format('SELECT public.choose_moon(%L, %L)', tests.round_id(20), 'new_moon'),
  'the new stage 3 boss accepts a choice'
);

SELECT is(tests.held_moons(), ARRAY['new_moon'], 'the new boss adds its moon');

SET LOCAL role = 'postgres';

SELECT ok(
  NOT has_function_privilege('anon', 'public.choose_moon(uuid, text)', 'EXECUTE'),
  'anon cannot execute choose_moon'
);

SELECT ok(
  has_function_privilege('authenticated', 'public.choose_moon(uuid, text)', 'EXECUTE'),
  'authenticated can execute choose_moon'
);

SELECT * FROM finish();
ROLLBACK;
