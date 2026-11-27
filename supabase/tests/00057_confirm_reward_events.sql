
BEGIN;

SELECT plan(64);

SELECT tests.create_user('57575757-5757-5757-5757-575757575701'::uuid, 'confirm_events_alice');
SELECT tests.create_user('57575757-5757-5757-5757-575757575702'::uuid, 'confirm_events_bob');
SELECT tests.create_user('57575757-5757-5757-5757-575757575703'::uuid, 'confirm_events_pending');
SELECT tests.create_user('57575757-5757-5757-5757-575757575704'::uuid, 'confirm_events_legacy');

SELECT tests.create_user('57575757-5757-5757-5757-575757575705'::uuid, 'confirm_events_flag');
SELECT tests.create_user('57575757-5757-5757-5757-575757575706'::uuid, 'confirm_events_admin');
SELECT tests.create_user('57575757-5757-5757-5757-575757575707'::uuid, 'confirm_events_batch');

UPDATE public.members SET role = 'admin' WHERE id = '57575757-5757-5757-5757-575757575706';

UPDATE public.members
   SET delete_at = now() + interval '30 days'
 WHERE id = '57575757-5757-5757-5757-575757575703';

SELECT is(
  public.commit_reward_events(
    '57575757-5757-5757-5757-575757575701'::uuid,
    '[{"id":"e5700000-0000-0000-0000-000000000001","type":"card.rated","occurred_at":"2026-01-01T00:00:00Z","payload":{"card_id":"c1","session_id":"s1","rating":3,"difficulty":5}}]'::jsonb,
    '{"e5700000-0000-0000-0000-000000000001":["session:s1"]}'::jsonb,
    '[{"event_id":"e5700000-0000-0000-0000-000000000001","rule_key":"study.card_passed","occasion":"session:s1:card:c1","amount":200}]'::jsonb
  ),
  '{"events":{"e5700000-0000-0000-0000-000000000001":{"outcome":"recorded","payouts":[{"event_id":"e5700000-0000-0000-0000-000000000001","rule_key":"study.card_passed","occasion":"session:s1:card:c1","amount":200,"before":0}]}},"balance":0,"remainder":200}'::jsonb,
  'a first commit records the event, pays it, and returns its outcome with the balance and remainder'
);

SELECT is(
  (SELECT buckets FROM public.reward_events WHERE id = 'e5700000-0000-0000-0000-000000000001'),
  ARRAY['session:s1'],
  'the commit stores the buckets named in the bucket map against the event'
);

SELECT is(
  public.commit_reward_events(
    '57575757-5757-5757-5757-575757575701'::uuid,
    '[{"id":"e5700000-0000-0000-0000-000000000001","type":"card.rated","occurred_at":"2026-01-01T00:00:00Z","payload":{"card_id":"c1","session_id":"s1","rating":3,"difficulty":5}}]'::jsonb,
    '{"e5700000-0000-0000-0000-000000000001":["session:s1"]}'::jsonb,
    '[{"event_id":"e5700000-0000-0000-0000-000000000001","rule_key":"study.card_passed","occasion":"session:s1:card:c1","amount":200}]'::jsonb
  ),
  '{"events":{"e5700000-0000-0000-0000-000000000001":{"outcome":"duplicate","payouts":[{"event_id":"e5700000-0000-0000-0000-000000000001","rule_key":"study.card_passed","occasion":"session:s1:card:c1","amount":200,"before":0}]}},"balance":0,"remainder":200}'::jsonb,
  'a resent event id is not recorded again and returns its original payouts'
);

SELECT is(
  (SELECT count(*)::int FROM public.reward_events WHERE member_id = '57575757-5757-5757-5757-575757575701'),
  1,
  'the resent event leaves a single reward_events row'
);

SELECT is(
  (SELECT count(*)::int FROM public.paperclip_ledger WHERE member_id = '57575757-5757-5757-5757-575757575701'),
  1,
  'the resent event leaves a single ledger row'
);

