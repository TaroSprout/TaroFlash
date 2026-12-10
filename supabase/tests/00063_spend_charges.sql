BEGIN;

SELECT plan(27);

SELECT tests.create_user('63636363-6363-6363-6363-636363636301'::uuid, 'spend_member_alice');
SELECT tests.create_user('63636363-6363-6363-6363-636363636302'::uuid, 'spend_member_bob');

INSERT INTO public.item_ledger (member_id, item_key, delta, occasion)
SELECT m.member_id, k.item_key, 1, 'seed'
  FROM (VALUES ('63636363-6363-6363-6363-636363636301'::uuid), ('63636363-6363-6363-6363-636363636302'::uuid)) AS m(member_id)
 CROSS JOIN (VALUES ('beginners_luck'), ('steady_hand')) AS k(item_key);

SELECT tests.set_claims('63636363-6363-6363-6363-636363636301'::uuid);
SET LOCAL role = 'authenticated';

SELECT is(
  public.set_loadout('["beginners_luck","steady_hand"]'::jsonb),
  '["beginners_luck","steady_hand"]'::jsonb,
  'both seeded power-ups are equipped before spending'
);

SELECT is(
  public.spend_charges('[{"key":"beginners_luck","occasion":"session:s1:spend"}]'::jsonb),
  '{"owned":{"steady_hand":1},"loadout":["steady_hand"]}'::jsonb,
  'spending the only beginners_luck charge drops it from the owned map and leaves steady_hand'
);

SELECT is(
  (SELECT keys FROM public.loadouts WHERE member_id = '63636363-6363-6363-6363-636363636301'::uuid),
  ARRAY['steady_hand'],
  'the spent-out key leaves the saved loadout'
);

SELECT is(
  public.set_loadout('["beginners_luck"]'::jsonb),
  '["steady_hand"]'::jsonb,
  're-equipping a power-up with no charges is refused'
);

SELECT is(
  public.spend_charges('[{"key":"beginners_luck","occasion":"session:s1:spend"}]'::jsonb),
  '{"owned":{"steady_hand":1},"loadout":["steady_hand"]}'::jsonb,
  'replaying the same occasion changes nothing'
);

SELECT is(
  public.spend_charges('[{"key":"beginners_luck","occasion":"session:s2:spend"}]'::jsonb),
  '{"owned":{"steady_hand":1},"loadout":["steady_hand"]}'::jsonb,
  'spending at zero charges changes nothing'
);

SELECT is(
  (SELECT count(*)::int FROM public.item_ledger
    WHERE member_id = '63636363-6363-6363-6363-636363636301'::uuid AND item_key = 'beginners_luck' AND delta = -1),
  1,
  'only the first spend wrote a row, so the count never goes negative'
);

SELECT is(
  public.spend_charges(jsonb_build_array(
    jsonb_build_object('key', 'unknown', 'occasion', 'session:s3:spend'),
    jsonb_build_object('key', 'steady_hand', 'occasion', ''),
    jsonb_build_object('key', 'steady_hand', 'occasion', repeat('o', 129))
  )),
  '{"owned":{"steady_hand":1},"loadout":["steady_hand"]}'::jsonb,
  'an unknown key and an empty or over-long occasion are ignored'
);

SET LOCAL role = 'postgres';

INSERT INTO public.item_ledger (member_id, item_key, delta, occasion)
VALUES ('63636363-6363-6363-6363-636363636301'::uuid, 'steady_hand', 1, 'bought-1');

SELECT tests.set_claims('63636363-6363-6363-6363-636363636301'::uuid);
SET LOCAL role = 'authenticated';

