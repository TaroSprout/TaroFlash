-- =============================================================================
-- get_session_earnings — a session's base/bonus read back from the ledger
-- =============================================================================
-- Covers:
--   • base and bonus are 0 when the session has no ledger rows
--   • base sums the card_passed rows under session:<id>:passes:<n>
--   • bonus reads the session_completion_bonus row under session:<id>
--   • another session's rows, and a card_passed row under the bonus occasion,
--     are not counted
--   • the read is scoped to the caller — another member's session reads 0/0
--   • EXECUTE is authenticated/service_role only — anon is revoked
-- =============================================================================

BEGIN;

SELECT plan(8);

-- ── Setup ─────────────────────────────────────────────────────────────────────

SELECT tests.create_user('54545454-5454-5454-5454-545454545401'::uuid, 'session_earnings_alice');
SELECT tests.create_user('54545454-5454-5454-5454-545454545402'::uuid, 'session_earnings_bob');

-- ── Nothing in the ledger for the session ────────────────────────────────────

SELECT tests.set_claims('54545454-5454-5454-5454-545454545401'::uuid);
SET LOCAL role = 'authenticated';

SELECT results_eq(
  $$ SELECT base, bonus FROM public.get_session_earnings('a0000000-0000-0000-0000-000000000001'::uuid) $$,
  $$ VALUES (0::bigint, 0::bigint) $$,
  'base and bonus are 0 when the session has no ledger rows'
);

-- ── Rows for the session ─────────────────────────────────────────────────────

SET LOCAL role = 'postgres';

INSERT INTO public.paperclip_ledger (member_id, amount, rule_key, occasion) VALUES
  ('54545454-5454-5454-5454-545454545401', 1, 'study.card_passed', 'session:a0000000-0000-0000-0000-000000000002:passes:5'),
  ('54545454-5454-5454-5454-545454545401', 1, 'study.card_passed', 'session:a0000000-0000-0000-0000-000000000002:passes:10'),
  ('54545454-5454-5454-5454-545454545401', 3, 'study.session_completion_bonus', 'session:a0000000-0000-0000-0000-000000000002'),
  ('54545454-5454-5454-5454-545454545401', 1, 'study.card_passed', 'session:a0000000-0000-0000-0000-000000000003:passes:5'),
  ('54545454-5454-5454-5454-545454545401', 7, 'study.session_completion_bonus', 'session:a0000000-0000-0000-0000-000000000003');

SELECT tests.set_claims('54545454-5454-5454-5454-545454545401'::uuid);
SET LOCAL role = 'authenticated';

SELECT results_eq(
  $$ SELECT base, bonus FROM public.get_session_earnings('a0000000-0000-0000-0000-000000000002'::uuid) $$,
  $$ VALUES (2::bigint, 3::bigint) $$,
  'base sums the session''s pass clips and bonus reads its completion bonus'
);

SELECT results_eq(
  $$ SELECT base, bonus FROM public.get_session_earnings('a0000000-0000-0000-0000-000000000003'::uuid) $$,
  $$ VALUES (1::bigint, 7::bigint) $$,
  'another session of the same member reads only its own rows'
);

SELECT results_eq(
  $$ SELECT base, bonus FROM public.get_session_earnings('a0000000-0000-0000-0000-000000000004'::uuid) $$,
  $$ VALUES (0::bigint, 0::bigint) $$,
  'a session with no rows still reads 0/0 while the member has other rows'
);

-- ── Occasion matching is exact ───────────────────────────────────────────────

SET LOCAL role = 'postgres';

INSERT INTO public.paperclip_ledger (member_id, amount, rule_key, occasion) VALUES
  ('54545454-5454-5454-5454-545454545401', 1, 'study.card_passed', 'session:a0000000-0000-0000-0000-000000000005'),
  ('54545454-5454-5454-5454-545454545401', 1, 'study.session_completion_bonus', 'session:a0000000-0000-0000-0000-000000000005:passes:5');

SELECT tests.set_claims('54545454-5454-5454-5454-545454545401'::uuid);
SET LOCAL role = 'authenticated';

SELECT results_eq(
  $$ SELECT base, bonus FROM public.get_session_earnings('a0000000-0000-0000-0000-000000000005'::uuid) $$,
  $$ VALUES (0::bigint, 0::bigint) $$,
  'a card_passed row under the bonus occasion, or a bonus row under a pass occasion, is not counted'
);

-- ── Scoped to the owning member ──────────────────────────────────────────────

SELECT tests.set_claims('54545454-5454-5454-5454-545454545402'::uuid);
SET LOCAL role = 'authenticated';

SELECT results_eq(
  $$ SELECT base, bonus FROM public.get_session_earnings('a0000000-0000-0000-0000-000000000002'::uuid) $$,
  $$ VALUES (0::bigint, 0::bigint) $$,
  'a different member reading the same session id sees base 0 and bonus 0'
);

-- ── EXECUTE grants ───────────────────────────────────────────────────────────

SELECT is(
  has_function_privilege('authenticated', 'public.get_session_earnings(uuid)', 'EXECUTE'),
  true,
  'authenticated can execute get_session_earnings()'
);

SELECT is(
  has_function_privilege('anon', 'public.get_session_earnings(uuid)', 'EXECUTE'),
  false,
  'anon cannot execute get_session_earnings()'
);

SELECT * FROM finish();
ROLLBACK;