SELECT is(
  (public.commit_reward_events(
    '57575757-5757-5757-5757-575757575701'::uuid,
    '[{"id":"e5700000-0000-0000-0000-000000000002","type":"card.rated","occurred_at":"2026-01-01T00:00:01Z","payload":{"card_id":"c1","session_id":"s1","rating":3,"difficulty":5}}]'::jsonb,
    '{"e5700000-0000-0000-0000-000000000002":["session:s1"]}'::jsonb,
    '[{"event_id":"e5700000-0000-0000-0000-000000000002","rule_key":"study.card_passed","occasion":"session:s1:card:c1","amount":200}]'::jsonb
  ) ->> 'remainder')::int,
  200,
  'a second event repeating a paid grant does not raise the remainder'
);

SELECT is(
  (SELECT count(*)::int FROM public.paperclip_ledger WHERE member_id = '57575757-5757-5757-5757-575757575701'),
  1,
  'a repeated (rule_key, occasion) grant pays once'
);

SELECT throws_ok(
  $$ SELECT public.commit_reward_events(
       '57575757-5757-5757-5757-575757575703'::uuid,
       '[{"id":"e5700000-0000-0000-0000-000000000003","type":"session.finished","occurred_at":"2026-01-01T00:00:00Z","payload":{"session_id":"s3"}}]'::jsonb,
       '{"e5700000-0000-0000-0000-000000000003":["session:s3"]}'::jsonb,
       '[]'::jsonb
     ) $$,
  'RW001',
  NULL,
  'a pending-deletion member is refused with RW001'
);

SELECT throws_ok(
  $$ SELECT public.commit_reward_events(
       '57575757-5757-5757-5757-5757575757ff'::uuid,
       '[]'::jsonb,
       '{}'::jsonb,
       '[]'::jsonb
     ) $$,
  'RW001',
  NULL,
  'an unknown member is refused with RW001'
);

SELECT throws_ok(
  $$ SELECT public.commit_reward_events(
       '57575757-5757-5757-5757-575757575702'::uuid,
       (SELECT jsonb_agg(jsonb_build_object(
          'id', gen_random_uuid(), 'type', 'session.finished', 'occurred_at', now(),
          'payload', jsonb_build_object('session_id', 'cap')))
          FROM generate_series(1, 101)),
       '{}'::jsonb,
       '[]'::jsonb
     ) $$,
  '54000',
  NULL,
  'more than 100 events in one call is rejected'
);

SELECT is_empty(
  $$ SELECT 1 FROM public.reward_events WHERE member_id = '57575757-5757-5757-5757-575757575702' $$,
  'a rejected oversized call records nothing'
);

SELECT lives_ok(
  $$ WITH ev AS (SELECT gen_random_uuid() AS id FROM generate_series(1, 100))
     SELECT public.commit_reward_events(
       '57575757-5757-5757-5757-575757575702'::uuid,
       (SELECT jsonb_agg(jsonb_build_object(
          'id', ev.id, 'type', 'session.finished', 'occurred_at', now(),
          'payload', jsonb_build_object('session_id', 'cap'))) FROM ev),
       (SELECT jsonb_object_agg(ev.id::text, '["session:cap"]'::jsonb) FROM ev),
       '[]'::jsonb
     ) $$,
  'exactly 100 events in one call is accepted'
);

SELECT is(
  (SELECT count(*)::int FROM public.reward_events WHERE member_id = '57575757-5757-5757-5757-575757575702'),
  100,
  'exactly 100 events with a bucket entry each are all inserted'
);

SELECT tests.set_claims('57575757-5757-5757-5757-575757575701'::uuid);
SET LOCAL role = 'authenticated';

SELECT throws_ok(
  $$ SELECT public.commit_reward_events('57575757-5757-5757-5757-575757575701'::uuid, '[]'::jsonb, '{}'::jsonb, '[]'::jsonb) $$,
  '42501',
  NULL,
  'an authenticated caller cannot execute commit_reward_events'
);

SELECT is(
  (SELECT proargnames FROM pg_proc WHERE oid = 'public.get_reward_state()'::regprocedure),
  ARRAY['balance', 'remainder'],
  'get_reward_state returns only balance and remainder'
);

