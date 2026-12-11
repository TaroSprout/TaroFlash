BEGIN;

SELECT plan(12);

SELECT tests.create_user('68686868-6868-6868-6868-686868686801'::uuid, 'grant_member_alice');
SELECT tests.create_user('68686868-6868-6868-6868-686868686802'::uuid, 'grant_member_bob');

INSERT INTO public.item_ledger (member_id, item_key, delta, occasion)
SELECT '68686868-6868-6868-6868-686868686801'::uuid, 'grit', 1, 'seed-' || g
  FROM generate_series(1, 10) g;

SELECT tests.set_claims('68686868-6868-6868-6868-686868686801'::uuid);
SET LOCAL role = 'authenticated';

SELECT is(
  public.grant_items('[{"key":"beginners_luck","occasion":"session:s1:loot:0"}]'::jsonb),
  '{"grit":10,"beginners_luck":1}'::jsonb,
  'a drop grants one charge of its key'
);

SELECT is(
  public.grant_items('[{"key":"beginners_luck","occasion":"session:s1:loot:0"}]'::jsonb),
  '{"grit":10,"beginners_luck":1}'::jsonb,
  'replaying the same occasion changes nothing'
);

SELECT is(
  public.grant_items(jsonb_build_array(
    jsonb_build_object('key', 'draw_again', 'occasion', 'session:s2:loot:0'),
    jsonb_build_object('key', 'draw_again', 'occasion', 'session:s2:loot:1')
  )),
  '{"grit":10,"beginners_luck":1,"draw_again":2}'::jsonb,
  'two drops of one key on two occasions grant two charges'
);

SELECT is(
  public.grant_items('[{"key":"grit","occasion":"session:s3:loot:0"}]'::jsonb),
  '{"grit":10,"beginners_luck":1,"draw_again":2}'::jsonb,
  'a drop of an item already at its max grants nothing'
);

SELECT is(
  public.grant_items(jsonb_build_array(
    jsonb_build_object('key', 'unknown', 'occasion', 'session:s4:loot:0'),
    jsonb_build_object('key', 'steady_hand', 'occasion', ''),
    jsonb_build_object('key', 'steady_hand'),
    jsonb_build_object('key', 'steady_hand', 'occasion', repeat('o', 129))
  )),
  '{"grit":10,"beginners_luck":1,"draw_again":2}'::jsonb,
  'an unknown key and a missing, empty or over-long occasion are skipped'
);

SET LOCAL role = 'postgres';

SELECT is(
  (SELECT count(*)::int FROM public.item_ledger
    WHERE member_id = '68686868-6868-6868-6868-686868686801'::uuid AND item_key = 'grit'),
  10,
  'the capped drop wrote no ledger row'
);

SELECT is(
  (SELECT count(*)::int FROM public.item_ledger
    WHERE member_id = '68686868-6868-6868-6868-686868686801'::uuid AND occasion LIKE 'session:%'),
  3,
  'one ledger row is written per granted drop'
);

SELECT tests.set_claims('68686868-6868-6868-6868-686868686802'::uuid);
SET LOCAL role = 'authenticated';

SELECT is(
  public.grant_items('[{"key":"beginners_luck","occasion":"session:s1:loot:0"}]'::jsonb),
  '{"beginners_luck":1}'::jsonb,
  'another member granted on the same occasion gets their own charge'
);

SELECT throws_ok(
  $$ SELECT public.grant_items('{"key":"grit"}'::jsonb) $$,
  '22023',
  NULL,
  'a non-array payload raises'
);

SELECT throws_ok(
  $$ SELECT public.grant_items((SELECT jsonb_agg(jsonb_build_object('key', 'grit', 'occasion', 'o' || g)) FROM generate_series(1, 101) g)) $$,
  '54000',
  NULL,
  'more than 100 grants raises'
);

SET LOCAL role = 'postgres';

SELECT tests.set_claims(NULL);
SET LOCAL role = 'authenticated';

SELECT throws_ok(
  $$ SELECT public.grant_items('[{"key":"grit","occasion":"session:x:loot:0"}]'::jsonb) $$,
  'P0001',
  'Not authenticated',
  'a signed-out caller raises'
);

SET LOCAL role = 'postgres';

SELECT is(
  (has_function_privilege('authenticated', 'public.grant_items(jsonb)', 'EXECUTE'),
   has_function_privilege('anon', 'public.grant_items(jsonb)', 'EXECUTE'))::text,
  '(t,f)',
  'authenticated can execute grant_items and anon cannot'
);

SELECT * FROM finish();

ROLLBACK;
