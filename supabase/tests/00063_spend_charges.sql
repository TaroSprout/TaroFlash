BEGIN;

SELECT plan(24);

UPDATE public.capabilities SET state = 'on' WHERE key = 'session_rewards';

SELECT tests.create_user('63636363-6363-6363-6363-636363636301'::uuid, 'spend_member_alice');
SELECT tests.create_user('63636363-6363-6363-6363-636363636302'::uuid, 'spend_member_bob');

INSERT INTO public.item_ledger (member_id, item_key, delta, occasion)
SELECT m.member_id, k.item_key, 1, 'seed'
  FROM (VALUES ('63636363-6363-6363-6363-636363636301'::uuid), ('63636363-6363-6363-6363-636363636302'::uuid)) AS m(member_id)
 CROSS JOIN (VALUES ('new_card'), ('long_held')) AS k(item_key);

SELECT tests.set_claims('63636363-6363-6363-6363-636363636301'::uuid);
SET LOCAL role = 'authenticated';

SELECT is(
  public.set_loadout('["new_card","long_held"]'::jsonb),
  '["new_card","long_held"]'::jsonb,
  'both seeded power-ups are equipped before spending'
);

SELECT is(
  public.spend_charges('[{"key":"new_card","occasion":"session:s1:spend"}]'::jsonb),
  '{"owned":{"long_held":1},"loadout":["long_held"]}'::jsonb,
  'spending the only new_card charge drops it from the owned map and leaves long_held'
);

SELECT is(
  (SELECT keys FROM public.loadouts WHERE member_id = '63636363-6363-6363-6363-636363636301'::uuid),
  ARRAY['long_held'],
  'the spent-out key leaves the saved loadout'
);

SELECT is(
  public.set_loadout('["new_card"]'::jsonb),
  '["long_held"]'::jsonb,
  're-equipping a power-up with no charges is refused'
);

SELECT is(
  public.spend_charges('[{"key":"new_card","occasion":"session:s1:spend"}]'::jsonb),
  '{"owned":{"long_held":1},"loadout":["long_held"]}'::jsonb,
  'replaying the same occasion changes nothing'
);

SELECT is(
  public.spend_charges('[{"key":"new_card","occasion":"session:s2:spend"}]'::jsonb),
  '{"owned":{"long_held":1},"loadout":["long_held"]}'::jsonb,
  'spending at zero charges changes nothing'
);

SELECT is(
  (SELECT count(*)::int FROM public.item_ledger
    WHERE member_id = '63636363-6363-6363-6363-636363636301'::uuid AND item_key = 'new_card' AND delta = -1),
  1,
  'only the first spend wrote a row, so the count never goes negative'
);

SELECT is(
  public.spend_charges(jsonb_build_array(
    jsonb_build_object('key', 'redemption', 'occasion', 'session:s3:spend'),
    jsonb_build_object('key', 'unknown', 'occasion', 'session:s3:spend'),
    jsonb_build_object('key', 'long_held', 'occasion', ''),
    jsonb_build_object('key', 'long_held', 'occasion', repeat('o', 129))
  )),
  '{"owned":{"long_held":1},"loadout":["long_held"]}'::jsonb,
  'a non-power-up key, an unknown key and an empty or over-long occasion are ignored'
);

SET LOCAL role = 'postgres';

INSERT INTO public.item_ledger (member_id, item_key, delta, occasion)
VALUES ('63636363-6363-6363-6363-636363636301'::uuid, 'long_held', 1, 'bought-1');

SELECT tests.set_claims('63636363-6363-6363-6363-636363636301'::uuid);
SET LOCAL role = 'authenticated';

SELECT is(
  public.spend_charges(jsonb_build_array(
    jsonb_build_object('key', 'long_held', 'occasion', 'session:s4:spend'),
    jsonb_build_object('key', 'long_held', 'occasion', 'session:s5:spend')
  )),
  '{"owned":{},"loadout":[]}'::jsonb,
  'two charges spent by two sessions in one batch leave none'
);

SELECT is(
  (SELECT keys FROM public.loadouts WHERE member_id = '63636363-6363-6363-6363-636363636301'::uuid),
  '{}'::text[],
  'the loadout empties once its last key runs out'
);

SELECT tests.set_claims('63636363-6363-6363-6363-636363636302'::uuid);

SELECT is(
  public.set_loadout('["new_card"]'::jsonb),
  '["new_card"]'::jsonb,
  'bob equips new_card'
);

SELECT is(
  public.spend_charges(jsonb_build_array(
    jsonb_build_object('key', 'new_card', 'occasion', 'session:b1:spend'),
    jsonb_build_object('key', 'new_card', 'occasion', 'session:b2:spend')
  )),
  '{"owned":{"long_held":1},"loadout":[]}'::jsonb,
  'two sessions spending a single charge in one batch spend it once'
);

SELECT is(
  (SELECT count(*)::int FROM public.item_ledger
    WHERE member_id = '63636363-6363-6363-6363-636363636302'::uuid AND item_key = 'new_card' AND delta = -1),
  1,
  'exactly one spend row is written for the single charge'
);

SET LOCAL role = 'postgres';

SELECT tests.create_user('63636363-6363-6363-6363-636363636304'::uuid, 'spend_member_dave');

INSERT INTO public.item_ledger (member_id, item_key, delta, occasion)
VALUES ('63636363-6363-6363-6363-636363636304'::uuid, 'new_card', 1, 'seed'),
       ('63636363-6363-6363-6363-636363636304'::uuid, 'long_held', 1, 'seed');

