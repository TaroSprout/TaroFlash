-- Hand-organized declarative schema (by domain). Edit freely — this file is the
-- canonical definition. Run `supabase db diff -f <name>` after editing to
-- produce the migration.
SET check_function_bodies = false;

CREATE FUNCTION public.get_study_session_cards(p_deck_id bigint) RETURNS SETOF public.cards_with_images
    LANGUAGE plpgsql STABLE
    AS $$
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

  v_review_take := LEAST(v_review_available, 20 - LEAST(v_new_available, 5));
  v_new_take    := LEAST(v_new_available, 20 - v_review_take);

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
$$;


ALTER FUNCTION public.get_study_session_cards(p_deck_id bigint) OWNER TO postgres;


GRANT ALL ON FUNCTION public.get_study_session_cards(p_deck_id bigint) TO anon;
GRANT ALL ON FUNCTION public.get_study_session_cards(p_deck_id bigint) TO authenticated;
GRANT ALL ON FUNCTION public.get_study_session_cards(p_deck_id bigint) TO service_role;
