-- =============================================================================
-- Audio lessons: paywall gate, member write surface, slice media, chapter ranges
--
-- Covers 20261021234227_lesson-paywall-chunk-media-stall-kick:
--   * create_pending_lesson refuses a member without can_read_lesson_audio, a
--     collection they don't own, and audio outside their own storage folder
--   * members can't insert lessons, write worker-owned columns, or write
--     lesson_sentences; they can still update title / position / collection_id
--   * transcription slices get media rows; release_lesson_chunk_media releases
--     only those, never the playback file
--   * set_lesson_chapters clears marks only inside [from, to)
-- (The reaper's kick-once behaviour lives in 00021.)
-- =============================================================================

BEGIN;

SELECT plan(26);

-- ── Setup ─────────────────────────────────────────────────────────────────────
-- Dave is an ordinary member (no audio reader); Erin is an admin with it.
SELECT tests.create_user('d0000000-0000-0000-0000-000000000001'::uuid, 'dave_paywall');
SELECT tests.create_user('e0000000-0000-0000-0000-000000000001'::uuid, 'erin_paywall');
UPDATE public.members SET role = 'admin' WHERE id = 'e0000000-0000-0000-0000-000000000001';
UPDATE public.capabilities SET state = 'on' WHERE key = 'audio_reader';

SELECT tests.set_claims('d0000000-0000-0000-0000-000000000001'::uuid);
INSERT INTO public.lesson_collections (id, title) VALUES (60, 'Dave Book');

SELECT tests.set_claims('e0000000-0000-0000-0000-000000000001'::uuid);
INSERT INTO public.lesson_collections (id, title) VALUES (70, 'Erin Book'), (71, 'Erin Book 2');


-- ── create_pending_lesson gate ─────────────────────────────────────────────────

-- Test 1: anon can't call it at all
SELECT ok(
  NOT has_function_privilege('anon', 'public.create_pending_lesson(bigint, text, text, text, jsonb)', 'EXECUTE'),
  'anon cannot execute create_pending_lesson'
);

-- Test 2: a member without the capability is refused
SELECT tests.set_claims('d0000000-0000-0000-0000-000000000001'::uuid);
SET LOCAL role = 'authenticated';
SELECT throws_ok(
  $$ SELECT public.create_pending_lesson(60, 'Free ride', 'd0000000-0000-0000-0000-000000000001/x.mp3') $$,
  '42501',
  NULL,
  'a member without can_read_lesson_audio is refused'
);

-- Test 3: a capable member can't create into someone else's collection
SET LOCAL role = 'postgres';
SELECT tests.set_claims('e0000000-0000-0000-0000-000000000001'::uuid);
SET LOCAL role = 'authenticated';
SELECT throws_ok(
  $$ SELECT public.create_pending_lesson(60, 'Squat', 'e0000000-0000-0000-0000-000000000001/x.mp3') $$,
  '42501',
  NULL,
  'create_pending_lesson refuses a collection the caller does not own'
);

-- Test 4: ...nor point the playback file at another member's folder
SELECT throws_ok(
  $$ SELECT public.create_pending_lesson(70, 'Borrowed', 'd0000000-0000-0000-0000-000000000001/x.mp3') $$,
  '42501',
  NULL,
  'create_pending_lesson refuses an audio_path outside the caller''s folder'
);

-- Test 5: ...nor a transcription slice
SELECT throws_ok(
  $$ SELECT public.create_pending_lesson(70, 'Borrowed slice', 'e0000000-0000-0000-0000-000000000001/x.mp3', 'original',
       '[{"path": "d0000000-0000-0000-0000-000000000001/x.chunk0.mp3", "offset": 0}]'::jsonb) $$,
  '42501',
  NULL,
  'create_pending_lesson refuses a chunk path outside the caller''s folder'
);

-- Test 6: a capable owner creates the lesson
SELECT lives_ok(
  $$ SELECT public.create_pending_lesson(70, 'Erin Ch1', 'e0000000-0000-0000-0000-000000000001/e1.mp3', 'original',
       '[{"path": "e0000000-0000-0000-0000-000000000001/e1.chunk0.mp3", "offset": 0},
         {"path": "e0000000-0000-0000-0000-000000000001/e1.chunk1.mp3", "offset": 600}]'::jsonb) $$,
  'a capable member creates a lesson in their own collection'
);


-- ── Slice media rows ───────────────────────────────────────────────────────────
SET LOCAL role = 'postgres';
CREATE TEMP TABLE erin_lesson AS
  SELECT id FROM public.lessons WHERE audio_path = 'e0000000-0000-0000-0000-000000000001/e1.mp3';
GRANT SELECT ON erin_lesson TO authenticated, service_role;

-- Test 7: one live media row each for the playback file and both slices
SELECT is(
  (SELECT count(*)::int FROM public.media
    WHERE lesson_id = (SELECT id FROM erin_lesson)
      AND bucket = 'audio-lessons'
      AND deleted_at IS NULL),
  3,
  'create_pending_lesson records the playback file and every slice as live media'
);

-- Test 8: ...owned by the caller
SELECT is(
  (SELECT count(*)::int FROM public.media
    WHERE lesson_id = (SELECT id FROM erin_lesson)
      AND member_id = 'e0000000-0000-0000-0000-000000000001'),
  3,
  'the media rows are stamped with the caller'
);

-- Test 9: a short file (no manifest) records only the playback row
SELECT tests.set_claims('e0000000-0000-0000-0000-000000000001'::uuid);
SET LOCAL role = 'authenticated';
SELECT public.create_pending_lesson(70, 'Erin short', 'e0000000-0000-0000-0000-000000000001/short.mp3');
SET LOCAL role = 'postgres';
SELECT is(
  (SELECT count(*)::int FROM public.media m
     JOIN public.lessons l ON l.id = m.lesson_id
    WHERE l.audio_path = 'e0000000-0000-0000-0000-000000000001/short.mp3'),
  1,
  'a lesson whose only chunk is the playback file records one media row'
);

-- Test 10: members can't release slices
SELECT ok(
  NOT has_function_privilege('authenticated', 'public.release_lesson_chunk_media(bigint)', 'EXECUTE'),
  'authenticated cannot execute release_lesson_chunk_media'
);

-- Test 11/12: the service role releases the slices and only the slices
SET LOCAL role = 'service_role';
SELECT public.release_lesson_chunk_media((SELECT id FROM erin_lesson));
SET LOCAL role = 'postgres';

SELECT is(
  (SELECT count(*)::int FROM public.media
    WHERE lesson_id = (SELECT id FROM erin_lesson)
      AND path LIKE '%.chunk%'
      AND deleted_at IS NOT NULL),
  2,
  'release_lesson_chunk_media soft-deletes every slice row'
);
SELECT is(
  (SELECT deleted_at FROM public.media
    WHERE path = 'e0000000-0000-0000-0000-000000000001/e1.mp3'),
  NULL::timestamptz,
  'release_lesson_chunk_media leaves the playback file live'
);


-- ── Member write surface ───────────────────────────────────────────────────────
SELECT tests.set_claims('e0000000-0000-0000-0000-000000000001'::uuid);
SET LOCAL role = 'authenticated';

-- Test 13: no direct inserts — the insert starts paid processing
SELECT throws_ok(
  $$ INSERT INTO public.lessons (collection_id, title, audio_path, "position", status, phase)
     VALUES (70, 'Direct', 'e0000000-0000-0000-0000-000000000001/d.mp3', 9, 'processing', 'transcribing') $$,
  '42501',
  NULL,
  'a member cannot insert a lesson directly'
);

-- Test 14-16: worker-owned columns are off limits
SELECT throws_ok(
  $$ UPDATE public.lessons SET status = 'processing' WHERE id = (SELECT id FROM erin_lesson) $$,
  '42501',
  NULL,
  'a member cannot update status'
);
SELECT throws_ok(
  $$ UPDATE public.lessons SET phase = 'transcribing' WHERE id = (SELECT id FROM erin_lesson) $$,
  '42501',
  NULL,
  'a member cannot update phase'
);
SELECT throws_ok(
  $$ UPDATE public.lessons SET chunks = '[]'::jsonb WHERE id = (SELECT id FROM erin_lesson) $$,
  '42501',
  NULL,
  'a member cannot update chunks'
);

-- Test 17: title and position stay writable
SELECT lives_ok(
  $$ UPDATE public.lessons SET title = 'Renamed', "position" = 42 WHERE id = (SELECT id FROM erin_lesson) $$,
  'a member can update title and position'
);

-- Test 18: ...and they persisted
SELECT is(
  (SELECT title || ':' || "position" FROM public.lessons WHERE id = (SELECT id FROM erin_lesson)),
  'Renamed:42',
  'title and position updates persist'
);

-- Test 19: a lesson moves between the member's own collections
SELECT lives_ok(
  $$ UPDATE public.lessons SET collection_id = 71 WHERE id = (SELECT id FROM erin_lesson) $$,
  'a member can move a lesson to another of their collections'
);

-- Test 20: ...but not into someone else's
SELECT throws_ok(
  $$ UPDATE public.lessons SET collection_id = 60 WHERE id = (SELECT id FROM erin_lesson) $$,
  '42501',
  NULL,
  'a member cannot move a lesson into another member''s collection'
);

-- Test 21: sentences are read-only for members
SELECT throws_ok(
  $$ INSERT INTO public.lesson_sentences (lesson_id, ordinal, start_seconds, end_seconds, text)
     VALUES ((SELECT id FROM erin_lesson), 0, 0, 1, 'forged') $$,
  '42501',
  NULL,
  'a member cannot write lesson_sentences'
);


-- ── set_lesson_chapters ranges ─────────────────────────────────────────────────
SET LOCAL role = 'postgres';
INSERT INTO public.lesson_sentences (lesson_id, ordinal, start_seconds, end_seconds, text, chapter_title)
SELECT (SELECT id FROM erin_lesson), o, o, o + 1, 's' || o,
       CASE o WHEN 0 THEN 'A' WHEN 3 THEN 'C' WHEN 5 THEN 'E' END
  FROM generate_series(0, 5) o;

CREATE TEMP VIEW erin_marks AS
  SELECT string_agg(ordinal || '=' || chapter_title, ',' ORDER BY ordinal) AS marks
    FROM public.lesson_sentences
   WHERE lesson_id = (SELECT id FROM erin_lesson) AND chapter_title IS NOT NULL;

-- Test 22: members can't set chapters
SELECT ok(
  NOT has_function_privilege('authenticated', 'public.set_lesson_chapters(bigint, jsonb, integer, integer)', 'EXECUTE'),
  'authenticated cannot execute set_lesson_chapters'
);

-- Test 23: a window clears only [from, to) before stamping
SET LOCAL role = 'service_role';
SELECT public.set_lesson_chapters((SELECT id FROM erin_lesson), '[{"ordinal": 2, "title": "B"}]'::jsonb, 2, 5);
SET LOCAL role = 'postgres';
SELECT is(
  (SELECT marks FROM erin_marks),
  '0=A,2=B,5=E',
  'set_lesson_chapters clears marks only inside [from, to)'
);

-- Test 24: a null upper bound runs through the end
SET LOCAL role = 'service_role';
SELECT public.set_lesson_chapters((SELECT id FROM erin_lesson), '[]'::jsonb, 3, NULL);
SET LOCAL role = 'postgres';
SELECT is(
  (SELECT marks FROM erin_marks),
  '0=A,2=B',
  'a null to_ordinal clears through the last sentence'
);

-- Test 25: the 2-arg call still replaces every mark
SET LOCAL role = 'service_role';
SELECT public.set_lesson_chapters((SELECT id FROM erin_lesson), '[{"ordinal": 1, "title": "Z"}]'::jsonb);
SET LOCAL role = 'postgres';
SELECT is(
  (SELECT marks FROM erin_marks),
  '1=Z',
  'the 2-arg set_lesson_chapters replaces every mark'
);


-- ── Deleting a lesson still cleans up after itself ─────────────────────────────
-- Test 26: the owner's delete cascades through the sentences they can't write
SELECT tests.set_claims('e0000000-0000-0000-0000-000000000001'::uuid);
SET LOCAL role = 'authenticated';
DELETE FROM public.lessons WHERE id = (SELECT id FROM erin_lesson);
SET LOCAL role = 'postgres';
SELECT is(
  (SELECT count(*)::int FROM public.lesson_sentences WHERE lesson_id = (SELECT id FROM erin_lesson)),
  0,
  'deleting a lesson removes its sentences'
);


SELECT * FROM finish();
ROLLBACK;