SELECT tests.set_claims('63636363-6363-6363-6363-636363636304'::uuid);
SET LOCAL role = 'authenticated';

SELECT is(
  public.spend_charges('[{"key":"new_card","occasion":"session:d1:spend"}]'::jsonb),
  '{"owned":{"long_held":1},"loadout":[]}'::jsonb,
  'a member with no saved loadout gets an empty loadout back'
);

SET LOCAL role = 'postgres';
UPDATE public.capabilities SET state = 'off' WHERE key = 'session_rewards';

SELECT tests.set_claims('63636363-6363-6363-6363-636363636302'::uuid);
SET LOCAL role = 'authenticated';

SELECT is(
  public.spend_charges('[{"key":"long_held","occasion":"session:b3:spend"}]'::jsonb),
  '{"owned":{"long_held":1},"loadout":[]}'::jsonb,
  'spends are skipped while session_rewards is not live for the member'
);

SELECT throws_ok(
  $$ SELECT public.spend_charges('{"key":"new_card"}'::jsonb) $$,
  '22023',
  NULL,
  'a non-array payload raises'
);

SELECT throws_ok(
  $$ SELECT public.spend_charges((SELECT jsonb_agg(jsonb_build_object('key', 'new_card', 'occasion', 'o' || g)) FROM generate_series(1, 101) g)) $$,
  '54000',
  NULL,
  'more than 100 spends raises'
);

SET LOCAL role = 'postgres';

SELECT is(
  (has_function_privilege('authenticated', 'public.spend_charges(jsonb)', 'EXECUTE'),
   has_function_privilege('anon', 'public.spend_charges(jsonb)', 'EXECUTE'))::text,
  '(t,f)',
  'authenticated can execute spend_charges and anon cannot'
);

SELECT tests.create_user('63636363-6363-6363-6363-636363636303'::uuid, 'spend_member_carol');

INSERT INTO public.item_ledger (member_id, item_key, delta, occasion)
VALUES ('63636363-6363-6363-6363-636363636303'::uuid, 'new_card', 1, 'seed');

SELECT tests.set_claims('63636363-6363-6363-6363-636363636303'::uuid);
SET LOCAL role = 'authenticated';

SELECT public.set_loadout('["new_card"]'::jsonb);

SET LOCAL role = 'postgres';

SELECT is(
  (SELECT count(*)::int
     FROM pg_locks l
    CROSS JOIN LATERAL (SELECT hashtext('63636363-6363-6363-6363-636363636303')::bigint AS k) h
    WHERE l.locktype = 'advisory'
      AND l.pid = pg_backend_pid()
      AND l.granted
      AND l.objsubid = 1
      AND l.classid = ((h.k >> 32) & 4294967295)::oid
      AND l.objid = (h.k & 4294967295)::oid),
  1,
  'set_loadout takes the same per-member lock as spend_charges before it writes'
);

SELECT tests.create_user('63636363-6363-6363-6363-636363636305'::uuid, 'spend_member_erin');

UPDATE public.capabilities SET state = 'on' WHERE key = 'session_rewards';

INSERT INTO public.item_ledger (member_id, item_key, delta, occasion)
VALUES ('63636363-6363-6363-6363-636363636305'::uuid, 'reshuffle', 1, 'seed'),
       ('63636363-6363-6363-6363-636363636305'::uuid, 'reshuffle', 1, 'seed-2');

SELECT tests.set_claims('63636363-6363-6363-6363-636363636305'::uuid);
SET LOCAL role = 'authenticated';

SELECT is(
  public.spend_charges('[{"key":"reshuffle","occasion":"session:e1:play:0:0"}]'::jsonb),
  '{"owned":{"reshuffle":1},"loadout":[]}'::jsonb,
  'a reshuffle charge is spent'
);

SELECT is(
  public.spend_charges(jsonb_build_array(
    jsonb_build_object('key', 'reshuffle', 'occasion', 'session:e1:play:1:0'),
    jsonb_build_object('key', 'reshuffle', 'occasion', 'session:e1:play:1:0')
  )),
  '{"owned":{},"loadout":[]}'::jsonb,
  'two reshuffle spends on one occasion land once'
);

SET LOCAL role = 'postgres';

SELECT is(
  (SELECT count(*)::int FROM public.item_ledger
    WHERE member_id = '63636363-6363-6363-6363-636363636305'::uuid AND item_key = 'reshuffle' AND delta = -1),
  2,
  'one spend row is written per reshuffle occasion'
);

SELECT tests.create_user('63636363-6363-6363-6363-636363636306'::uuid, 'spend_member_frank');

INSERT INTO public.item_ledger (member_id, item_key, delta, occasion)
VALUES ('63636363-6363-6363-6363-636363636306'::uuid, 'hot_hand', 1, 'seed'),
       ('63636363-6363-6363-6363-636363636306'::uuid, 'hot_hand', 1, 'seed-2');

SELECT tests.set_claims('63636363-6363-6363-6363-636363636306'::uuid);
SET LOCAL role = 'authenticated';

SELECT is(
  public.set_loadout('["hot_hand"]'::jsonb),
  '["hot_hand"]'::jsonb,
  'frank equips hot_hand'
);

SELECT is(
  public.spend_charges('[{"key":"hot_hand","occasion":"session:f1:spend"}]'::jsonb),
  '{"owned":{"hot_hand":1},"loadout":["hot_hand"]}'::jsonb,
  'spending a hot_hand charge leaves one and keeps it equipped'
);

SET LOCAL role = 'postgres';

SELECT * FROM finish();
ROLLBACK;
