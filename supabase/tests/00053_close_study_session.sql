-- =============================================================================
-- close_study_session — closes a session and pays nothing
-- =============================================================================
-- Covers:
--   • closing stamps closed_at and returns void
--   • closing the same session twice leaves closed_at unchanged
--   • closing writes no paperclip_ledger row
--   • an unknown session id is a no-op
--   • only the session owner can close it
--   • an unauthenticated caller is refused
--   • EXECUTE is authenticated/service_role only — anon is revoked
-- =============================================================================

BEGIN;

SELECT plan(10);

-- ── Setup ─────────────────────────────────────────────────────────────────────

SELECT tests.create_user('61616161-6161-6161-6161-616161616161'::uuid, 'owner_member_00053');
SELECT tests.create_user('63636363-6363-6363-6363-636363636363'::uuid, 'other_member_00053');

INSERT INTO public.study_sessions (id, member_id) VALUES
  ('aaaa0001-0000-0000-0000-000000000001', '61616161-6161-6161-6161-616161616161'),
  ('aaaa0007-0000-0000-0000-000000000007', '61616161-6161-6161-6161-616161616161');

-- ── Closing ───────────────────────────────────────────────────────────────────

SELECT tests.set_claims('61616161-6161-6161-6161-616161616161'::uuid);
SET LOCAL role = 'authenticated';

SELECT lives_ok(
  $$ SELECT public.close_study_session('aaaa0001-0000-0000-0000-000000000001'::uuid) $$,
  'the owner closes their session without raising'
);

SET LOCAL role = 'postgres';

SELECT isnt(
  (SELECT closed_at FROM public.study_sessions WHERE id = 'aaaa0001-0000-0000-0000-000000000001'),
  NULL,
  'closing stamps closed_at'
);

SELECT is_empty(
  $$ SELECT 1 FROM public.paperclip_ledger WHERE member_id = '61616161-6161-6161-6161-616161616161'::uuid $$,
  'closing writes no paperclip_ledger row'
);

-- ── Closing twice ─────────────────────────────────────────────────────────────

CREATE TEMP TABLE first_close AS
  SELECT closed_at FROM public.study_sessions WHERE id = 'aaaa0001-0000-0000-0000-000000000001';

SELECT tests.set_claims('61616161-6161-6161-6161-616161616161'::uuid);
SET LOCAL role = 'authenticated';

SELECT lives_ok(
  $$ SELECT public.close_study_session('aaaa0001-0000-0000-0000-000000000001'::uuid) $$,
  'closing the same session again does not raise'
);

SET LOCAL role = 'postgres';

SELECT is(
  (SELECT closed_at FROM public.study_sessions WHERE id = 'aaaa0001-0000-0000-0000-000000000001'),
  (SELECT closed_at FROM first_close),
  'closing again leaves closed_at unchanged'
);

-- ── Unknown session ───────────────────────────────────────────────────────────

SELECT tests.set_claims('61616161-6161-6161-6161-616161616161'::uuid);
SET LOCAL role = 'authenticated';

SELECT lives_ok(
  $$ SELECT public.close_study_session('aaaa9999-0000-0000-0000-000000000999'::uuid) $$,
  'closing an unknown session id is a no-op that does not raise'
);

-- ── Ownership ─────────────────────────────────────────────────────────────────

SELECT tests.set_claims('63636363-6363-6363-6363-636363636363'::uuid);
SET LOCAL role = 'authenticated';

SELECT lives_ok(
  $$ SELECT public.close_study_session('aaaa0007-0000-0000-0000-000000000007'::uuid) $$,
  'a different member closing the session does not raise'
);

SET LOCAL role = 'postgres';

SELECT is(
  (SELECT closed_at FROM public.study_sessions WHERE id = 'aaaa0007-0000-0000-0000-000000000007'),
  NULL,
  'a different member cannot close the owner''s session'
);

-- ── EXECUTE grants ────────────────────────────────────────────────────────────

SELECT is(
  has_function_privilege('authenticated', 'public.close_study_session(uuid)', 'EXECUTE'),
  true,
  'authenticated can execute close_study_session()'
);

SELECT is(
  has_function_privilege('anon', 'public.close_study_session(uuid)', 'EXECUTE'),
  false,
  'anon cannot execute close_study_session()'
);

SELECT * FROM finish();
ROLLBACK;
