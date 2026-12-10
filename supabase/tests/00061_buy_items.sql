BEGIN;

SELECT plan(27);

SELECT tests.create_user('61616161-6161-6161-6161-616161616101'::uuid, 'shop_member_alice');
SELECT tests.create_user('61616161-6161-6161-6161-616161616102'::uuid, 'shop_member_bob');

INSERT INTO public.paperclip_ledger (member_id, amount, rule_key, occasion)
VALUES ('61616161-6161-6161-6161-616161616101'::uuid, 10, 'study.session_score', 'session:6161aaaa-6161-6161-6161-616161616101:score'),
       ('61616161-6161-6161-6161-616161616102'::uuid, 5, 'study.session_score', 'session:6161aaaa-6161-6161-6161-616161616101:score'),
       ('61616161-6161-6161-6161-616161616102'::uuid, -2, 'shop.hot_hand', 'bob-purchase-1');

INSERT INTO public.item_ledger (member_id, item_key, delta, occasion)
VALUES ('61616161-6161-6161-6161-616161616102'::uuid, 'hot_hand', 1, 'bob-purchase-1');

SELECT tests.set_claims('61616161-6161-6161-6161-616161616101'::uuid);
SET LOCAL role = 'authenticated';

SELECT is(
  public.get_owned_items(),
  '{}'::jsonb,
  'get_owned_items is empty for a member with only earned rows'
);

SELECT is(
  public.buy_items('[{"key":"redemption","occasion":"p1","cost":3}]'::jsonb),
  '{"balance":7,"owned":{"redemption":1}}'::jsonb,
  'a purchase charges the sent cost and returns the new balance and owned counts'
);

SELECT results_eq(
  $$ SELECT rule_key, occasion, amount FROM public.paperclip_ledger
      WHERE member_id = '61616161-6161-6161-6161-616161616101'::uuid AND amount < 0 $$,
  $$ VALUES ('shop.redemption'::text, 'p1'::text, -3::bigint) $$,
  'the purchase lands as one negative ledger row with its key, occasion and cost'
);

SELECT results_eq(
  $$ SELECT item_key, delta, occasion FROM public.item_ledger
      WHERE member_id = '61616161-6161-6161-6161-616161616101'::uuid $$,
  $$ VALUES ('redemption'::text, 1, 'p1'::text) $$,
  'the purchase lands as one +1 item row with its occasion'
);

SELECT is(
  public.buy_items('[{"key":"redemption","occasion":"p1","cost":3}]'::jsonb),
  '{"balance":7,"owned":{"redemption":1}}'::jsonb,
  'repeating a purchase in a later call charges nothing'
);

SELECT is(
  (SELECT count(*)::int FROM public.item_ledger WHERE member_id = '61616161-6161-6161-6161-616161616101'::uuid),
  1,
  'repeating a purchase writes no second item row'
);

SELECT is(
  public.buy_items('[{"key":"redemption","occasion":"p2","cost":1},{"key":"redemption","occasion":"p2","cost":1}]'::jsonb),
  '{"balance":6,"owned":{"redemption":2}}'::jsonb,
  'repeating a purchase inside one call charges it once'
);

SELECT is(
  (public.buy_items('[{"key":"study.session_score","occasion":"x1","cost":1},{"key":"shop.redemption","occasion":"x2","cost":1},{"key":"","occasion":"x3","cost":1},{"key":"Redemption","occasion":"x4","cost":1}]'::jsonb) ->> 'balance')::bigint,
  6::bigint,
  'a key that is not a plain item key is skipped'
);

SELECT is(
  (public.buy_items('[{"key":"redemption","occasion":"c1","cost":0},{"key":"redemption","occasion":"c2","cost":-4},{"key":"redemption","occasion":"c3","cost":1.5},{"key":"redemption","occasion":"c4","cost":"2"},{"key":"redemption","occasion":"c5"},{"key":"redemption","occasion":"c6","cost":1e30}]'::jsonb) ->> 'balance')::bigint,
  6::bigint,
  'a zero, negative, fractional, non-numeric, missing or oversized cost is skipped'
);

SELECT is(
  (public.buy_items('[{"key":"redemption","occasion":"","cost":1},{"key":"redemption","cost":1}]'::jsonb) ->> 'balance')::bigint,
  6::bigint,
  'an empty or missing occasion is skipped'
);

SELECT is(
  (SELECT count(*)::int FROM public.paperclip_ledger WHERE member_id = '61616161-6161-6161-6161-616161616101'::uuid AND amount < 0),
  2,
  'skipped purchases write no ledger rows'
);

SELECT is(
  public.buy_items('[{"key":"hot_hand","occasion":"big","cost":20}]'::jsonb),
  '{"balance":-14,"owned":{"redemption":2,"hot_hand":1}}'::jsonb,
  'an overspend is recorded and the balance goes negative'
);

SELECT is(
  public.get_owned_items(),
  '{"redemption":2,"hot_hand":1}'::jsonb,
  'get_owned_items counts only the member''s purchases, per key'
);

SELECT is(
  public.buy_items('[]'::jsonb),
  '{"balance":-14,"owned":{"redemption":2,"hot_hand":1}}'::jsonb,
  'an empty batch returns the current balance and owned counts'
);

