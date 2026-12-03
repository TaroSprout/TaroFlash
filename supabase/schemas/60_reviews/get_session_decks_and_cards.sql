-- Hand-organized declarative schema (by domain). Edit freely — this file is the
-- canonical definition. Run `supabase db diff -f <name>` after editing to
-- produce the migration.
SET check_function_bodies = false;

-- SECURITY INVOKER (the default): RLS on decks/cards/reviews runs as the caller,
-- so a member only ever sees their own rows even if they pass a foreign deck id.
CREATE FUNCTION public.get_session_decks_and_cards(p_deck_ids bigint[]) RETURNS jsonb
    LANGUAGE sql STABLE
    AS $$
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
$$;


ALTER FUNCTION public.get_session_decks_and_cards(p_deck_ids bigint[]) OWNER TO postgres;


GRANT ALL ON FUNCTION public.get_session_decks_and_cards(p_deck_ids bigint[]) TO anon;
GRANT ALL ON FUNCTION public.get_session_decks_and_cards(p_deck_ids bigint[]) TO authenticated;
GRANT ALL ON FUNCTION public.get_session_decks_and_cards(p_deck_ids bigint[]) TO service_role;
