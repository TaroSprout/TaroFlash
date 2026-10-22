-- =============================================================================
-- RLS tests: lessons table
--
-- Lessons are strictly owner-only for every operation — no public sharing.
-- Members never insert a lesson directly (create_pending_lesson is the gate,
-- see 00056); the set_member_id trigger stamps member_id from auth.uid().
-- =============================================================================

BEGIN;

SELECT plan(11);

-- ── Setup ─────────────────────────────────────────────────────────────────────

SELECT tests.create_user('11111111-1111-1111-1111-111111111111'::uuid, 'alice_lessons');
SELECT tests.create_user('22222222-2222-2222-2222-222222222222'::uuid, 'bob_lessons');

-- Bob may use the audio reader: create_pending_lesson requires can_read_lesson_audio.
UPDATE public.members SET role = 'admin' WHERE id = '22222222-2222-2222-2222-222222222222';
UPDATE public.capabilities SET state = 'on' WHERE key = 'audio_reader';

-- Every lesson belongs to a collection (lessons.collection_id is NOT NULL), so
-- each user gets one first. Claims are set so the set_member_id trigger stamps
-- the owner on both the collection and its lessons.
SELECT tests.set_claims('11111111-1111-1111-1111-111111111111'::uuid);
INSERT INTO public.lesson_collections (id, title) VALUES (10, 'Alice Collection');
INSERT INTO public.lessons (id, collection_id, title, audio_path, "position") VALUES
  (100, 10, 'Alice Lesson', '11111111-1111-1111-1111-111111111111/a.mp3', 1);

SELECT tests.set_claims('22222222-2222-2222-2222-222222222222'::uuid);
INSERT INTO public.lesson_collections (id, title) VALUES (20, 'Bob Collection');
INSERT INTO public.lessons (id, collection_id, title, audio_path, "position") VALUES
  (200, 20, 'Bob Lesson', '22222222-2222-2222-2222-222222222222/b.mp3', 1);


-- ── Act as Alice ──────────────────────────────────────────────────────────────
SELECT tests.set_claims('11111111-1111-1111-1111-111111111111'::uuid);
SET LOCAL role = 'authenticated';

-- Test 1: Alice sees only her own lesson
SELECT is(
  (SELECT count(*) FROM public.lessons WHERE id IN (100, 200))::int,
  1,
  'Alice sees her own lesson but not Bob''s'
);


-- ── Act as Bob ────────────────────────────────────────────────────────────────
SET LOCAL role = 'postgres';
SELECT tests.set_claims('22222222-2222-2222-2222-222222222222'::uuid);
SET LOCAL role = 'authenticated';

-- Test 2: Bob cannot see Alice's lesson by ID
SELECT is(
  (SELECT count(*) FROM public.lessons WHERE id = 100)::int,
  0,
  'Bob cannot see Alice''s lesson'
);

-- Test 3: Bob cannot insert a lesson directly — the insert starts paid processing
SELECT throws_ok(
  $$
    INSERT INTO public.lessons (id, collection_id, title, audio_path, "position")
    VALUES (201, 20, 'Bob New Lesson', '22222222-2222-2222-2222-222222222222/c.mp3', 2)
  $$,
  '42501',
  NULL,
  'Bob cannot insert a lesson directly'
);

-- Test 4: create_pending_lesson stamps member_id to the caller
SET LOCAL role = 'postgres';
SELECT tests.set_claims('22222222-2222-2222-2222-222222222222'::uuid);
SET LOCAL role = 'authenticated';
SELECT is(
  (public.create_pending_lesson(20, 'Bob New Lesson', '22222222-2222-2222-2222-222222222222/c.mp3')).member_id,
  '22222222-2222-2222-2222-222222222222'::uuid,
  'create_pending_lesson stamps member_id to the caller'
);

-- Test 5: Bob can update his own lesson
SET LOCAL role = 'postgres';
SELECT tests.set_claims('22222222-2222-2222-2222-222222222222'::uuid);
SET LOCAL role = 'authenticated';

SELECT lives_ok(
  $$
    UPDATE public.lessons SET title = 'Bob Updated Lesson' WHERE id = 200
  $$,
  'Bob can update his own lesson'
);

-- Test 6: Bob cannot update Alice's lesson
UPDATE public.lessons SET title = 'Hacked' WHERE id = 100;

SET LOCAL role = 'postgres';
SELECT isnt(
  (SELECT title FROM public.lessons WHERE id = 100),
  'Hacked',
  'Bob cannot update Alice''s lesson'
);

-- Test 7: Bob can delete his own lesson
SELECT tests.set_claims('22222222-2222-2222-2222-222222222222'::uuid);
SET LOCAL role = 'authenticated';

SELECT lives_ok(
  $$
    DELETE FROM public.lessons WHERE audio_path = '22222222-2222-2222-2222-222222222222/c.mp3'
  $$,
  'Bob can delete his own lesson'
);

-- Test 8: Bob cannot delete Alice's lesson
DELETE FROM public.lessons WHERE id = 100;

SET LOCAL role = 'postgres';
SELECT is(
  (SELECT count(*) FROM public.lessons WHERE id = 100)::int,
  1,
  'Alice''s lesson still exists after Bob tried to delete it'
);


-- ── create_pending_lesson RPC + lesson-delete media trigger ────────────────────
SELECT tests.set_claims('22222222-2222-2222-2222-222222222222'::uuid);
SET LOCAL role = 'authenticated';

-- Test 9: create_pending_lesson runs for the owner (lesson + media insert in one txn)
SELECT lives_ok(
  $$
    SELECT public.create_pending_lesson(
      20,
      'Bob RPC Lesson',
      '22222222-2222-2222-2222-222222222222/rpc.mp3',
      'original'
    )
  $$,
  'create_pending_lesson RPC runs for the owner'
);

-- Test 10: it also inserts a live audio media row linked to the lesson
SET LOCAL role = 'postgres';
SELECT is(
  (SELECT count(*) FROM public.media
   WHERE bucket = 'audio-lessons'
     AND path = '22222222-2222-2222-2222-222222222222/rpc.mp3'
     AND lesson_id IS NOT NULL
     AND deleted_at IS NULL)::int,
  1,
  'create_lesson inserts a live audio media row linked to the lesson'
);

-- Test 11: deleting the lesson soft-deletes its media row and nulls lesson_id
SELECT tests.set_claims('22222222-2222-2222-2222-222222222222'::uuid);
SET LOCAL role = 'authenticated';
DELETE FROM public.lessons WHERE audio_path = '22222222-2222-2222-2222-222222222222/rpc.mp3';

SET LOCAL role = 'postgres';
SELECT is(
  (SELECT count(*) FROM public.media
   WHERE path = '22222222-2222-2222-2222-222222222222/rpc.mp3'
     AND deleted_at IS NOT NULL
     AND lesson_id IS NULL)::int,
  1,
  'deleting a lesson soft-deletes its audio media row and nulls lesson_id'
);


SELECT * FROM finish();
ROLLBACK;
