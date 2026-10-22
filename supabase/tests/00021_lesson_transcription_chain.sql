-- =============================================================================
-- Async transcription: durable phase chain + stall reaper
--
-- Covers the 20260606000003 + 20260606000004 migrations:
--   * create_pending_lesson seeds the state machine ('processing'/'transcribing')
--   * the chain trigger exists and its kick is non-fatal to the row write
--   * reap_stalled_lessons settles over-deadline processing rows to
--     failed/'stalled', and leaves fresh processing rows untouched
--   * a stalled row with a phase is re-kicked once first, then failed on its
--     second stall with phase/chunk_cursor intact; progress resets the count
-- =============================================================================

BEGIN;

SELECT plan(15);

-- ── Setup ─────────────────────────────────────────────────────────────────────

SELECT tests.create_user('33333333-3333-3333-3333-333333333333'::uuid, 'carol_chain');
-- Carol may use the audio reader: create_pending_lesson requires can_read_lesson_audio.
UPDATE public.members SET role = 'admin' WHERE id = '33333333-3333-3333-3333-333333333333';
UPDATE public.capabilities SET state = 'on' WHERE key = 'audio_reader';
SELECT tests.set_claims('33333333-3333-3333-3333-333333333333'::uuid);
INSERT INTO public.lesson_collections (id, title) VALUES (30, 'Carol Book');


-- ── create_pending_lesson seeds the state machine (act as Carol) ────────────────
SET LOCAL role = 'authenticated';

-- Test 1: a new lesson is born 'processing'
SELECT is(
  (public.create_pending_lesson(30, 'Ch1', '33333333-3333-3333-3333-333333333333/c1.mp3')).status,
  'processing',
  'create_pending_lesson inserts the row as processing'
);

-- Test 2: ...pointing at the first phase, so the chain trigger fires step 1
SELECT is(
  (public.create_pending_lesson(30, 'Ch2', '33333333-3333-3333-3333-333333333333/c2.mp3')).phase,
  'transcribing',
  'create_pending_lesson seeds phase=transcribing'
);

-- Test 3: the kick is best-effort — even though the AFTER INSERT trigger ran (and
-- tried to fire the chain), the row itself committed. A raise in the kick would
-- have rolled this insert back and matched 0 rows.
SELECT is(
  (SELECT count(*) FROM public.lessons WHERE collection_id = 30)::int,
  2,
  'a failed/no-op chain kick never aborts the lesson insert'
);


-- ── Stall reaper (set up rows that bypass the chain trigger) ────────────────────
-- phase IS NULL trips the trigger's "phase is not null" guard, so these inserts
-- don't fire a kick — letting us test the reaper in isolation. updated_at is the
-- heartbeat the reaper reads. Seeded as postgres (members can't insert lessons).
-- A phase-null row has nothing to re-run, so its first stall fails it outright.
SET LOCAL role = 'postgres';
INSERT INTO public.lessons (id, collection_id, title, audio_path, "position", status, phase, updated_at)
VALUES
  (300, 30, 'Stale', '33333333-3333-3333-3333-333333333333/s.mp3', 10, 'processing', NULL, now() - interval '11 minutes'),
  (301, 30, 'Fresh', '33333333-3333-3333-3333-333333333333/f.mp3', 11, 'processing', NULL, now());

-- Test 4: the sweep reports it settled exactly the one over-deadline row
SELECT is(
  public.reap_stalled_lessons(),
  1,
  'reap_stalled_lessons settles exactly the over-deadline row'
);

-- Test 5/6: the stale row is now terminal with a retry-able code
SELECT is(
  (SELECT status FROM public.lessons WHERE id = 300),
  'failed',
  'a stalled row is settled to failed'
);
SELECT is(
  (SELECT error_code FROM public.lessons WHERE id = 300),
  'stalled',
  'a stalled row carries error_code=stalled'
);

-- Test 7: a row still inside the deadline is left running
SELECT is(
  (SELECT status FROM public.lessons WHERE id = 301),
  'processing',
  'a fresh processing row is not reaped'
);



-- ── Self-healing: kick once, then fail ─────────────────────────────────────────
-- 302 is mid-phase and stalled. Its insert kicks the chain (best-effort, the
-- pg_net request never leaves this rolled-back transaction).
INSERT INTO public.lessons (id, collection_id, title, audio_path, "position", status, phase, chunk_cursor, updated_at)
VALUES
  (302, 30, 'Stalled mid-phase', '33333333-3333-3333-3333-333333333333/m.mp3', 12, 'processing', 'translating', 4, now() - interval '11 minutes');

-- Test 8: a first stall is re-kicked, not failed
SELECT is(
  public.reap_stalled_lessons(),
  0,
  'a first stall with a phase is not failed'
);

-- Test 9/10: ...it is still processing, with one kick recorded and a fresh heartbeat
SELECT is(
  (SELECT status || ':' || stall_kicks FROM public.lessons WHERE id = 302),
  'processing:1',
  'a first stall re-kicks the chain once and records it'
);
SELECT ok(
  (SELECT updated_at > now() - interval '1 minute' FROM public.lessons WHERE id = 302),
  'the re-kick bumps the heartbeat'
);

-- No progress since the kick: the heartbeat goes stale again.
UPDATE public.lessons SET updated_at = now() - interval '11 minutes' WHERE id = 302;

-- Test 11: a second stall with no progress in between fails the row
SELECT is(
  public.reap_stalled_lessons(),
  1,
  'a second stall fails the row'
);

-- Test 12: ...as stalled, keeping phase and chunk_cursor for a resume
SELECT is(
  (SELECT status || ':' || error_code || ':' || phase || ':' || chunk_cursor FROM public.lessons WHERE id = 302),
  'failed:stalled:translating:4',
  'a twice-stalled row fails as stalled with phase and chunk_cursor intact'
);


-- ── Progress resets the stall count ───────────────────────────────────────────
INSERT INTO public.lessons (id, collection_id, title, audio_path, "position", status, phase, chunk_cursor, stall_kicks)
VALUES
  (303, 30, 'Kicked once', '33333333-3333-3333-3333-333333333333/k.mp3', 13, 'processing', 'translating', 0, 1);

-- Test 13: a heartbeat alone is not progress
UPDATE public.lessons SET updated_at = now() WHERE id = 303;
SELECT is(
  (SELECT stall_kicks FROM public.lessons WHERE id = 303),
  1,
  'a heartbeat alone keeps the stall count'
);

-- Test 14: the worker advancing the cursor resets it
UPDATE public.lessons SET chunk_cursor = 10 WHERE id = 303;
SELECT is(
  (SELECT stall_kicks FROM public.lessons WHERE id = 303),
  0,
  'advancing chunk_cursor resets the stall count'
);

-- Test 15: so does moving to the next phase
UPDATE public.lessons SET stall_kicks = 1 WHERE id = 303;
UPDATE public.lessons SET phase = 'transliterating', chunk_cursor = 10 WHERE id = 303;
SELECT is(
  (SELECT stall_kicks FROM public.lessons WHERE id = 303),
  0,
  'advancing the phase resets the stall count'
);


SELECT * FROM finish();
ROLLBACK;
