drop function if exists "public"."get_member_decks"(p_today_start timestamp with time zone);

drop function if exists "public"."get_session_decks_and_cards"(p_deck_ids bigint[], p_today_start timestamp with time zone);

drop function if exists "public"."get_study_session_cards"(p_deck_id bigint, p_today_start timestamp with time zone);

drop function if exists "public"."save_deck"(p_deck_id bigint, p_title text, p_description text, p_is_public boolean, p_study_config jsonb, p_cover_config jsonb, p_card_attributes jsonb, p_review_pacing_preset_id bigint, p_pacing_overrides jsonb);

drop function if exists "public"."resolve_deck_pacing"(p_deck_id bigint);

drop type "public"."member_deck";

drop type "public"."resolved_pacing";

alter table "public"."review_pacing_presets" drop column "max_new_per_day";

alter table "public"."review_pacing_presets" drop column "max_reviews_per_day";

set check_function_bodies = off;

create type "public"."member_deck" as ("id" bigint, "created_at" timestamp with time zone, "updated_at" timestamp with time zone, "description" text, "is_public" boolean, "title" text, "member_id" uuid, "member_display_name" text, "tags" text[], "has_image" boolean, "study_config" jsonb, "cover_config" jsonb, "card_attributes" jsonb, "card_count" integer, "due_count" integer, "rank" numeric, "review_pacing_preset_id" bigint, "desired_retention" integer, "learning_steps" text[], "relearning_steps" text[], "leech_threshold" integer, "max_interval" integer, "pacing_overrides" jsonb, "is_locked" boolean, "locked_delete_at" timestamp with time zone);

create type "public"."resolved_pacing" as ("desired_retention" integer, "learning_steps" text[], "relearning_steps" text[], "leech_threshold" integer, "max_interval" integer);

CREATE OR REPLACE FUNCTION public.elapsed_stability_ratio(p_last_review date, p_stability real)
 RETURNS double precision
 LANGUAGE sql
 STABLE
AS $function$
  SELECT CASE
    WHEN p_stability > 0 AND p_last_review IS NOT NULL THEN
      GREATEST(0, EXTRACT(EPOCH FROM (now() - (p_last_review::timestamp AT TIME ZONE 'UTC'))) / 86400.0)::double precision
        / p_stability
  END;
$function$
;

CREATE OR REPLACE FUNCTION public.resolve_deck_pacing(p_deck_id bigint)
 RETURNS public.resolved_pacing
 LANGUAGE sql
 STABLE
AS $function$
  SELECT
    CASE
      WHEN dp.overrides ? 'desired_retention' THEN (dp.overrides->>'desired_retention')::int
      WHEN p.id IS NOT NULL THEN p.desired_retention
      ELSE sys.desired_retention
    END,
    CASE
      WHEN dp.overrides ? 'learning_steps' THEN ARRAY(SELECT jsonb_array_elements_text(dp.overrides->'learning_steps'))
      WHEN p.id IS NOT NULL THEN p.learning_steps
      ELSE sys.learning_steps
    END,
    CASE
      WHEN dp.overrides ? 'relearning_steps' THEN ARRAY(SELECT jsonb_array_elements_text(dp.overrides->'relearning_steps'))
      WHEN p.id IS NOT NULL THEN p.relearning_steps
      ELSE sys.relearning_steps
    END,
    CASE
      WHEN dp.overrides ? 'leech_threshold' THEN (dp.overrides->>'leech_threshold')::int
      WHEN p.id IS NOT NULL THEN p.leech_threshold
      ELSE sys.leech_threshold
    END,
    CASE
      WHEN dp.overrides ? 'max_interval' THEN (dp.overrides->>'max_interval')::int
      WHEN p.id IS NOT NULL THEN p.max_interval
      ELSE sys.max_interval
    END
  FROM public.decks d
  LEFT JOIN public.deck_review_pacing dp ON dp.deck_id = d.id
  LEFT JOIN public.review_pacing_presets p ON p.id = dp.review_pacing_preset_id
  CROSS JOIN (
    SELECT desired_retention, learning_steps, relearning_steps, leech_threshold, max_interval
    FROM public.review_pacing_presets
    WHERE is_system
    LIMIT 1
  ) sys
  WHERE d.id = p_deck_id;