SELECT is(
  public.spend_charges(jsonb_build_array(
    jsonb_build_object('key', 'steady_hand', 'occasion', 'session:s4:spend'),
    jsonb_build_object('key', 'steady_hand', 'occasion', 'session:s5:spend')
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
  public.set_loadout('["beginners_luck"]'::jsonb),
  '["beginners_luck"]'::jsonb,
  'bob equips beginners_luck'
);

SELECT is(
  public.spend_charges(jsonb_build_array(
    jsonb_build_object('key', 'beginners_luck', 'occasion', 'session:b1:spend'),
    jsonb_build_object('key', 'beginners_luck', 'occasion', 'session:b2:spend')
  )),
  '{"owned":{"steady_hand":1},"loadout":[]}'::jsonb,
  'two sessions spending a single charge in one batch spend it once'
);

SELECT is(
  (SELECT count(*)::int FROM public.item_ledger
    WHERE member_id = '63636363-6363-6363-6363-636363636302'::uuid AND item_key = 'beginners_luck' AND delta = -1),
  1,
  'exactly one spend row is written for the single charge'
);

SET LOCAL role = 'postgres';

SELECT tests.create_user('63636363-6363-6363-6363-636363636304'::uuid, 'spend_member_dave');

INSERT INTO public.item_ledger (member_id, item_key, delta, occasion)
VALUES ('63636363-6363-6363-6363-636363636304'::uuid, 'beginners_luck', 1, 'seed'),
       ('63636363-6363-6363-6363-636363636304'::uuid, 'steady_hand', 1, 'seed');

SELECT tests.set_claims('63636363-6363-6363-6363-636363636304'::uuid);
SET LOCAL role = 'authenticated';

SELECT is(
  public.spend_charges('[{"key":"beginners_luck","occasion":"session:d1:spend"}]'::jsonb),
  '{"owned":{"steady_hand":1},"loadout":[]}'::jsonb,
  'a member with no saved loadout gets an empty loadout back'
);

SET LOCAL role = 'postgres';

SELECT tests.set_claims('63636363-6363-6363-6363-636363636302'::uuid);
SET LOCAL role = 'authenticated';

SELECT throws_ok(
  $$ SELECT public.spend_charges('{"key":"beginners_luck"}'::jsonb) $$,
  '22023',
  NULL,
  'a non-array payload raises'
);

SELECT throws_ok(
  $$ SELECT public.spend_charges((SELECT jsonb_agg(jsonb_build_object('key', 'beginners_luck', 'occasion', 'o' || g)) FROM generate_series(1, 101) g)) $$,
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
VALUES ('63636363-6363-6363-6363-636363636303'::uuid, 'beginners_luck', 1, 'seed');

SELECT tests.set_claims('63636363-6363-6363-6363-636363636303'::uuid);
SET LOCAL role = 'authenticated';

SELECT public.set_loadout('["beginners_luck"]'::jsonb);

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

INSERT INTO public.item_ledger (member_id, item_key, delta, occasion)
VALUES ('63636363-6363-6363-6363-636363636305'::uuid, 'draw_again', 1, 'seed'),
       ('63636363-6363-6363-6363-636363636305'::uuid, 'draw_again', 1, 'seed-2');

SELECT tests.set_claims('63636363-6363-6363-6363-636363636305'::uuid);
SET LOCAL role = 'authenticated';

SELECT is(
  public.spend_charges('[{"key":"draw_again","occasion":"session:e1:play:0:0"}]'::jsonb),
  '{"owned":{"draw_again":1},"loadout":[]}'::jsonb,
  'a Draw Again charge is spent'
);

SELECT is(
  public.spend_charges(jsonb_build_array(
    jsonb_build_object('key', 'draw_again', 'occasion', 'session:e1:play:1:0'),
    jsonb_build_object('key', 'draw_again', 'occasion', 'session:e1:play:1:0')
  )),
  '{"owned":{},"loadout":[]}'::jsonb,
  'two Draw Again spends on one occasion land once'
);

SET LOCAL role = 'postgres';

SELECT is(
  (SELECT count(*)::int FROM public.item_ledger
    WHERE member_id = '63636363-6363-6363-6363-636363636305'::uuid AND item_key = 'draw_again' AND delta = -1),
  2,
  'one spend row is written per Draw Again occasion'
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

SELECT tests.create_user('63636363-6363-6363-6363-636363636307'::uuid, 'spend_member_grace');

INSERT INTO public.item_ledger (member_id, item_key, delta, occasion)
VALUES ('63636363-6363-6363-6363-636363636307'::uuid, 'redemption', 1, 'seed');

SELECT tests.set_claims('63636363-6363-6363-6363-636363636307'::uuid);
SET LOCAL role = 'authenticated';

SELECT is(
  public.set_loadout('["redemption"]'::jsonb),
  '["redemption"]'::jsonb,
  'grace equips redemption'
);

SELECT is(
  public.spend_charges('[{"key":"redemption","occasion":"session:g1:spend"}]'::jsonb),
  '{"owned":{},"loadout":[]}'::jsonb,
  'spending the last redemption charge drops it from the loadout'
);

SET LOCAL role = 'postgres';

SELECT tests.create_user('63636363-6363-6363-6363-636363636308'::uuid, 'spend_member_henry');

INSERT INTO public.item_ledger (member_id, item_key, delta, occasion)
VALUES ('63636363-6363-6363-6363-636363636308'::uuid, 'consolation', 1, 'seed'),
       ('63636363-6363-6363-6363-636363636308'::uuid, 'grit', 1, 'seed'),
       ('63636363-6363-6363-6363-636363636308'::uuid, 'long_shot', 1, 'seed');

SELECT tests.set_claims('63636363-6363-6363-6363-636363636308'::uuid);
SET LOCAL role = 'authenticated';

SELECT is(
  public.set_loadout('["consolation","grit","long_shot"]'::jsonb),
  '["consolation","grit","long_shot"]'::jsonb,
  'henry equips consolation, grit and long_shot'
);

SELECT is(
  public.spend_charges(jsonb_build_array(
    jsonb_build_object('key', 'consolation', 'occasion', 'session:h1:spend'),
    jsonb_build_object('key', 'grit', 'occasion', 'session:h1:spend'),
    jsonb_build_object('key', 'long_shot', 'occasion', 'session:h1:spend')
  )),
  '{"owned":{},"loadout":[]}'::jsonb,
  'spending the last consolation, grit and long_shot charges drops them from the loadout'
);

SET LOCAL role = 'postgres';

SELECT * FROM finish();
ROLLBACK;
