BEGIN;

SELECT plan(21);

UPDATE public.capabilities SET state = 'on' WHERE key = 'session_rewards';

SELECT tests.create_user('61616161-6161-6161-6161-616161616101'::uuid, 'shop_member_alice');
SELECT tests.create_user('61616161-6161-6161-6161-616161616102'::uuid, 'shop_member_bob');

INSERT INTO public.paperclip_ledger (member_id, amount, rule_key, occasion)
VALUES ('61616161-6161-6161-6161-616161616101'::uuid, 10, 'study.pass_clip', 'session:s1:passes:5'),
       ('61616161-6161-6161-6161-616161616102'::uuid, 5, 'study.pass_clip', 'session:s1:passes:5'),
       ('61616161-6161-6161-6161-616161616102'::uuid, -2, 'shop.ascendant', 'bob-purchase-1');

SELECT tests.set_claims('61616161-6161-6161-6161-616161616101'::uuid);
SET LOCAL role = 'authenticated';

SELECT is(
  public.get_owned_items(),
  '{}'::jsonb,
  'get_owned_items is empty for a member with only earned rows'
);

SELECT is(
  public.buy_items('[{"key":"shop.reprieve","occasion":"p1","cost":3}]'::jsonb),
  '{"balance":7,"owned":{"shop.reprieve":1}}'::jsonb,
  'a purchase charges the sent cost and returns the new balance and owned counts'
);

SELECT results_eq(
  $$ SELECT rule_key, occasion, amount FROM public.paperclip_ledger
      WHERE member_id = '61616161-6161-6161-6161-616161616101'::uuid AND amount < 0 $$,
  $$ VALUES ('shop.reprieve'::text, 'p1'::text, -3::bigint) $$,
  'the purchase lands as one negative ledger row with its key, occasion and cost'
);

SELECT is(
  public.buy_items('[{"key":"shop.reprieve","occasion":"p1","cost":3}]'::jsonb),
  '{"balance":7,"owned":{"shop.reprieve":1}}'::jsonb,
  'repeating a purchase in a later call charges nothing'
);

SELECT is(
  public.buy_items('[{"key":"shop.reprieve","occasion":"p2","cost":1},{"key":"shop.reprieve","occasion":"p2","cost":1}]'::jsonb),
  '{"balance":6,"owned":{"shop.reprieve":2}}'::jsonb,
  'repeating a purchase inside one call charges it once'
);

SELECT is(
  (public.buy_items('[{"key":"study.pass_clip","occasion":"x1","cost":1},{"key":"reprieve","occasion":"x2","cost":1},{"key":"shop.","occasion":"x3","cost":1}]'::jsonb) ->> 'balance')::bigint,
  6::bigint,
  'a key outside the shop. namespace is skipped'
);

SELECT is(
  (public.buy_items('[{"key":"shop.reprieve","occasion":"c1","cost":0},{"key":"shop.reprieve","occasion":"c2","cost":-4},{"key":"shop.reprieve","occasion":"c3","cost":1.5},{"key":"shop.reprieve","occasion":"c4","cost":"2"},{"key":"shop.reprieve","occasion":"c5"},{"key":"shop.reprieve","occasion":"c6","cost":1e30}]'::jsonb) ->> 'balance')::bigint,
  6::bigint,
  'a zero, negative, fractional, non-numeric, missing or oversized cost is skipped'
);

SELECT is(
  (public.buy_items('[{"key":"shop.reprieve","occasion":"","cost":1},{"key":"shop.reprieve","cost":1}]'::jsonb) ->> 'balance')::bigint,
  6::bigint,
  'an empty or missing occasion is skipped'
);

SELECT is(
  (SELECT count(*)::int FROM public.paperclip_ledger WHERE member_id = '61616161-6161-6161-6161-616161616101'::uuid AND amount < 0),
  2,
  'skipped purchases write no ledger rows'
);

SELECT is(
  public.buy_items('[{"key":"shop.ascendant","occasion":"big","cost":20}]'::jsonb),
  '{"balance":-14,"owned":{"shop.reprieve":2,"shop.ascendant":1}}'::jsonb,
  'an overspend is recorded and the balance goes negative'
);

SELECT is(
  public.get_owned_items(),
  '{"shop.reprieve":2,"shop.ascendant":1}'::jsonb,
  'get_owned_items counts only the member''s purchases, per key'
);

SELECT is(
  public.buy_items('[]'::jsonb),
  '{"balance":-14,"owned":{"shop.reprieve":2,"shop.ascendant":1}}'::jsonb,
  'an empty batch returns the current balance and owned counts'
);

SELECT lives_ok(
  $$ SELECT public.buy_items(
       (SELECT jsonb_agg(jsonb_build_object('key', 'shop.reprieve', 'occasion', 'bulk-' || n, 'cost', 1))
          FROM generate_series(1, 100) AS n)
     ) $$,
  'exactly 100 purchases in one call are accepted'
);

SELECT throws_ok(
  $$ SELECT public.buy_items(
       (SELECT jsonb_agg(jsonb_build_object('key', 'shop.reprieve', 'occasion', 'over-' || n, 'cost', 1))
          FROM generate_series(1, 101) AS n)
     ) $$,
  '54000',
  NULL,
  'more than 100 purchases in one call is refused'
);

SELECT throws_ok(
  $$ SELECT public.buy_items('{"key":"shop.reprieve"}'::jsonb) $$,
  '22023',
  'Purchases must be a JSON array',
  'a payload that is not an array is refused'
);

SELECT tests.set_claims('61616161-6161-6161-6161-616161616102'::uuid);
SET LOCAL role = 'authenticated';

SELECT is(
  public.get_owned_items(),
  '{"shop.ascendant":1}'::jsonb,
  'another member sees only their own owned items'
);

SELECT is(
  public.buy_items('[{"key":"shop.reprieve","occasion":"p1","cost":1}]'::jsonb),
  '{"balance":2,"owned":{"shop.reprieve":1,"shop.ascendant":1}}'::jsonb,
  'another member can buy with the same occasion and sees only their own balance'
);

SET LOCAL role = 'postgres';
UPDATE public.capabilities SET state = 'off' WHERE key = 'session_rewards';

SELECT tests.set_claims('61616161-6161-6161-6161-616161616102'::uuid);
SET LOCAL role = 'authenticated';

SELECT is(
  public.buy_items('[{"key":"shop.reprieve","occasion":"off-1","cost":1}]'::jsonb),
  '{"balance":2,"owned":{"shop.reprieve":1,"shop.ascendant":1}}'::jsonb,
  'purchases are skipped while session_rewards is not live for the member'
);

SELECT is(
  (SELECT count(*)::int FROM public.paperclip_ledger WHERE member_id = '61616161-6161-6161-6161-616161616102'::uuid),
  3,
  'skipped purchases write no ledger rows while the capability is off'
);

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

SELECT * FROM finish();
ROLLBACK;
