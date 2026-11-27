-- =============================================================================
-- paperclip_ledger / paperclip_balance — whole-clip storage and the balance view
-- =============================================================================
-- Covers:
--   • paperclip_balance sums whole-clip ledger amounts per member
--   • a member with no ledger rows has no balance row
--   • paperclip_ledger is unique per (member, rule_key, occasion) when the
--     occasion is set, and unconstrained when it is NULL
--   • a member cannot read another member's ledger rows or balance
--   • paperclip_balance keeps security_invoker='true'
-- =============================================================================

BEGIN;

SELECT plan(8);

-- ── Setup ─────────────────────────────────────────────────────────────────────

SELECT tests.create_user('55555555-5555-5555-5555-555555555501'::uuid, 'ledger_member_alice');
SELECT tests.create_user('55555555-5555-5555-5555-555555555502'::uuid, 'ledger_member_bob');
SELECT tests.create_user('55555555-5555-5555-5555-555555555503'::uuid, 'ledger_member_carol');

INSERT INTO public.paperclip_ledger (member_id, amount, rule_key, occasion) VALUES
  ('55555555-5555-5555-5555-555555555501', 2, 'study.card_passed', 'session:s1:passes:5'),
  ('55555555-5555-5555-5555-555555555501', 3, 'study.session_completion_bonus', 'session:s1'),
  ('55555555-5555-5555-5555-555555555502', 4, 'study.card_passed', 'session:s2:passes:5');

-- ── Balance ───────────────────────────────────────────────────────────────────

SELECT is(
  (SELECT balance FROM public.paperclip_balance WHERE member_id = '55555555-5555-5555-5555-555555555501'::uuid),
  5::bigint,
  'paperclip_balance sums a member''s whole-clip ledger amounts'
);

SELECT is_empty(
  $$ SELECT 1 FROM public.paperclip_balance WHERE member_id = '55555555-5555-5555-5555-555555555503'::uuid $$,
  'a member with no ledger rows has no balance row'
);

-- ── Uniqueness per occasion ──────────────────────────────────────────────────

SELECT throws_ok(
  $$ INSERT INTO public.paperclip_ledger (member_id, amount, rule_key, occasion)
     VALUES ('55555555-5555-5555-5555-555555555501', 1, 'study.card_passed', 'session:s1:passes:5') $$,
  '23505',
  NULL,
  'the same member, rule_key and occasion cannot be written twice'
);

SELECT lives_ok(
  $$ INSERT INTO public.paperclip_ledger (member_id, amount, rule_key, occasion)
     VALUES ('55555555-5555-5555-5555-555555555502', 1, 'study.card_passed', 'session:s1:passes:5') $$,
  'a different member can earn the same rule_key and occasion'
);

SELECT lives_ok(
  $$ INSERT INTO public.paperclip_ledger (member_id, amount, rule_key, occasion) VALUES
       ('55555555-5555-5555-5555-555555555503', 1, 'milestone', NULL),
       ('55555555-5555-5555-5555-555555555503', 1, 'milestone', NULL) $$,
  'rows with no occasion are not deduplicated'
);

-- ── security_invoker RLS isolation ──────────────────────────────────────────

SELECT tests.set_claims('55555555-5555-5555-5555-555555555502'::uuid);
SET LOCAL role = 'authenticated';

SELECT is_empty(
  $$ SELECT 1 FROM public.paperclip_ledger WHERE member_id = '55555555-5555-5555-5555-555555555501'::uuid $$,
  'a member cannot read another member''s paperclip_ledger rows'
);

SELECT is_empty(
  $$ SELECT 1 FROM public.paperclip_balance WHERE member_id = '55555555-5555-5555-5555-555555555501'::uuid $$,
  'security_invoker scopes the view read to the caller — Bob sees no row for Alice''s balance'
);

SELECT is(
  (SELECT balance FROM public.paperclip_balance WHERE member_id = '55555555-5555-5555-5555-555555555502'::uuid),
  5::bigint,
  'a member reads their own balance through the view'
);

SELECT * FROM finish();
ROLLBACK;
