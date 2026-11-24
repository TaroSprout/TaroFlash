-- =============================================================================
-- confirm-reward-events database surface — commit_reward_events,
-- get_reward_state, get_reward_bucket, the occasion backfill
-- =============================================================================
-- Covers:
--   • commit_reward_events records an event and its grant, returning both
--   • a resent event id is not recorded again and returns its original payouts
--   • a grant for an already-paid (member, rule, occasion) pays once, even
--     from a different event
--   • a pending-deletion member is refused (P0002)
--   • 101 events in one call are rejected (54000), 100 are accepted
--   • commit_reward_events is service_role only
--   • get_reward_state returns only balance and remainder, for the caller only
--   • get_reward_bucket and reward_events RLS return only the caller's rows
--   • the migration backfill labels legacy ledger rows with their occasion,
--     relabels session_bonus, and leaves a backfilled session unable to pay
--     its bonus again through commit_reward_events
--   • get_session_earnings reads a backfilled session's base/bonus/balance
--   • capability_is_live_for resolves on, off, missing, and targeted (granted or
--     not) for a given member, and is service_role only
--   • with session_rewards off, commit_reward_events still records events and
--     returns the state but writes no ledger rows
-- =============================================================================

BEGIN;

SELECT plan(31);

-- ── Setup ─────────────────────────────────────────────────────────────────────

SELECT tests.create_user('57575757-5757-5757-5757-575757575701'::uuid, 'confirm_events_alice');
SELECT tests.create_user('57575757-5757-5757-5757-575757575702'::uuid, 'confirm_events_bob');
SELECT tests.create_user('57575757-5757-5757-5757-575757575703'::uuid, 'confirm_events_pending');
SELECT tests.create_user('57575757-5757-5757-5757-575757575704'::uuid, 'confirm_events_legacy');

SELECT tests.create_user('57575757-5757-5757-5757-575757575705'::uuid, 'confirm_events_flag');
SELECT tests.create_user('57575757-5757-5757-5757-575757575706'::uuid, 'confirm_events_admin');

UPDATE public.members SET role = 'admin' WHERE id = '57575757-5757-5757-5757-575757575706';

INSERT INTO public.capabilities (key, state) VALUES ('session_rewards', 'on')
ON CONFLICT (key) DO UPDATE SET state = 'on';

UPDATE public.members
   SET delete_at = now() + interval '30 days'
 WHERE id = '57575757-5757-5757-5757-575757575703';

-- ── commit_reward_events: first commit ───────────────────────────────────────

SELECT is(
  public.commit_reward_events(
    '57575757-5757-5757-5757-575757575701'::uuid,
    '[{"id":"e5700000-0000-0000-0000-000000000001","type":"card.rated","occurred_at":"2026-01-01T00:00:00Z","payload":{"card_id":"c1","session_id":"s1","rating":3,"difficulty":5},"buckets":["session:s1"]}]'::jsonb,
    '[{"event_id":"e5700000-0000-0000-0000-000000000001","rule_key":"study.card_passed","occasion":"session:s1:card:c1","amount":200}]'::jsonb
  ),
  '{"recorded":["e5700000-0000-0000-0000-000000000001"],"paid":[{"event_id":"e5700000-0000-0000-0000-000000000001","rule_key":"study.card_passed","occasion":"session:s1:card:c1","amount":200}],"balance":0,"remainder":200}'::jsonb,
  'a first commit records the event, pays its grant, and returns the balance and remainder'
);

-- ── Resent event ─────────────────────────────────────────────────────────────