SELECT results_eq(
  $$ SELECT balance, remainder FROM public.get_reward_state() $$,
  $$ VALUES (0::bigint, 200::bigint) $$,
  'get_reward_state returns the caller''s own balance and remainder'
);

SET LOCAL role = 'postgres';
SELECT tests.set_claims('57575757-5757-5757-5757-575757575702'::uuid);
SET LOCAL role = 'authenticated';

SELECT results_eq(
  $$ SELECT balance, remainder FROM public.get_reward_state() $$,
  $$ VALUES (0::bigint, 0::bigint) $$,
  'get_reward_state does not include another member''s ledger'
);

SET LOCAL role = 'postgres';

SELECT public.commit_reward_events(
  '57575757-5757-5757-5757-575757575702'::uuid,
  '[{"id":"e5700000-0000-0000-0000-000000000004","type":"card.rated","occurred_at":"2026-01-01T00:00:00Z","payload":{"card_id":"c9","session_id":"s1","rating":3,"difficulty":5}}]'::jsonb,
  '{"e5700000-0000-0000-0000-000000000004":["session:s1"]}'::jsonb,
  '[{"event_id":"e5700000-0000-0000-0000-000000000004","rule_key":"study.card_passed","occasion":"session:s1:card:c9","amount":200}]'::jsonb
);

SELECT tests.set_claims('57575757-5757-5757-5757-575757575701'::uuid);
SET LOCAL role = 'authenticated';

SELECT is(
  jsonb_path_query_array(public.get_reward_bucket('session:s1'), '$.events[*].id'),
  '["e5700000-0000-0000-0000-000000000001", "e5700000-0000-0000-0000-000000000002"]'::jsonb,
  'get_reward_bucket returns only the caller''s events though another member shares the bucket name'
);

SELECT is(
  jsonb_path_query_array(public.get_reward_bucket('session:s1'), '$.payouts[*].occasion'),
  '["session:s1:card:c1"]'::jsonb,
  'get_reward_bucket returns only the caller''s payouts'
);

SELECT results_eq(
  $$ SELECT id::text FROM public.reward_events ORDER BY id $$,
  $$ VALUES ('e5700000-0000-0000-0000-000000000001'), ('e5700000-0000-0000-0000-000000000002') $$,
  'reward_events RLS hides another member''s rows'
);

SET LOCAL role = 'postgres';
SELECT tests.set_claims(NULL);

SELECT public.commit_reward_events(
  '57575757-5757-5757-5757-575757575701'::uuid,
  '[{"id":"e5700000-0000-0000-0000-000000000006","type":"session.finished","occurred_at":"2026-01-01T00:00:02Z","payload":{"session_id":"s2"}},{"id":"e5700000-0000-0000-0000-000000000007","type":"session.finished","occurred_at":"2026-01-01T00:00:03Z","payload":{"session_id":"s1"}}]'::jsonb,
  '{"e5700000-0000-0000-0000-000000000006":["session:s2"],"e5700000-0000-0000-0000-000000000007":["session:s1","session:s2"]}'::jsonb,
  '[]'::jsonb
);

SELECT is(
  jsonb_path_query_array(
    public.get_reward_buckets('57575757-5757-5757-5757-575757575701'::uuid, ARRAY['session:s1']),
    '$.events[*].id'
  ),
  '["e5700000-0000-0000-0000-000000000001", "e5700000-0000-0000-0000-000000000002", "e5700000-0000-0000-0000-000000000007"]'::jsonb,
  'get_reward_buckets returns the events whose buckets include the requested one, in recorded order'
);

SELECT is(
  jsonb_path_query_array(
    public.get_reward_buckets('57575757-5757-5757-5757-575757575701'::uuid, ARRAY['session:s2']),
    '$.events[*].id'
  ),
  '["e5700000-0000-0000-0000-000000000006", "e5700000-0000-0000-0000-000000000007"]'::jsonb,
  'an event held in two buckets is returned for either one'
);