SELECT lives_ok(
  $$ SELECT public.buy_items(
       (SELECT jsonb_agg(jsonb_build_object('key', 'redemption', 'occasion', 'bulk-' || n, 'cost', 1))
          FROM generate_series(1, 100) AS n)
     ) $$,
  'exactly 100 purchases in one call are accepted'
);

SELECT throws_ok(
  $$ SELECT public.buy_items(
       (SELECT jsonb_agg(jsonb_build_object('key', 'redemption', 'occasion', 'over-' || n, 'cost', 1))
          FROM generate_series(1, 101) AS n)
     ) $$,
  '54000',
  NULL,
  'more than 100 purchases in one call is refused'
);

SELECT throws_ok(
  $$ SELECT public.buy_items('{"key":"redemption"}'::jsonb) $$,
  '22023',
  'Purchases must be a JSON array',
  'a payload that is not an array is refused'
);

SELECT throws_ok(
  $$ INSERT INTO public.item_ledger (member_id, item_key, delta, occasion)
     VALUES ('61616161-6161-6161-6161-616161616101'::uuid, 'redemption', 1, 'direct-1') $$,
  '42501',
  NULL,
  'a member cannot write item rows directly'
);

SELECT is(
  (SELECT count(*)::int FROM public.item_ledger WHERE member_id = '61616161-6161-6161-6161-616161616102'::uuid),
  0,
  'a member cannot read another member''s item rows'
);

SELECT tests.set_claims('61616161-6161-6161-6161-616161616102'::uuid);
SET LOCAL role = 'authenticated';

SELECT is(
  public.get_owned_items(),
  '{"hot_hand":1}'::jsonb,
  'another member sees only their own owned items'
);

SELECT is(
  public.buy_items('[{"key":"redemption","occasion":"p1","cost":1}]'::jsonb),
  '{"balance":2,"owned":{"redemption":1,"hot_hand":1}}'::jsonb,
  'another member can buy with the same occasion and sees only their own balance'
);

SELECT is(
  public.buy_items(jsonb_build_array(
    jsonb_build_object('key', repeat('a', 65), 'occasion', 'long-key-1', 'cost', 1),
    jsonb_build_object('key', 'redemption', 'occasion', repeat('o', 129), 'cost', 1)
  )),
  '{"balance":2,"owned":{"redemption":1,"hot_hand":1}}'::jsonb,
  'a purchase with a key over 64 or an occasion over 128 characters is skipped'
);

SET LOCAL role = 'postgres';

SELECT tests.set_claims('61616161-6161-6161-6161-616161616102'::uuid);
SET LOCAL role = 'authenticated';

SET LOCAL role = 'anon';

SELECT throws_ok(
  $$ SELECT public.buy_items('[]'::jsonb) $$,
  '42501',
  NULL,
  'anon cannot call buy_items'
);

SET LOCAL role = 'postgres';

SELECT is(
  (has_function_privilege('authenticated', 'public.buy_items(jsonb)', 'EXECUTE'),
   has_function_privilege('anon', 'public.buy_items(jsonb)', 'EXECUTE'),
   has_function_privilege('authenticated', 'public.get_owned_items()', 'EXECUTE'),
   has_function_privilege('anon', 'public.get_owned_items()', 'EXECUTE'))::text,
  '(t,f,t,f)',
  'authenticated can execute both functions and anon neither'
);

INSERT INTO public.paperclip_ledger (member_id, amount, rule_key, occasion)
VALUES ('61616161-6161-6161-6161-616161616101'::uuid, -5, 'study.penalty', 'penalty-1');

SELECT tests.set_claims('61616161-6161-6161-6161-616161616101'::uuid);
SET LOCAL role = 'authenticated';

SELECT is(
  public.get_owned_items(),
  '{"redemption":102,"hot_hand":1}'::jsonb,
  'a negative non-shop ledger row does not count as owned'
);

SET LOCAL role = 'postgres';

INSERT INTO public.item_ledger (member_id, item_key, delta, occasion)
VALUES ('61616161-6161-6161-6161-616161616101'::uuid, 'redemption', -1, 'use-1'),
       ('61616161-6161-6161-6161-616161616101'::uuid, 'hot_hand', -1, 'use-2');

SELECT tests.set_claims('61616161-6161-6161-6161-616161616101'::uuid);
SET LOCAL role = 'authenticated';

SELECT is(
  public.get_owned_items(),
  '{"redemption":101}'::jsonb,
  'a -1 item row lowers the held count and a held count of zero drops the key'
);

SET LOCAL role = 'postgres';

SELECT tests.create_user('61616161-6161-6161-6161-616161616103'::uuid, 'shop_member_carol');

INSERT INTO public.paperclip_ledger (member_id, amount, rule_key, occasion)
VALUES ('61616161-6161-6161-6161-616161616103'::uuid, 60, 'study.session_score', 'session:6161cccc-6161-6161-6161-616161616103:score');

SELECT tests.set_claims('61616161-6161-6161-6161-616161616103'::uuid);
SET LOCAL role = 'authenticated';

SELECT is(
  public.buy_items('[{"key":"grit","occasion":"h1","cost":15},{"key":"long_shot","occasion":"h2","cost":20},{"key":"consolation","occasion":"h3","cost":20}]'::jsonb),
  '{"balance":5,"owned":{"grit":1,"long_shot":1,"consolation":1}}'::jsonb,
  'grit, long_shot and consolation are power-ups the shop sells'
);

SELECT * FROM finish();
ROLLBACK;