$function$
;

CREATE OR REPLACE FUNCTION public.get_member_decks()
 RETURNS SETOF public.member_deck
 LANGUAGE sql
 STABLE
AS $function$
  SELECT
    d.id,
    d.created_at,
    d.updated_at,
    d.description,
    d.is_public,
    d.title,
    d.member_id,
    m.display_name AS member_display_name,
    d.tags,
    d.has_image,
    d.study_config,
    d.cover_config,
    d.card_attributes,

    (
      SELECT count(*)::int
      FROM public.cards c
      WHERE c.deck_id = d.id
    ) AS card_count,

    CASE WHEN lock.deadline IS NOT NULL THEN 0 ELSE
      stats.new_available + stats.review_available
    END AS due_count,

    d.rank,

    dp.review_pacing_preset_id,

    rp.desired_retention,
    rp.learning_steps,
    rp.relearning_steps,
    rp.leech_threshold,
    rp.max_interval,

    dp.overrides AS pacing_overrides,

    -- Locked flag + deletion date the dashboard renders. Both fall out of the
    -- one deck_lock_deadline read: non-NULL deadline ⇒ locked.
    (lock.deadline IS NOT NULL) AS is_locked,
    lock.deadline AS locked_delete_at

  FROM public.decks d
  LEFT JOIN LATERAL public.member_public_profile(d.member_id) m ON true
  LEFT JOIN public.deck_review_pacing dp ON dp.deck_id = d.id
  CROSS JOIN LATERAL public.resolve_deck_pacing(d.id) AS rp
  CROSS JOIN LATERAL (SELECT public.deck_lock_deadline(d.id) AS deadline) AS lock
  CROSS JOIN LATERAL (
    SELECT
      -- Cards with no reviews row at all = brand-new.
      (
        SELECT count(*)::int
        FROM public.cards c
        LEFT JOIN public.reviews r ON r.card_id = c.id
        WHERE c.deck_id = d.id
          AND r.id IS NULL
      ) AS new_available,

      -- Cards with a reviews row whose due date has passed.
      (
        SELECT count(*)::int
        FROM public.cards c
        JOIN public.reviews r ON r.card_id = c.id
        WHERE c.deck_id = d.id
          AND r.due <= now()
      ) AS review_available
  ) AS stats;
$function$
;

CREATE OR REPLACE FUNCTION public.get_study_session_cards(p_deck_id bigint)
 RETURNS SETOF public.cards_with_images
 LANGUAGE plpgsql
 STABLE
AS $function$
DECLARE
  v_new_available    int;
  v_review_available int;
  v_new_take         int;
  v_review_take      int;