SELECT is(
  jsonb_path_query_array(
    public.get_reward_buckets('57575757-5757-5757-5757-575757575701'::uuid, ARRAY['session:s1', 'session:s2']),
    '$.events[*].id'
  ),
  '["e5700000-0000-0000-0000-000000000001", "e5700000-0000-0000-0000-000000000002", "e5700000-0000-0000-0000-000000000006", "e5700000-0000-0000-0000-000000000007"]'::jsonb,
  'overlapping requested buckets return each event once'
);

SELECT is(
  public.get_reward_buckets('57575757-5757-5757-5757-575757575701'::uuid, ARRAY['session:none']),
  '{"events":[],"payouts":[]}'::jsonb,
  'a bucket nobody wrote to returns empty events and payouts arrays'
);

SELECT is(
  public.get_reward_buckets('57575757-5757-5757-5757-575757575701'::uuid, ARRAY[]::text[]),
  '{"events":[],"payouts":[]}'::jsonb,
  'an empty bucket list returns empty events and payouts arrays'
);

SELECT is(
  public.get_reward_buckets('57575757-5757-5757-5757-575757575701'::uuid, ARRAY['session:s1'])
    -> 'payouts',
  '[{"event_id":"e5700000-0000-0000-0000-000000000001","rule_key":"study.card_passed","occasion":"session:s1:card:c1","amount":200,"before":0}]'::jsonb,
  'get_reward_buckets returns the ledger rows of the bucket''s events'
);

SELECT is(
  public.get_reward_buckets('57575757-5757-5757-5757-575757575701'::uuid, ARRAY['session:s2'])
    -> 'payouts',
  '[]'::jsonb,
  'a bucket whose events paid nothing returns no payouts even when another bucket paid'
);

SELECT is(
  jsonb_path_query_array(
    public.get_reward_buckets('57575757-5757-5757-5757-575757575702'::uuid, ARRAY['session:s1']),
    '$.events[*].id'
  ),
  '["e5700000-0000-0000-0000-000000000004"]'::jsonb,
  'get_reward_buckets returns only the requested member''s events'
);

SELECT is(
  public.get_reward_buckets('57575757-5757-5757-5757-575757575702'::uuid, ARRAY['session:s1']) -> 'payouts',
  '[{"event_id":"e5700000-0000-0000-0000-000000000004","rule_key":"study.card_passed","occasion":"session:s1:card:c9","amount":200,"before":0}]'::jsonb,
  'get_reward_buckets returns only the requested member''s ledger rows'
);

SELECT is(
  (public.get_reward_buckets('57575757-5757-5757-5757-575757575701'::uuid, ARRAY['session:s1']) -> 'events' -> 0),
  '{"id":"e5700000-0000-0000-0000-000000000001","type":"card.rated","occurred_at":"2026-01-01T00:00:00+00:00","payload":{"card_id":"c1","session_id":"s1","rating":3,"difficulty":5}}'::jsonb,
  'each returned event carries only id, type, occurred_at and payload'
);

INSERT INTO public.reward_events (member_id, id, type, occurred_at, payload, buckets, recorded_at)
SELECT '57575757-5757-5757-5757-575757575705', gen_random_uuid(), 'session.finished', now(),
       jsonb_build_object('session_id', 'big'), ARRAY['session:big'],
       clock_timestamp() + (n || ' milliseconds')::interval
  FROM generate_series(1, 1500) AS n;

SELECT is(
  jsonb_array_length(
    public.get_reward_buckets('57575757-5757-5757-5757-575757575705'::uuid, ARRAY['session:big']) -> 'events'
  ),
  1500,
  'get_reward_buckets returns more than 1000 events in one call'
);

SELECT is(
  has_function_privilege('service_role', 'public.get_reward_buckets(uuid, text[])', 'EXECUTE'),
  true,
  'service_role can execute get_reward_buckets'
);

SELECT is(
  has_function_privilege('authenticated', 'public.get_reward_buckets(uuid, text[])', 'EXECUTE')
    OR has_function_privilege('anon', 'public.get_reward_buckets(uuid, text[])', 'EXECUTE'),
  false,
  'neither anon nor authenticated can execute get_reward_buckets'
);

SELECT tests.set_claims('57575757-5757-5757-5757-575757575701'::uuid);
SET LOCAL role = 'authenticated';

