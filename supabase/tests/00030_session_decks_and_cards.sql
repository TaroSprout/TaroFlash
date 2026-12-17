-- =============================================================================
-- resolve_deck_pacing (direct) + get_session_decks_and_cards RPC
--
-- Covers [obligation]:
--   1. resolve_deck_pacing ladder, called directly (not via get_member_decks):
--      pinned override wins (including pinned-null = uncapped for caps),
--      else linked preset, else system preset.
--   2. get_session_decks_and_cards returns decks in the requested order.
--   3. get_session_decks_and_cards returns cards grouped by deck, in requested
--      deck order, with each card's review embedded (null when unreviewed).
--   4. RLS runs as invoker — a member requesting a foreign deck id gets no
--      rows for that deck (neither in decks nor cards).
-- =============================================================================

BEGIN;

SELECT plan(25);

-- ── Setup ─────────────────────────────────────────────────────────────────────

SELECT tests.create_user('c1111111-1111-1111-1111-111111111111'::uuid, 'carol_session');
SELECT tests.create_user('d2222222-2222-2222-2222-222222222222'::uuid, 'dave_session');

SELECT tests.set_claims('c1111111-1111-1111-1111-111111111111'::uuid);
SET LOCAL role = 'authenticated';

INSERT INTO public.review_pacing_presets (id, name, desired_retention, learning_steps, relearning_steps, max_interval)
VALUES (9600, 'Session Test Preset', 93, ARRAY['2m'], ARRAY['20m'], 120);

-- Deck 400: no preset, no override -> resolves to the system preset entirely.
INSERT INTO public.decks (id, title, is_public) VALUES (400, 'No preset, no override', false);