BEGIN
  -- A locked deck yields no study cards at all — study is barred while the
  -- downgrade grace runs, even though the deck stays fully readable/editable.
  IF public.deck_lock_deadline(p_deck_id) IS NOT NULL THEN
    RETURN;
  END IF;

  -- How many new cards exist in this deck (no review row yet).
  SELECT count(*)::int
  INTO v_new_available
  FROM public.cards c
  LEFT JOIN public.reviews r ON r.card_id = c.id
  WHERE c.deck_id = p_deck_id
    AND r.id IS NULL;

  SELECT count(*)::int
  INTO v_review_available
  FROM public.cards c
  JOIN public.reviews r ON r.card_id = c.id
  WHERE c.deck_id = p_deck_id
    AND r.due <= now();

  v_review_take := LEAST(v_review_available, 20 - LEAST(v_new_available, 5));
  v_new_take    := LEAST(v_new_available, 20 - v_review_take);

  RETURN QUERY
  WITH new_queue AS (
    -- row_number() OVER (ORDER BY c.rank) numbers each row 1..v_new_take in
    -- rank order, without collapsing rows the way an aggregate would.
    SELECT c.id, 1 AS bucket, row_number() OVER (ORDER BY c.rank) AS rn
    FROM public.cards c
    LEFT JOIN public.reviews r ON r.card_id = c.id
    WHERE c.deck_id = p_deck_id
      AND r.id IS NULL
    ORDER BY c.rank
    LIMIT v_new_take
  ),
  review_queue AS (
    SELECT c.id, 2 AS bucket, row_number() OVER (
      ORDER BY public.elapsed_stability_ratio(r.last_review, r.stability) DESC NULLS FIRST, r.due, c.rank
    ) AS rn
    FROM public.cards c
    JOIN public.reviews r ON r.card_id = c.id
    WHERE c.deck_id = p_deck_id
      AND r.due <= now()
    ORDER BY public.elapsed_stability_ratio(r.last_review, r.stability) DESC NULLS FIRST, r.due, c.rank
    LIMIT v_review_take
  ),
  queue AS (
    -- Proportional interleave: each bucket's row gets a key in (0, 1] based
    -- on its position within that bucket alone (e.g. new card 2 of 5 → 0.3).
    -- Sorting all rows by that shared key spreads new cards evenly through
    -- the review cards instead of grouping all of one bucket before the other.
    SELECT id, bucket, (rn - 0.5) / NULLIF(v_new_take, 0) AS interleave_key
    FROM new_queue
    UNION ALL
    SELECT id, bucket, (rn - 0.5) / NULLIF(v_review_take, 0) AS interleave_key
    FROM review_queue
  )
  SELECT cwi.*
  FROM public.cards_with_images cwi
  JOIN queue q ON q.id = cwi.id
  ORDER BY q.interleave_key, q.bucket;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.get_session_decks_and_cards(p_deck_ids bigint[])
 RETURNS jsonb
 LANGUAGE sql
 STABLE
AS $function$
  SELECT jsonb_build_object(
    'decks', COALESCE(decks.arr, '[]'::jsonb),
    'cards', COALESCE(cards.arr, '[]'::jsonb),
    'top_up', COALESCE(top_up.arr, '[]'::jsonb)
  )
  FROM
    -- One slim resolved record per requested deck, in requested order. Pacing
    -- comes straight from resolve_deck_pacing so the ladder lives in one place.
    (
      SELECT jsonb_agg(deck_json ORDER BY d.ord) AS arr
      FROM unnest(p_deck_ids) WITH ORDINALITY AS d(deck_id, ord)
      CROSS JOIN LATERAL public.resolve_deck_pacing(d.deck_id) AS rp
      CROSS JOIN LATERAL (
        SELECT jsonb_build_object(
          'id', dk.id,
          'title', dk.title,
          'starting_side', COALESCE(dk.study_config->>'starting_side', 'front'),
          'shuffle', COALESCE((dk.study_config->>'shuffle')::boolean, false),
          'cover_config', dk.cover_config,
          'card_attributes', dk.card_attributes,
          'desired_retention', rp.desired_retention,
          'learning_steps', rp.learning_steps,
          'relearning_steps', rp.relearning_steps,
          'leech_threshold', rp.leech_threshold,
          'max_interval', rp.max_interval
        ) AS deck_json
        FROM public.decks dk
        WHERE dk.id = d.deck_id
          -- A locked deck contributes nothing to a session: no deck record and
          -- (via get_study_session_cards below) no cards.
          AND public.deck_lock_deadline(dk.id) IS NULL
      ) AS deck_row
    ) AS decks,

    -- Merged study queue. Reuse get_study_session_cards per deck (it owns the
    -- caps + partition + interleave logic) via a lateral join over the deck ids.
    -- card_ord is captured over the raw function output — row_number() with an
    -- empty window numbers rows in the order the function emitted them, before
    -- the reviews join can perturb it — so the final ORDER BY reproduces the
    -- selection's order within each deck, decks stitched together by d.ord.
    (
      SELECT jsonb_agg(q.card_json ORDER BY d.ord, q.card_ord) AS arr
      FROM unnest(p_deck_ids) WITH ORDINALITY AS d(deck_id, ord)
      CROSS JOIN LATERAL (
        SELECT
          to_jsonb(sc.card) || jsonb_build_object(
            'review',
            CASE WHEN r.id IS NULL THEN NULL ELSE to_jsonb(r) END
          ) AS card_json,
          sc.card_ord
        FROM (
          SELECT g AS card, row_number() OVER () AS card_ord
          FROM public.get_study_session_cards(d.deck_id) AS g
        ) sc
        LEFT JOIN public.reviews r ON r.card_id = (sc.card).id
      ) AS q
    ) AS cards,

    (
      SELECT jsonb_agg(t.card_json ORDER BY t.ord) AS arr
      FROM (
        SELECT
          to_jsonb(cwi) || jsonb_build_object('review', to_jsonb(r)) AS card_json,
          row_number() OVER (
            ORDER BY public.elapsed_stability_ratio(r.last_review, r.stability) DESC NULLS FIRST, r.due, cwi.rank
          ) AS ord
        FROM public.cards_with_images cwi
        JOIN public.reviews r ON r.card_id = cwi.id
        WHERE cwi.deck_id = ANY(p_deck_ids)
          AND public.deck_lock_deadline(cwi.deck_id) IS NULL
          AND r.due > now()
        ORDER BY public.elapsed_stability_ratio(r.last_review, r.stability) DESC NULLS FIRST, r.due, cwi.rank
        LIMIT 20
      ) AS t
    ) AS top_up;