SELECT throws_ok(
  $$ SELECT public.get_reward_buckets('57575757-5757-5757-5757-575757575701'::uuid, ARRAY['session:s1']) $$,
  '42501',
  NULL,
  'an authenticated caller is refused when calling get_reward_buckets'
);

SET LOCAL role = 'anon';

SELECT throws_ok(
  $$ SELECT public.get_reward_buckets('57575757-5757-5757-5757-575757575701'::uuid, ARRAY['session:s1']) $$,
  '42501',
  NULL,
  'an anon caller is refused when calling get_reward_buckets'
);

SET LOCAL role = 'postgres';
SELECT tests.set_claims(NULL);

INSERT INTO public.reward_rules (id, key, scope, resolver, params, is_active) VALUES
  (900057, 'test.backfill_00057', 'session', 'per_card', '{"base":0.2,"bonus":0.2}'::jsonb, true);

INSERT INTO public.member_rewards (id, member_id, reward_rule_id, occasion_ref) VALUES
  (900057, '57575757-5757-5757-5757-575757575704', 900057, 'b5700000-0000-0000-0000-0000000000a1');

INSERT INTO public.paperclip_ledger (member_id, amount, rule_key, member_reward_id) VALUES
  ('57575757-5757-5757-5757-575757575704', 1000, 'session_base', 900057),
  ('57575757-5757-5757-5757-575757575704', 1000, 'session_bonus', 900057);

update public.paperclip_ledger pl
   set occasion = case when pl.rule_key in ('session_bonus', 'session_base') then 'session:' || mr.occasion_ref else mr.occasion_ref end
  from public.member_rewards mr
 where mr.id = pl.member_reward_id
   and mr.reward_rule_id is not null
   and pl.occasion is null;

update public.paperclip_ledger
   set rule_key = 'study.session_completion_bonus'
 where rule_key = 'session_bonus';

SELECT results_eq(
  $$ SELECT rule_key, occasion FROM public.paperclip_ledger
      WHERE member_id = '57575757-5757-5757-5757-575757575704' ORDER BY id $$,
  $$ VALUES ('session_base'::text, 'session:b5700000-0000-0000-0000-0000000000a1'::text),
            ('study.session_completion_bonus', 'session:b5700000-0000-0000-0000-0000000000a1') $$,
  'the backfill sets each legacy row''s occasion and relabels session_bonus to the rule key'
);

SELECT public.commit_reward_events(
  '57575757-5757-5757-5757-575757575704'::uuid,
  '[{"id":"e5700000-0000-0000-0000-000000000005","type":"session.finished","occurred_at":"2026-01-01T00:00:00Z","payload":{"session_id":"b5700000-0000-0000-0000-0000000000a1"}}]'::jsonb,
  '{"e5700000-0000-0000-0000-000000000005":["session:b5700000-0000-0000-0000-0000000000a1"]}'::jsonb,
  '[{"event_id":"e5700000-0000-0000-0000-000000000005","rule_key":"study.session_completion_bonus","occasion":"session:b5700000-0000-0000-0000-0000000000a1","amount":1000}]'::jsonb
);

SELECT is(
  (SELECT count(*)::int FROM public.paperclip_ledger
    WHERE member_id = '57575757-5757-5757-5757-575757575704'
      AND rule_key = 'study.session_completion_bonus'),
  1,
  'a session the old path already paid cannot pay its bonus again through the new path'
);

SELECT tests.set_claims('57575757-5757-5757-5757-575757575704'::uuid);
SET LOCAL role = 'authenticated';

SELECT results_eq(
  $$ SELECT base, bonus, balance FROM public.get_session_earnings('b5700000-0000-0000-0000-0000000000a1'::uuid) $$,
  $$ VALUES (1::bigint, 1::bigint, 2::bigint) $$,
  'get_session_earnings reports a backfilled session''s base, bonus, and balance'
);

SET LOCAL role = 'postgres';
SELECT tests.set_claims(NULL);

SELECT is(
  (SELECT indexdef LIKE '%(member_id, rule_key, occasion)%' FROM pg_indexes
    WHERE indexname = 'paperclip_ledger_member_rule_key_occasion_key'),
  true,
  'the pays-once index is keyed on member, rule_key and occasion'
);

