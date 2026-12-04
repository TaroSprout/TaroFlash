BEGIN;

SELECT plan(21);

SELECT tests.create_user('62626262-6262-6262-6262-626262626201'::uuid, 'loadout_member_alice');
SELECT tests.create_user('62626262-6262-6262-6262-626262626202'::uuid, 'loadout_member_bob');

INSERT INTO public.item_ledger (member_id, item_key, delta, occasion)
VALUES ('62626262-6262-6262-6262-626262626201'::uuid, 'reprieve', 1, 'alice-purchase-1');

SELECT is(
  (SELECT count(*)::int FROM public.item_ledger
    WHERE member_id = '62626262-6262-6262-6262-626262626201'::uuid AND occasion = 'starter'),
  2,
  'the new-member trigger grants one starter charge of each power-up'
);

CREATE TEMP TABLE starter_before AS
SELECT count(*)::int AS n FROM public.item_ledger WHERE occasion = 'starter';

INSERT INTO public.item_ledger (member_id, item_key, delta, occasion)
SELECT m.id, k.item_key, 1, 'starter'
  FROM public.members m
 CROSS JOIN (VALUES ('new_card'), ('long_held')) AS k(item_key)
ON CONFLICT (member_id, item_key, occasion) DO NOTHING;

SELECT is(
  (SELECT count(*)::int FROM public.item_ledger WHERE occasion = 'starter'),
  (SELECT n FROM starter_before),
  'rerunning the starter backfill adds no rows'
);

SELECT tests.set_claims('62626262-6262-6262-6262-626262626201'::uuid);
SET LOCAL role = 'authenticated';

SELECT is(
  public.get_owned_items(),
  '{"reprieve":1,"new_card":1,"long_held":1}'::jsonb,
  'a new member owns one starter charge of each power-up'
);

SELECT is(
  public.set_loadout('["new_card","long_held"]'::jsonb),
  '["new_card","long_held"]'::jsonb,
  'equipping two owned power-ups returns both'
);

SELECT is(
  (SELECT keys FROM public.loadouts WHERE member_id = '62626262-6262-6262-6262-626262626201'::uuid),
  ARRAY['new_card', 'long_held'],
  'the loadout row stores both keys in order'
);

SELECT is(
  public.set_loadout('["new_card","long_held","new_card","long_held"]'::jsonb),
  '["new_card","long_held"]'::jsonb,
  'four keys are refused and the stored loadout is returned'
);

SELECT is(
  public.set_loadout('["new_card","new_card"]'::jsonb),
  '["new_card","long_held"]'::jsonb,
  'a duplicate key is refused and the stored loadout is returned'
);

SELECT is(
  public.set_loadout('["reprieve"]'::jsonb),
  '["new_card","long_held"]'::jsonb,
  'an owned item that is not a power-up is refused'
);

SELECT is(
  public.set_loadout('["new_card",1]'::jsonb),
  '["new_card","long_held"]'::jsonb,
  'a non-string element is refused'
);

SELECT is(
  public.set_loadout('["new_card"]'::jsonb),
  '["new_card"]'::jsonb,
  'unequipping a power-up writes the shorter loadout'
);

SET LOCAL role = 'postgres';

DELETE FROM public.item_ledger
 WHERE member_id = '62626262-6262-6262-6262-626262626201'::uuid
   AND item_key = 'long_held';

SELECT tests.set_claims('62626262-6262-6262-6262-626262626201'::uuid);
SET LOCAL role = 'authenticated';

SELECT is(
  public.set_loadout('["new_card","long_held"]'::jsonb),
  '["new_card"]'::jsonb,
  'a power-up with no charge is refused'
);

SELECT throws_ok(
  $$ SELECT public.set_loadout('{"keys":["new_card"]}'::jsonb) $$,
  '22023',
  'Loadout must be a JSON array',
  'a payload that is not an array is refused'
);

SELECT throws_ok(
  $$ INSERT INTO public.loadouts (member_id, keys)
     VALUES ('62626262-6262-6262-6262-626262626202'::uuid, '{new_card}') $$,
  '42501',
  NULL,
  'a member cannot insert a loadout row directly'
);

SELECT throws_ok(
  $$ UPDATE public.loadouts SET keys = '{}'
     WHERE member_id = '62626262-6262-6262-6262-626262626201'::uuid $$,
  '42501',
  NULL,
  'a member cannot update a loadout row directly'
);

SELECT throws_ok(
  $$ TRUNCATE public.loadouts $$,
  '42501',
  NULL,
  'a member cannot truncate loadouts'
);

SELECT tests.set_claims('62626262-6262-6262-6262-626262626202'::uuid);
SET LOCAL role = 'authenticated';

SELECT is(
  (SELECT count(*)::int FROM public.loadouts WHERE member_id = '62626262-6262-6262-6262-626262626201'::uuid),
  0,
  'a member cannot read another member''s loadout'
);

SELECT is(
  public.set_loadout('["reprieve"]'::jsonb),
  '[]'::jsonb,
  'a refused write with no stored loadout returns an empty loadout'
);

SELECT is(
  public.set_loadout('[]'::jsonb),
  '[]'::jsonb,
  'an empty loadout is accepted'
);

SET LOCAL role = 'postgres';

SELECT is(
  (SELECT keys FROM public.loadouts WHERE member_id = '62626262-6262-6262-6262-626262626201'::uuid),
  ARRAY['new_card'],
  'a direct update leaves the stored loadout unchanged'
);

SELECT is(
  (has_function_privilege('authenticated', 'public.set_loadout(jsonb)', 'EXECUTE'),
   has_function_privilege('anon', 'public.set_loadout(jsonb)', 'EXECUTE'))::text,
  '(t,f)',
  'authenticated can execute set_loadout and anon cannot'
);

SELECT is(
  (has_function_privilege('authenticated', 'public.grant_starter_items()', 'EXECUTE'),
   has_function_privilege('anon', 'public.grant_starter_items()', 'EXECUTE'))::text,
  '(f,f)',
  'neither client role can execute grant_starter_items'
);

SELECT * FROM finish();
ROLLBACK;