$function$
;

CREATE OR REPLACE FUNCTION public.save_deck(p_deck_id bigint, p_title text, p_description text, p_is_public boolean, p_study_config jsonb, p_cover_config jsonb, p_card_attributes jsonb, p_review_pacing_preset_id bigint, p_pacing_overrides jsonb)
 RETURNS SETOF public.member_deck
 LANGUAGE plpgsql
AS $function$
DECLARE
  v_deck_id bigint;
BEGIN
  IF p_deck_id IS NULL THEN
    INSERT INTO public.decks (title, description, is_public, study_config, cover_config, card_attributes)
    VALUES (p_title, p_description, p_is_public, p_study_config, p_cover_config, p_card_attributes)
    RETURNING decks.id INTO v_deck_id;
  ELSE
    UPDATE public.decks
    SET title = p_title,
        description = p_description,
        is_public = p_is_public,
        study_config = p_study_config,
        cover_config = p_cover_config,
        card_attributes = p_card_attributes,
        updated_at = now()
    WHERE decks.id = p_deck_id
    RETURNING decks.id INTO v_deck_id;

    IF v_deck_id IS NULL THEN
      RAISE EXCEPTION 'deck % not found or not owned by caller', p_deck_id;
    END IF;
  END IF;

  -- Sidecar carries just the preset link + the overrides bag now; every
  -- per-field override/has_* column collapsed into p_pacing_overrides.
  INSERT INTO public.deck_review_pacing (deck_id, review_pacing_preset_id, overrides)
  VALUES (v_deck_id, p_review_pacing_preset_id, COALESCE(p_pacing_overrides, '{}'::jsonb))
  ON CONFLICT (deck_id) DO UPDATE SET
    review_pacing_preset_id = EXCLUDED.review_pacing_preset_id,
    overrides = EXCLUDED.overrides;

  RETURN QUERY SELECT * FROM public.get_member_decks() gmd WHERE gmd.id = v_deck_id;
END;
$function$
;

UPDATE public.deck_review_pacing
SET overrides = overrides - 'max_reviews_per_day' - 'max_new_per_day'
WHERE overrides ?| ARRAY['max_reviews_per_day', 'max_new_per_day'];