INSERT INTO public.capabilities (key, state) VALUES
  ('test_live_for_on', 'on'),
  ('test_live_for_off', 'off'),
  ('test_live_for_targeted', 'targeted');

INSERT INTO public.capability_grants (key, member_id, granted_by)
VALUES ('test_live_for_targeted', '57575757-5757-5757-5757-575757575705', '57575757-5757-5757-5757-575757575706');

SELECT is(
  public.capability_is_live_for('test_live_for_on', '57575757-5757-5757-5757-575757575702'::uuid),
  true,
  'capability_is_live_for is true for any member when the capability is on'
);

SELECT is(
  public.capability_is_live_for('test_live_for_off', '57575757-5757-5757-5757-575757575705'::uuid),
  false,
  'capability_is_live_for is false for any member when the capability is off'
);

SELECT is(
  public.capability_is_live_for('test_live_for_missing', '57575757-5757-5757-5757-575757575705'::uuid),
  false,
  'capability_is_live_for is false when no capability row exists'
);

SELECT is(
  public.capability_is_live_for('test_live_for_targeted', '57575757-5757-5757-5757-575757575705'::uuid),
  true,
  'capability_is_live_for is true for the granted member of a targeted capability'
);

SELECT is(
  public.capability_is_live_for('test_live_for_targeted', '57575757-5757-5757-5757-575757575702'::uuid),
  false,
  'capability_is_live_for is false for a non-granted member of a targeted capability'
);

SELECT is(
  has_function_privilege('authenticated', 'public.capability_is_live_for(text, uuid)', 'EXECUTE')
    OR has_function_privilege('anon', 'public.capability_is_live_for(text, uuid)', 'EXECUTE'),
  false,
  'neither anon nor authenticated can execute capability_is_live_for'
);

SELECT is(
  has_function_privilege('service_role', 'public.capability_is_live_for(text, uuid)', 'EXECUTE'),
  true,
  'service_role can execute capability_is_live_for'
);

SELECT is(
  public.commit_reward_events(
    '57575757-5757-5757-5757-575757575707'::uuid,
    '[{"id":"e5700000-0000-0000-0000-000000000011","type":"session.finished","occurred_at":"2026-01-01T00:00:00Z","payload":{"session_id":"m1"}},{"id":"e5700000-0000-0000-0000-000000000012","type":"session.finished","occurred_at":"2026-01-01T00:00:01Z","payload":{"session_id":"m1"}}]'::jsonb,
    '{"e5700000-0000-0000-0000-000000000011":["session:m1"]}'::jsonb,
    '[{"event_id":"e5700000-0000-0000-0000-000000000011","rule_key":"study.session_completion_bonus","occasion":"session:m1","amount":100},{"event_id":"e5700000-0000-0000-0000-000000000012","rule_key":"study.session_completion_bonus","occasion":"session:m2","amount":100}]'::jsonb
  ),
  '{"events":{"e5700000-0000-0000-0000-000000000011":{"outcome":"recorded","payouts":[{"event_id":"e5700000-0000-0000-0000-000000000011","rule_key":"study.session_completion_bonus","occasion":"session:m1","amount":100,"before":0}]},"e5700000-0000-0000-0000-000000000012":{"outcome":"duplicate","payouts":[]}},"balance":0,"remainder":100}'::jsonb,
  'an event with no bucket entry is not inserted or paid, and the call reports each id''s outcome'
);

SELECT is(
  (SELECT array_agg(id::text) FROM public.reward_events WHERE member_id = '57575757-5757-5757-5757-575757575707'),
  ARRAY['e5700000-0000-0000-0000-000000000011'],
  'commit inserts only the ids present in the bucket map'
);

