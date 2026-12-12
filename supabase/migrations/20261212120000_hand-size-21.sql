set check_function_bodies = off;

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
  IF public.deck_lock_deadline(p_deck_id) IS NOT NULL THEN
    RETURN;
  END IF;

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

  v_review_take := LEAST(v_review_available, 21 - LEAST(v_new_available, 5));
  v_new_take    := LEAST(v_new_available, 21 - v_review_take);

  RETURN QUERY
  WITH new_queue AS (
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
          AND public.deck_lock_deadline(dk.id) IS NULL
      ) AS deck_row
    ) AS decks,

    (
      SELECT jsonb_agg(q.card_json ORDER BY d.ord, q.card_ord) AS arr
      FROM unnest(p_deck_ids) WITH ORDINALITY AS d(deck_id, ord)
      CROSS JOIN LATERAL (
        SELECT
          to_jsonb(sc.card) || jsonb_build_object(
            'review',
            CASE WHEN r.id IS NULL THEN NULL ELSE to_jsonb(r) END,
            'mods',
            COALESCE((
              SELECT jsonb_agg(jsonb_build_object('key', m.key, 'temporary', m.temporary) ORDER BY m.key)
              FROM public.card_mods m WHERE m.card_id = (sc.card).id
            ), '[]'::jsonb),
            'last_rating',
            (
              SELECT l.rating FROM public.review_logs l
              WHERE l.card_id = (sc.card).id
              ORDER BY l.review DESC, l.id DESC LIMIT 1
            )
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
      SELECT jsonb_agg(
        to_jsonb(cwi) || jsonb_build_object(
          'review', to_jsonb(r),
          'mods', COALESCE((
            SELECT jsonb_agg(jsonb_build_object('key', m.key, 'temporary', m.temporary) ORDER BY m.key)
            FROM public.card_mods m WHERE m.card_id = cwi.id
          ), '[]'::jsonb),
          'last_rating', (
            SELECT l.rating FROM public.review_logs l
            WHERE l.card_id = cwi.id
            ORDER BY l.review DESC, l.id DESC LIMIT 1
          )
        )
        ORDER BY pick.ord
      ) AS arr
      FROM (
        SELECT
          banded.card_id,
          row_number() OVER (ORDER BY banded.pick_key, banded.band) AS ord
        FROM (
          SELECT
            ranked.card_id,
            ranked.band,
            (row_number() OVER (PARTITION BY ranked.band ORDER BY ranked.weakness) - 0.5)
              / CASE ranked.band WHEN 2 THEN 0.4 ELSE 0.3 END AS pick_key
          FROM (
            SELECT
              c.id AS card_id,
              row_number() OVER w AS weakness,
              ntile(3) OVER w AS band
            FROM public.cards c
            JOIN public.reviews rv ON rv.card_id = c.id
            WHERE c.deck_id = ANY(p_deck_ids)
              AND public.deck_lock_deadline(c.deck_id) IS NULL
              AND rv.due > now()
            WINDOW w AS (
              ORDER BY public.elapsed_stability_ratio(rv.last_review, rv.stability) DESC NULLS FIRST, rv.due, c.rank
            )
          ) AS ranked
        ) AS banded
        ORDER BY banded.pick_key, banded.band
        LIMIT 21
      ) AS pick
      JOIN public.cards_with_images cwi ON cwi.id = pick.card_id
      JOIN public.reviews r ON r.card_id = cwi.id
    ) AS top_up;
$function$
;
