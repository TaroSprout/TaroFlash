BEGIN;

SELECT plan(27);

SELECT tests.create_user('62626262-6262-6262-6262-626262626201'::uuid, 'loadout_member_alice');
SELECT tests.create_user('62626262-6262-6262-6262-626262626202'::uuid, 'loadout_member_bob');

SELECT is(
  (SELECT count(*)::int FROM public.item_ledger
    WHERE member_id IN ('62626262-6262-6262-6262-626262626201'::uuid, '62626262-6262-6262-6262-626262626202'::uuid)),
  0,
  'a new member starts with no charges'
);

INSERT INTO public.item_ledger (member_id, item_key, delta, occasion)
VALUES ('62626262-6262-6262-6262-626262626201'::uuid, 'redemption', 1, 'alice-purchase-1'),
       ('62626262-6262-6262-6262-626262626201'::uuid, 'beginners_luck', 1, 'alice-purchase-2'),
       ('62626262-6262-6262-6262-626262626201'::uuid, 'steady_hand', 1, 'alice-purchase-3'),
       ('62626262-6262-6262-6262-626262626201'::uuid, 'draw_again', 1, 'alice-purchase-4');

SELECT tests.set_claims('62626262-6262-6262-6262-626262626201'::uuid);
SET LOCAL role = 'authenticated';

SELECT is(
  public.get_owned_items(),
  '{"redemption":1,"beginners_luck":1,"steady_hand":1,"draw_again":1}'::jsonb,
  'alice owns one of each seeded item'
);

SELECT is(
  public.set_loadout('["draw_again"]'::jsonb),
  '[]'::jsonb,
  'an owned hand power-up cannot be slotted'
);

SELECT is(
  public.set_loadout('["beginners_luck","steady_hand"]'::jsonb),
  '["beginners_luck","steady_hand"]'::jsonb,
  'equipping two owned power-ups returns both'
);

SELECT is(
  (SELECT keys FROM public.loadouts WHERE member_id = '62626262-6262-6262-6262-626262626201'::uuid),
  ARRAY['beginners_luck', 'steady_hand'],
  'the loadout row stores both keys in order'
);

SELECT is(
  public.set_loadout('["beginners_luck","steady_hand","beginners_luck","steady_hand"]'::jsonb),
  '["beginners_luck","steady_hand"]'::jsonb,
  'four keys are refused and the stored loadout is returned'
);

SELECT is(
  public.set_loadout('["beginners_luck","beginners_luck"]'::jsonb),
  '["beginners_luck","steady_hand"]'::jsonb,
  'a duplicate key is refused and the stored loadout is returned'
);

SELECT is(
  public.set_loadout('["draw_again"]'::jsonb),
  '["beginners_luck","steady_hand"]'::jsonb,
  'an owned item that is not a slotted power-up is refused'
);

SELECT is(
  public.set_loadout('["beginners_luck",1]'::jsonb),
  '["beginners_luck","steady_hand"]'::jsonb,
  'a non-string element is refused'
);

SELECT is(
  public.set_loadout('["beginners_luck"]'::jsonb),
  '["beginners_luck"]'::jsonb,
  'unequipping a power-up writes the shorter loadout'
);

SET LOCAL role = 'postgres';

DELETE FROM public.item_ledger
 WHERE member_id = '62626262-6262-6262-6262-626262626201'::uuid
   AND item_key = 'steady_hand';

SELECT tests.set_claims('62626262-6262-6262-6262-626262626201'::uuid);
SET LOCAL role = 'authenticated';

SELECT is(
  public.set_loadout('["beginners_luck","steady_hand"]'::jsonb),
  '["beginners_luck"]'::jsonb,
  'a power-up with no charge is refused'
);

SELECT throws_ok(
  $$ SELECT public.set_loadout('{"keys":["beginners_luck"]}'::jsonb) $$,
  '22023',
  'Loadout must be a JSON array',
  'a payload that is not an array is refused'
);

SELECT throws_ok(
  $$ INSERT INTO public.loadouts (member_id, keys)
     VALUES ('62626262-6262-6262-6262-626262626202'::uuid, '{beginners_luck}') $$,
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
  public.set_loadout('["draw_again"]'::jsonb),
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
  ARRAY['beginners_luck'],
  'a direct update leaves the stored loadout unchanged'
);

SELECT is(
  (has_function_privilege('authenticated', 'public.set_loadout(jsonb)', 'EXECUTE'),
   has_function_privilege('anon', 'public.set_loadout(jsonb)', 'EXECUTE'))::text,
  '(t,f)',
  'authenticated can execute set_loadout and anon cannot'
);

SELECT hasnt_function(
  'public',
  'grant_starter_items',
  'the starter grant is gone'
);

SELECT is(
  (has_function_privilege('authenticated', 'public.slotted_power_up_keys()', 'EXECUTE'),
   has_function_privilege('anon', 'public.slotted_power_up_keys()', 'EXECUTE'))::text,
  '(f,f)',
  'neither client role can execute slotted_power_up_keys'
);

INSERT INTO public.item_ledger (member_id, item_key, delta, occasion)
VALUES ('62626262-6262-6262-6262-626262626201'::uuid, 'hot_hand', 1, 'alice-purchase-5');

SELECT tests.set_claims('62626262-6262-6262-6262-626262626201'::uuid);
SET LOCAL role = 'authenticated';

SELECT is(
  public.set_loadout('["beginners_luck","hot_hand"]'::jsonb),
  '["beginners_luck","hot_hand"]'::jsonb,
  'an owner of a hot_hand charge can equip it'
);

SELECT tests.set_claims('62626262-6262-6262-6262-626262626202'::uuid);

SELECT is(
  public.set_loadout('["hot_hand"]'::jsonb),
  '[]'::jsonb,
  'a member with no hot_hand charge cannot equip it'
);

SELECT is(
  public.set_loadout('["redemption"]'::jsonb),
  '[]'::jsonb,
  'a member with no redemption charge cannot equip it'
);

SELECT tests.set_claims('62626262-6262-6262-6262-626262626201'::uuid);

SELECT is(
  public.set_loadout('["beginners_luck","hot_hand","redemption"]'::jsonb),
  '["beginners_luck","hot_hand","redemption"]'::jsonb,
  'an owner of a redemption charge can equip it'
);

SET LOCAL role = 'postgres';

INSERT INTO public.item_ledger (member_id, item_key, delta, occasion)
VALUES ('62626262-6262-6262-6262-626262626201'::uuid, 'grit', 1, 'alice-purchase-6'),
       ('62626262-6262-6262-6262-626262626201'::uuid, 'long_shot', 1, 'alice-purchase-7'),
       ('62626262-6262-6262-6262-626262626201'::uuid, 'consolation', 1, 'alice-purchase-8');

SELECT tests.set_claims('62626262-6262-6262-6262-626262626201'::uuid);
SET LOCAL role = 'authenticated';

SELECT is(
  public.set_loadout('["grit","long_shot","consolation"]'::jsonb),
  '["grit","long_shot","consolation"]'::jsonb,
  'an owner of grit, long_shot and consolation charges can equip all three'
);

SELECT * FROM finish();
ROLLBACK;