SELECT is(
  public.commit_reward_events(
    '57575757-5757-5757-5757-575757575707'::uuid,
    '[{"id":"e5700000-0000-0000-0000-000000000013","type":"session.finished","occurred_at":"2026-01-01T00:00:00Z","payload":{"session_id":"m3"}},{"id":"e5700000-0000-0000-0000-000000000013","type":"session.finished","occurred_at":"2026-01-01T00:00:00Z","payload":{"session_id":"m3"}},{"id":"e5700000-0000-0000-0000-000000000011","type":"session.finished","occurred_at":"2026-01-01T00:00:00Z","payload":{"session_id":"m1"}}]'::jsonb,
    '{"e5700000-0000-0000-0000-000000000013":["session:m3"]}'::jsonb,
    '[]'::jsonb
  ) -> 'events',
  '{"e5700000-0000-0000-0000-000000000013":{"outcome":"recorded","payouts":[]},"e5700000-0000-0000-0000-000000000011":{"outcome":"duplicate","payouts":[{"event_id":"e5700000-0000-0000-0000-000000000011","rule_key":"study.session_completion_bonus","occasion":"session:m1","amount":100,"before":0}]}}'::jsonb,
  'an id repeated within one call is recorded once and a stored id reports duplicate with its payouts'
);

SELECT is(
  (SELECT count(*)::int FROM public.reward_events WHERE id = 'e5700000-0000-0000-0000-000000000013'),
  1,
  'an id repeated within one call leaves a single reward_events row'
);

SELECT public.commit_reward_events(
  '57575757-5757-5757-5757-575757575707'::uuid,
  '[{"id":"e5700000-0000-0000-0000-000000000031","type":"session.finished","occurred_at":"2026-01-01T00:00:00Z","payload":{"session_id":"first"}},{"id":"e5700000-0000-0000-0000-000000000032","type":"session.finished","occurred_at":"2026-01-01T00:00:00Z","payload":{"session_id":"mid"}},{"id":"e5700000-0000-0000-0000-000000000031","type":"session.finished","occurred_at":"2026-01-01T00:00:00Z","payload":{"session_id":"second"}},{"id":"e5700000-0000-0000-0000-000000000033","type":"session.finished","occurred_at":"2026-01-01T00:00:00Z","payload":{"session_id":"last"}}]'::jsonb,
  '{"e5700000-0000-0000-0000-000000000031":["session:fc"],"e5700000-0000-0000-0000-000000000032":["session:fc"],"e5700000-0000-0000-0000-000000000033":["session:fc"]}'::jsonb,
  '[]'::jsonb
);

SELECT is(
  (SELECT payload ->> 'session_id' FROM public.reward_events WHERE id = 'e5700000-0000-0000-0000-000000000031'),
  'first',
  'an id repeated with different payloads stores the first copy by array position'
);

SELECT is(
  (SELECT array_agg(id::text ORDER BY recorded_at) FROM public.reward_events WHERE buckets = ARRAY['session:fc']),
  ARRAY['e5700000-0000-0000-0000-000000000031', 'e5700000-0000-0000-0000-000000000032', 'e5700000-0000-0000-0000-000000000033'],
  'recorded_at orders a batch with a repeated id by first appearance'
);

SELECT public.commit_reward_events(
  '57575757-5757-5757-5757-575757575707'::uuid,
  '[{"id":"e5700000-0000-0000-0000-000000000021","type":"session.finished","occurred_at":"2026-01-01T00:00:09Z","payload":{"session_id":"o"}},{"id":"e5700000-0000-0000-0000-000000000022","type":"session.finished","occurred_at":"2026-01-01T00:00:01Z","payload":{"session_id":"o"}},{"id":"e5700000-0000-0000-0000-000000000023","type":"session.finished","occurred_at":"2026-01-01T00:00:05Z","payload":{"session_id":"o"}}]'::jsonb,
  '{"e5700000-0000-0000-0000-000000000021":["session:o"],"e5700000-0000-0000-0000-000000000022":["session:o"],"e5700000-0000-0000-0000-000000000023":["session:o"]}'::jsonb,
  '[]'::jsonb
);

SELECT is(
  (SELECT array_agg(id::text ORDER BY recorded_at) FROM public.reward_events WHERE buckets = ARRAY['session:o']),
  ARRAY['e5700000-0000-0000-0000-000000000021', 'e5700000-0000-0000-0000-000000000022', 'e5700000-0000-0000-0000-000000000023'],
  'recorded_at orders a batch by its insert order, not by occurred_at'
);