-- Deck 401: linked to the custom preset, with desired_retention pinned via
-- override (wins over the preset) and max_interval pinned to null (uncapped,
-- winning over the preset's own numeric cap of 120).
INSERT INTO public.decks (id, title, is_public) VALUES (401, 'Preset + pinned override + pinned-null cap', false);
INSERT INTO public.deck_review_pacing (deck_id, review_pacing_preset_id, overrides)
VALUES (401, 9600, '{"desired_retention": 99, "max_interval": null}'::jsonb);

INSERT INTO public.cards (id, deck_id, front_text, back_text, rank) VALUES
  (4000, 400, 'D400 Q1', 'A1', 1000),
  (4001, 400, 'D400 Q2', 'A2', 2000),
  (4010, 401, 'D401 Q1', 'A1', 1000);

-- 4000 has an existing review (embedded, not null); 4001 and 4010 are new
-- (unreviewed) — their embedded review must be null.
INSERT INTO public.reviews (id, card_id, due, stability, difficulty)
VALUES (500, 4000, now() - interval '1 day', 1.0, 5.0);

-- Deck 403: explicit starting_side: 'random' — proves the RPC passes the
-- value through verbatim rather than coercing it to a boolean-derived side.
INSERT INTO public.decks (id, title, is_public, study_config)
VALUES (403, 'Random starting side', false, '{"starting_side": "random"}'::jsonb);

INSERT INTO public.decks (id, title, is_public) VALUES (404, 'Top-up deck A', false);
INSERT INTO public.cards (id, deck_id, front_text, back_text, rank)
SELECT 4400 + gs, 404, 'Due ' || gs, '', gs * 1000
FROM generate_series(0, 4) AS gs;
INSERT INTO public.reviews (card_id, due, stability, difficulty, last_review)
SELECT 4400 + gs, now() - interval '1 day', 1.0, 5.0, current_date - 3
FROM generate_series(0, 4) AS gs;
INSERT INTO public.cards (id, deck_id, front_text, back_text, rank) VALUES
  (4410, 404, 'Ratio 3', '', 10000),
  (4411, 404, 'Ratio 0.3', '', 11000),
  (4412, 404, 'Ratio 1.5', '', 12000),
  (4420, 404, 'New', '', 20000);
INSERT INTO public.reviews (card_id, due, stability, difficulty, last_review) VALUES
  (4410, now() + interval '1 day', 1.0, 5.0, current_date - 3),
  (4411, now() + interval '1 day', 10.0, 5.0, current_date - 3),
  (4412, now() + interval '1 day', 2.0, 5.0, current_date - 3);

INSERT INTO public.decks (id, title, is_public) VALUES (405, 'Top-up deck B', false);
INSERT INTO public.cards (id, deck_id, front_text, back_text, rank) VALUES
  (4510, 405, 'Ratio 2', '', 1000),
  (4511, 405, 'Ratio 0.01', '', 2000);
INSERT INTO public.reviews (card_id, due, stability, difficulty, last_review) VALUES
  (4510, now() + interval '1 day', 1.0, 5.0, current_date - 2),
  (4511, now() + interval '1 day', 100.0, 5.0, current_date - 1);

INSERT INTO public.decks (id, title, is_public) VALUES (406, 'Top-up overflow deck', false);
INSERT INTO public.cards (id, deck_id, front_text, back_text, rank)
SELECT 4600 + gs, 406, 'Later ' || gs, '', gs * 1000
FROM generate_series(1, 24) AS gs;
INSERT INTO public.reviews (card_id, due, stability, difficulty, last_review)
SELECT 4600 + gs, now() + interval '1 day', gs::real, 5.0, current_date - gs * gs
FROM generate_series(1, 24) AS gs;

SET LOCAL role = 'postgres';
INSERT INTO public.review_logs (card_id, member_id, rating, state, due, review) VALUES
  (4000, 'c1111111-1111-1111-1111-111111111111', 1, 2, now() - interval '3 days', now() - interval '4 days'),
  (4000, 'c1111111-1111-1111-1111-111111111111', 3, 2, now() - interval '1 day', now() - interval '2 days'),
  (4010, 'c1111111-1111-1111-1111-111111111111', 3, 2, now() - interval '3 days', now() - interval '4 days'),
  (4010, 'c1111111-1111-1111-1111-111111111111', 1, 3, now() - interval '1 day', now() - interval '2 days'),
  (4410, 'c1111111-1111-1111-1111-111111111111', 1, 3, now() + interval '1 day', now() - interval '1 day');

-- Dave has his own deck — used to confirm RLS isolation.
SET LOCAL role = 'postgres';
SELECT tests.set_claims('d2222222-2222-2222-2222-222222222222'::uuid);
SET LOCAL role = 'authenticated';
INSERT INTO public.decks (id, title, is_public) VALUES (402, 'Dave Deck', false);
INSERT INTO public.cards (id, deck_id, front_text, back_text, rank) VALUES
  (4020, 402, 'Dave Q', 'Dave A', 1000);


-- ── resolve_deck_pacing ladder, called directly [obligation] ─────────────────

SET LOCAL role = 'postgres';
SELECT tests.set_claims('c1111111-1111-1111-1111-111111111111'::uuid);
SET LOCAL role = 'authenticated';

-- Test 1: deck 400 (no preset, no override) desired_retention resolves to the
-- system preset when calling resolve_deck_pacing directly.
SELECT is(
  (SELECT (public.resolve_deck_pacing(400)).desired_retention),
  90,
  'resolve_deck_pacing(400) desired_retention resolves to the system preset [obligation]'
);

-- Test 2: deck 401's pinned desired_retention override (99) wins over the
-- linked preset's own value (93).
SELECT is(
  (SELECT (public.resolve_deck_pacing(401)).desired_retention),
  99,
  'resolve_deck_pacing(401) desired_retention resolves to the pinned override, not the linked preset [obligation]'
);

-- Test 3: deck 401's unpinned learning_steps still resolves to the linked
-- preset's value — proves the pin is scoped to the one field.
SELECT is(
  (SELECT (public.resolve_deck_pacing(401)).learning_steps),
  ARRAY['2m'],
  'resolve_deck_pacing(401) learning_steps (unpinned) resolves to the linked preset [obligation]'
);

-- Test 4 [obligation]: deck 401's pinned-null max_interval override wins over
-- the linked preset's own numeric cap (120) — resolves to NULL (uncapped).
SELECT is(
  (SELECT (public.resolve_deck_pacing(401)).max_interval),
  NULL::int,
  'resolve_deck_pacing(401) pinned-null max_interval override resolves to NULL, not the preset''s cap [obligation]'
);

-- ── get_session_decks_and_cards — deck order [obligation] ────────────────────

-- Test 6: decks come back in the requested order (401 first, then 400), not
-- id order or insertion order.
SELECT is(
  (
    SELECT jsonb_agg(d->>'id')
    FROM jsonb_array_elements(
      (public.get_session_decks_and_cards(ARRAY[401, 400]))->'decks'
    ) AS d
  ),
  '["401", "400"]'::jsonb,
  'get_session_decks_and_cards returns decks in the requested order [obligation]'
);

-- Test 7: the resolved deck record carries resolve_deck_pacing's ladder
-- output, not raw deck columns — deck 401's desired_retention is the pinned
-- override (99), proving the RPC's per-deck resolution reuses the same
-- shared resolver.
SELECT is(
  (
    SELECT (d->>'desired_retention')::int
    FROM jsonb_array_elements(
      (public.get_session_decks_and_cards(ARRAY[401]))->'decks'
    ) AS d
  ),
  99,
  'get_session_decks_and_cards deck record resolves pacing via resolve_deck_pacing [obligation]'
);

SELECT is(
  (
    SELECT jsonb_agg((c->>'id')::int)
    FROM jsonb_array_elements(
      (public.get_session_decks_and_cards(ARRAY[401, 400]))->'cards'
    ) AS c
  ),
  '[4010, 4001, 4000]'::jsonb,
  'get_session_decks_and_cards groups cards by deck in the requested deck order [obligation]'
);

-- Test 9 [obligation]: each card's review is embedded — null for an
-- unreviewed card (4001), non-null for a card with an existing review (4000).
SELECT is(
  (
    SELECT c->'review'
    FROM jsonb_array_elements(
      (public.get_session_decks_and_cards(ARRAY[400]))->'cards'
    ) AS c
    WHERE (c->>'id')::int = 4001
  ),
  'null'::jsonb,
  'get_session_decks_and_cards embeds a null review for an unreviewed card [obligation]'
);

SELECT ok(
  (
    SELECT c->'review' IS NOT NULL AND (c->'review')->>'id' IS NOT NULL
    FROM jsonb_array_elements(
      (public.get_session_decks_and_cards(ARRAY[400]))->'cards'
    ) AS c
    WHERE (c->>'id')::int = 4000
  ),
  'get_session_decks_and_cards embeds the real review row for a reviewed card [obligation]'
);


-- ── starting_side pass-through [obligation] ──────────────────────────────────

-- Test 13 [obligation]: the resolved deck record carries starting_side, not
-- the retired flip_cards key.
SELECT is(
  (
    SELECT (d->>'starting_side')
    FROM jsonb_array_elements(
      (public.get_session_decks_and_cards(ARRAY[400]))->'decks'
    ) AS d
  ),
  'front',
  'get_session_decks_and_cards deck record carries starting_side [obligation]'
);

SELECT ok(
  NOT (
    SELECT d ? 'flip_cards'
    FROM jsonb_array_elements(
      (public.get_session_decks_and_cards(ARRAY[400]))->'decks'
    ) AS d
  ),
  'get_session_decks_and_cards deck record no longer carries flip_cards [obligation]'
);

-- Test 14 [obligation]: 'random' passes through verbatim, not coerced to
-- 'front'/'back'.
SELECT is(
  (
    SELECT (d->>'starting_side')
    FROM jsonb_array_elements(
      (public.get_session_decks_and_cards(ARRAY[403]))->'decks'
    ) AS d
  ),
  'random',
  'get_session_decks_and_cards passes starting_side: "random" through verbatim [obligation]'
);

-- ── RLS as invoker [obligation] ──────────────────────────────────────────────

-- Test 10 [obligation]: Carol requesting Dave's deck (402) alongside her own
-- (400) gets no rows for Dave's deck in either decks or cards — RLS runs as
-- invoker, scoping every embedded table to Carol's own rows.
SELECT is(
  (
    SELECT count(*)::int
    FROM jsonb_array_elements(
      (public.get_session_decks_and_cards(ARRAY[400, 402]))->'decks'
    ) AS d
    WHERE (d->>'id')::int = 402
  ),
  0,
  'get_session_decks_and_cards: a foreign deck id yields no rows in decks (RLS as invoker) [obligation]'
);

SELECT is(
  (
    SELECT count(*)::int
    FROM jsonb_array_elements(
      (public.get_session_decks_and_cards(ARRAY[400, 402]))->'cards'
    ) AS c
    WHERE (c->>'deck_id')::int = 402
  ),
  0,
  'get_session_decks_and_cards: a foreign deck id yields no rows in cards (RLS as invoker) [obligation]'
);

-- Test 11: Carol's own deck's cards are still returned when a foreign deck id
-- is mixed into the same request — the foreign id doesn't blank the whole
-- response.
SELECT is(
  (
    SELECT count(*)::int
    FROM jsonb_array_elements(
      (public.get_session_decks_and_cards(ARRAY[400, 402]))->'cards'
    ) AS c
    WHERE (c->>'deck_id')::int = 400
  ),
  2,
  'get_session_decks_and_cards: the caller''s own deck cards are unaffected by a foreign id in the same request'
);

-- Test 12: requesting only a foreign deck id returns empty decks and cards
-- arrays (not an error).
SELECT is(
  (public.get_session_decks_and_cards(ARRAY[402])),
  '{"decks": [], "cards": [], "top_up": []}'::jsonb,
  'get_session_decks_and_cards requesting only a foreign deck id returns empty arrays, not an error [obligation]'
);

SELECT is(
  (
    SELECT jsonb_agg((c->>'id')::int ORDER BY (c->>'id')::int)
    FROM jsonb_array_elements(
      (public.get_session_decks_and_cards(ARRAY[404, 405]))->'top_up'
    ) AS c
  ),
  '[4410, 4411, 4412, 4510, 4511]'::jsonb,
  'top_up holds only not-yet-due cards, merged across decks'
);

SELECT ok(
  (
    SELECT bool_and(jsonb_typeof(c->'review') = 'object')
    FROM jsonb_array_elements(
      (public.get_session_decks_and_cards(ARRAY[404, 405]))->'top_up'
    ) AS c
  ),
  'top_up cards embed their review row'
);

SELECT is(
  jsonb_array_length((public.get_session_decks_and_cards(ARRAY[406]))->'top_up'),
  21,
  'top_up is capped at 21 cards'
);

SELECT is(
  (
    SELECT jsonb_build_array(
      count(*) FILTER (WHERE (c->>'id')::int BETWEEN 4601 AND 4608),
      count(*) FILTER (WHERE (c->>'id')::int BETWEEN 4609 AND 4616),
      count(*) FILTER (WHERE (c->>'id')::int BETWEEN 4617 AND 4624)
    )
    FROM jsonb_array_elements((public.get_session_decks_and_cards(ARRAY[406]))->'top_up') AS c
  ),
  '[7, 8, 6]'::jsonb,
  'top_up takes a fixed share from the weak, middling and strong memory-strength bands'
);

SELECT is(
  (
    SELECT count(DISTINCT (c->>'id')::int)::int
    FROM generate_series(1, 50) AS draw
    CROSS JOIN LATERAL jsonb_array_elements(
      (public.get_session_decks_and_cards(ARRAY[406 + 0 * draw]))->'top_up'
    ) AS c
  ),
  24,
  'top_up picks at random within each band, so every not-yet-due card can come up'
);

SELECT is(
  (
    SELECT (c->>'last_rating')::int
    FROM jsonb_array_elements((public.get_session_decks_and_cards(ARRAY[400]))->'cards') AS c
    WHERE (c->>'id')::int = 4000
  ),
  3,
  'last_rating is the latest review''s rating, not an older fail'
);

SELECT is(
  (
    SELECT (c->>'last_rating')::int
    FROM jsonb_array_elements((public.get_session_decks_and_cards(ARRAY[401]))->'cards') AS c
    WHERE (c->>'id')::int = 4010
  ),
  1,
  'last_rating is 1 when the latest review was a fail'
);

SELECT is(
  (
    SELECT c->'last_rating'
    FROM jsonb_array_elements((public.get_session_decks_and_cards(ARRAY[400]))->'cards') AS c
    WHERE (c->>'id')::int = 4001
  ),
  'null'::jsonb,
  'last_rating is null for a card with no review logs'
);

SELECT is(
  (
    SELECT (c->>'last_rating')::int
    FROM jsonb_array_elements((public.get_session_decks_and_cards(ARRAY[404, 405]))->'top_up') AS c
    WHERE (c->>'id')::int = 4410
  ),
  1,
  'top_up cards carry their last_rating'
);

SELECT * FROM finish();
ROLLBACK;