SELECT is(
  public.commit_reward_events(
    '57575757-5757-5757-5757-575757575701'::uuid,
    '[{"id":"e5700000-0000-0000-0000-000000000001","type":"card.rated","occurred_at":"2026-01-01T00:00:00Z","payload":{"card_id":"c1","session_id":"s1","rating":3,"difficulty":5},"buckets":["session:s1"]}]'::jsonb,
    '[{"event_id":"e5700000-0000-0000-0000-000000000001","rule_key":"study.card_passed","occasion":"session:s1:card:c1","amount":200}]'::jsonb
  ),
  '{"recorded":[],"paid":[{"event_id":"e5700000-0000-0000-0000-000000000001","rule_key":"study.card_passed","occasion":"session:s1:card:c1","amount":200}],"balance":0,"remainder":200}'::jsonb,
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

-- ── Repeated grant from a different event ────────────────────────────────────

SELECT is(
  (public.commit_reward_events(
    '57575757-5757-5757-5757-575757575701'::uuid,
    '[{"id":"e5700000-0000-0000-0000-000000000002","type":"card.rated","occurred_at":"2026-01-01T00:00:01Z","payload":{"card_id":"c1","session_id":"s1","rating":3,"difficulty":5},"buckets":["session:s1"]}]'::jsonb,
    '[{"event_id":"e5700000-0000-0000-0000-000000000002","rule_key":"study.card_passed","occasion":"session:s1:card:c1","amount":200}]'::jsonb
  ) ->> 'remainder')::int,
  200,
  'a second event repeating a paid grant does not raise the remainder'
);

SELECT is(
  (SELECT count(*)::int FROM public.paperclip_ledger WHERE member_id = '57575757-5757-5757-5757-575757575701'),
  1,
  'a repeated (rule, occasion) grant pays once'
);

-- ── Pending deletion ─────────────────────────────────────────────────────────

SELECT throws_ok(
  $$ SELECT public.commit_reward_events(
       '57575757-5757-5757-5757-575757575703'::uuid,
       '[{"id":"e5700000-0000-0000-0000-000000000003","type":"session.finished","occurred_at":"2026-01-01T00:00:00Z","payload":{"session_id":"s3"},"buckets":["session:s3"]}]'::jsonb,
       '[]'::jsonb
     ) $$,
  'P0002',
  NULL,
  'a pending-deletion member is refused'
);

-- ── 100-event cap ────────────────────────────────────────────────────────────

SELECT throws_ok(
  $$ SELECT public.commit_reward_events(
       '57575757-5757-5757-5757-575757575702'::uuid,
       (SELECT jsonb_agg(jsonb_build_object(
          'id', gen_random_uuid(), 'type', 'session.finished', 'occurred_at', now(),
          'payload', jsonb_build_object('session_id', 'cap'), 'buckets', jsonb_build_array('session:cap')))
          FROM generate_series(1, 101)),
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
  $$ SELECT public.commit_reward_events(
       '57575757-5757-5757-5757-575757575702'::uuid,
       (SELECT jsonb_agg(jsonb_build_object(
          'id', gen_random_uuid(), 'type', 'session.finished', 'occurred_at', now(),
          'payload', jsonb_build_object('session_id', 'cap'), 'buckets', jsonb_build_array('session:cap')))
          FROM generate_series(1, 100)),
       '[]'::jsonb
     ) $$,
  'exactly 100 events in one call is accepted'
);

-- ── commit_reward_events is service_role only ────────────────────────────────

SELECT tests.set_claims('57575757-5757-5757-5757-575757575701'::uuid);
SET LOCAL role = 'authenticated';

SELECT throws_ok(
  $$ SELECT public.commit_reward_events('57575757-5757-5757-5757-575757575701'::uuid, '[]'::jsonb, '[]'::jsonb) $$,
  '42501',
  NULL,
  'an authenticated caller cannot execute commit_reward_events'
);

-- ── get_reward_state: only balance and remainder, only the caller ────────────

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

-- ── get_reward_bucket and reward_events RLS ──────────────────────────────────

SET LOCAL role = 'postgres';

SELECT public.commit_reward_events(
  '57575757-5757-5757-5757-575757575702'::uuid,
  '[{"id":"e5700000-0000-0000-0000-000000000004","type":"card.rated","occurred_at":"2026-01-01T00:00:00Z","payload":{"card_id":"c9","session_id":"s1","rating":3,"difficulty":5},"buckets":["session:s1"]}]'::jsonb,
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
  jsonb_path_query_array(public.get_reward_bucket('session:s1'), '$.paid[*].occasion'),
  '["session:s1:card:c1"]'::jsonb,
  'get_reward_bucket returns only the caller''s payouts'
);

SELECT results_eq(
  $$ SELECT id::text FROM public.reward_events ORDER BY id $$,
  $$ VALUES ('e5700000-0000-0000-0000-000000000001'), ('e5700000-0000-0000-0000-000000000002') $$,
  'reward_events RLS hides another member''s rows'
);

-- ── Backfill of legacy ledger rows ───────────────────────────────────────────

SET LOCAL role = 'postgres';
SELECT tests.set_claims(NULL);

INSERT INTO public.reward_rules (id, key, scope, resolver, params, is_active) VALUES
  (900057, 'test.backfill_00057', 'session', 'per_card', '{"base":0.2,"bonus":0.2}'::jsonb, true);

INSERT INTO public.member_rewards (id, member_id, reward_rule_id, occasion_ref) VALUES
  (900057, '57575757-5757-5757-5757-575757575704', 900057, 'b5700000-0000-0000-0000-0000000000a1');

INSERT INTO public.paperclip_ledger (member_id, amount, source, member_reward_id) VALUES
  ('57575757-5757-5757-5757-575757575704', 1000, 'session_base', 900057),
  ('57575757-5757-5757-5757-575757575704', 1000, 'session_bonus', 900057);

update public.paperclip_ledger pl
   set occasion = case when pl.source = 'session_bonus' then 'session:' || mr.occasion_ref else mr.occasion_ref end
  from public.member_rewards mr
 where mr.id = pl.member_reward_id
   and mr.reward_rule_id is not null
   and pl.occasion is null;

update public.paperclip_ledger
   set source = 'study.session_completion_bonus'
 where source = 'session_bonus';

SELECT results_eq(
  $$ SELECT source, occasion FROM public.paperclip_ledger
      WHERE member_id = '57575757-5757-5757-5757-575757575704' ORDER BY id $$,
  $$ VALUES ('session_base'::text, 'b5700000-0000-0000-0000-0000000000a1'::text),
            ('study.session_completion_bonus', 'session:b5700000-0000-0000-0000-0000000000a1') $$,
  'the backfill sets each legacy row''s occasion and relabels session_bonus to the rule key'
);

SELECT public.commit_reward_events(
  '57575757-5757-5757-5757-575757575704'::uuid,
  '[{"id":"e5700000-0000-0000-0000-000000000005","type":"session.finished","occurred_at":"2026-01-01T00:00:00Z","payload":{"session_id":"b5700000-0000-0000-0000-0000000000a1"},"buckets":["session:b5700000-0000-0000-0000-0000000000a1"]}]'::jsonb,
  '[{"event_id":"e5700000-0000-0000-0000-000000000005","rule_key":"study.session_completion_bonus","occasion":"session:b5700000-0000-0000-0000-0000000000a1","amount":1000}]'::jsonb
);

SELECT is(
  (SELECT count(*)::int FROM public.paperclip_ledger
    WHERE member_id = '57575757-5757-5757-5757-575757575704'
      AND source = 'study.session_completion_bonus'),
  1,
  'a session the old path already paid cannot pay its bonus again through the new path'
);

-- ── get_session_earnings reads the backfilled session unchanged ──────────────

SELECT tests.set_claims('57575757-5757-5757-5757-575757575704'::uuid);
SET LOCAL role = 'authenticated';

SELECT results_eq(
  $$ SELECT base, bonus, balance FROM public.get_session_earnings('b5700000-0000-0000-0000-0000000000a1'::uuid) $$,
  $$ VALUES (1::bigint, 1::bigint, 2::bigint) $$,
  'get_session_earnings reports a backfilled session''s base, bonus, and balance'
);

-- ── capability_is_live_for ───────────────────────────────────────────────────

SET LOCAL role = 'postgres';
SELECT tests.set_claims(NULL);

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

-- ── commit_reward_events with the flag off ───────────────────────────────────

UPDATE public.capabilities SET state = 'off' WHERE key = 'session_rewards';

SELECT is(
  public.commit_reward_events(
    '57575757-5757-5757-5757-575757575705'::uuid,
    '[{"id":"e5700000-0000-0000-0000-000000000006","type":"card.rated","occurred_at":"2026-01-01T00:00:00Z","payload":{"card_id":"c1","session_id":"s5","rating":3,"difficulty":5},"buckets":["session:s5"]}]'::jsonb,
    '[{"event_id":"e5700000-0000-0000-0000-000000000006","rule_key":"study.card_passed","occasion":"session:s5:card:c1","amount":200}]'::jsonb
  ),
  '{"recorded":["e5700000-0000-0000-0000-000000000006"],"paid":[],"balance":0,"remainder":0}'::jsonb,
  'with the flag off a commit records the event, pays nothing, and returns a zero state'
);

SELECT is(
  (SELECT count(*)::int FROM public.reward_events WHERE member_id = '57575757-5757-5757-5757-575757575705'),
  1,
  'with the flag off the event is still recorded'
);

SELECT is(
  (SELECT count(*)::int FROM public.paperclip_ledger WHERE member_id = '57575757-5757-5757-5757-575757575705'),
  0,
  'with the flag off no ledger row is written'
);

UPDATE public.capabilities SET state = 'on' WHERE key = 'session_rewards';

SELECT is(
  public.commit_reward_events(
    '57575757-5757-5757-5757-575757575705'::uuid,
    '[{"id":"e5700000-0000-0000-0000-000000000006","type":"card.rated","occurred_at":"2026-01-01T00:00:00Z","payload":{"card_id":"c1","session_id":"s5","rating":3,"difficulty":5},"buckets":["session:s5"]}]'::jsonb,
    '[{"event_id":"e5700000-0000-0000-0000-000000000006","rule_key":"study.card_passed","occasion":"session:s5:card:c1","amount":200}]'::jsonb
  ) -> 'recorded',
  '[]'::jsonb,
  'an event recorded while the flag was off is not recorded again, so its grant never pays later'
);

SELECT * FROM finish();
ROLLBACK;