SELECT is(
  (SELECT bool_and(recorded_at > prev) FROM (
     SELECT recorded_at, lag(recorded_at) OVER (ORDER BY id) AS prev
       FROM public.reward_events WHERE buckets = ARRAY['session:o']
   ) t WHERE prev IS NOT NULL),
  true,
  'recorded_at is strictly increasing across the events of one batch'
);

SELECT is(
  (SELECT public.reward_payout_json(pl) FROM public.paperclip_ledger pl
    WHERE pl.event_id = 'e5700000-0000-0000-0000-000000000001'),
  '{"event_id":"e5700000-0000-0000-0000-000000000001","rule_key":"study.card_passed","occasion":"session:s1:card:c1","amount":200,"before":0}'::jsonb,
  'reward_payout_json returns only event_id, rule_key, occasion, amount and before'
);

SELECT is(
  has_function_privilege('authenticated', 'public.reward_payout_json(public.paperclip_ledger)', 'EXECUTE')
    AND has_function_privilege('service_role', 'public.reward_payout_json(public.paperclip_ledger)', 'EXECUTE'),
  true,
  'authenticated and service_role can execute reward_payout_json'
);

SELECT is(
  has_function_privilege('anon', 'public.reward_payout_json(public.paperclip_ledger)', 'EXECUTE'),
  false,
  'anon cannot execute reward_payout_json'
);

SELECT results_eq(
  $$ SELECT balance, remainder FROM public.reward_totals_for('57575757-5757-5757-5757-575757575701'::uuid) $$,
  $$ VALUES (0::bigint, 200::bigint) $$,
  'reward_totals_for returns the named member''s balance and remainder'
);

SELECT results_eq(
  $$ SELECT balance, remainder FROM public.reward_totals_for('57575757-5757-5757-5757-575757575705'::uuid) $$,
  $$ VALUES (0::bigint, 0::bigint) $$,
  'reward_totals_for returns zeros for a member with no ledger rows'
);

SELECT is(
  has_function_privilege('service_role', 'public.reward_totals_for(uuid)', 'EXECUTE'),
  true,
  'service_role can execute reward_totals_for'
);

SELECT is(
  has_function_privilege('authenticated', 'public.reward_totals_for(uuid)', 'EXECUTE')
    OR has_function_privilege('anon', 'public.reward_totals_for(uuid)', 'EXECUTE'),
  false,
  'neither anon nor authenticated can execute reward_totals_for'
);

SELECT tests.set_claims('57575757-5757-5757-5757-575757575701'::uuid);
SET LOCAL role = 'authenticated';

SELECT throws_ok(
  $$ SELECT * FROM public.reward_totals_for('57575757-5757-5757-5757-575757575702'::uuid) $$,
  '42501',
  NULL,
  'an authenticated caller cannot call reward_totals_for for any member'
);

SELECT results_eq(
  $$ SELECT balance, remainder FROM public.get_reward_state() $$,
  $$ VALUES (0::bigint, 200::bigint) $$,
  'get_reward_state still returns the caller''s own totals through the definer helper'
);

SET LOCAL role = 'postgres';
SELECT tests.set_claims(NULL);

INSERT INTO public.paperclip_ledger (member_id, amount, rule_key, occasion, event_id)
VALUES
  ('57575757-5757-5757-5757-575757575706', 300, 'study.card_passed', 'session:b1:card:c1', NULL),
  ('57575757-5757-5757-5757-575757575706', 200, 'study.card_passed', 'session:b1:card:c2', NULL),
  ('57575757-5757-5757-5757-575757575706', 500, 'study.card_passed', 'session:b1:card:c3', NULL);

SELECT is(
  (SELECT jsonb_agg(public.reward_payout_json(pl) -> 'before' ORDER BY pl.id)
     FROM public.paperclip_ledger pl
    WHERE pl.member_id = '57575757-5757-5757-5757-575757575706'),
  '[0, 300, 500]'::jsonb,
  'reward_payout_json carries the member''s earlier ledger total as before, stepping with each row'
);

SELECT * FROM finish();
ROLLBACK;
