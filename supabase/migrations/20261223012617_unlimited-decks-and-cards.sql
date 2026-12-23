drop trigger if exists "enforce_deck_card_limit_on_insert" on "public"."cards";

drop trigger if exists "enforce_deck_card_limit_on_update" on "public"."cards";

drop trigger if exists "enforce_deck_limit_on_insert" on "public"."decks";

drop policy "members can update their own non-privileged fields" on "public"."members";

drop function if exists "public"."assert_deck_card_limits"(p_deck_ids bigint[]);

drop function if exists "public"."begin_downgrade_grace"(p_member_id uuid);

drop function if exists "public"."clear_downgrade_grace"(p_member_id uuid);

drop function if exists "public"."deck_lock_deadline"(p_deck_id bigint);

drop function if exists "public"."enforce_deck_card_limit_on_insert"();

drop function if exists "public"."enforce_deck_card_limit_on_update"();

drop function if exists "public"."enforce_member_deck_limit"();

drop function if exists "public"."purge_downgraded_decks"();

drop function if exists "public"."save_deck"(p_deck_id bigint, p_title text, p_description text, p_is_public boolean, p_study_config jsonb, p_cover_config jsonb, p_card_attributes jsonb, p_review_pacing_preset_id bigint, p_pacing_overrides jsonb);

drop function if exists "public"."get_member_decks"();

drop type "public"."member_deck";

alter table "public"."members" drop column "downgrade_delete_at";

alter table "public"."plans" drop column "cards_per_deck_limit";

alter table "public"."plans" drop column "deck_limit";

set check_function_bodies = off;

CREATE TYPE public.member_deck AS (
    id                            bigint,
    created_at                    timestamp with time zone,
    updated_at                    timestamp with time zone,
    description                   text,
    is_public                     boolean,
    title                         text,
    member_id                     uuid,
    member_display_name           text,
    tags                          text[],
    has_image                     boolean,
    study_config                  jsonb,
    cover_config                  jsonb,
    card_attributes               jsonb,
    card_count                    integer,
    rank                          numeric,
    review_pacing_preset_id       bigint,
    desired_retention             integer,
    learning_steps                text[],
    relearning_steps              text[],
    leech_threshold               integer,
    max_interval                  integer,
    pacing_overrides              jsonb
);


ALTER TYPE public.member_deck OWNER TO postgres;

CREATE FUNCTION public.get_member_decks() RETURNS SETOF public.member_deck
    LANGUAGE sql STABLE
    AS $$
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

    d.rank,

    dp.review_pacing_preset_id,

    rp.desired_retention,
    rp.learning_steps,
    rp.relearning_steps,
    rp.leech_threshold,
    rp.max_interval,

    dp.overrides AS pacing_overrides

  FROM public.decks d
  LEFT JOIN LATERAL public.member_public_profile(d.member_id) m ON true
  LEFT JOIN public.deck_review_pacing dp ON dp.deck_id = d.id
  CROSS JOIN LATERAL public.resolve_deck_pacing(d.id) AS rp;
$$;


ALTER FUNCTION public.get_member_decks() OWNER TO postgres;


GRANT ALL ON FUNCTION public.get_member_decks() TO anon;
GRANT ALL ON FUNCTION public.get_member_decks() TO authenticated;
GRANT ALL ON FUNCTION public.get_member_decks() TO service_role;

CREATE FUNCTION public.save_deck(p_deck_id bigint, p_title text, p_description text, p_is_public boolean, p_study_config jsonb, p_cover_config jsonb, p_card_attributes jsonb, p_review_pacing_preset_id bigint, p_pacing_overrides jsonb) RETURNS SETOF public.member_deck
    LANGUAGE plpgsql
    AS $$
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

  INSERT INTO public.deck_review_pacing (deck_id, review_pacing_preset_id, overrides)
  VALUES (v_deck_id, p_review_pacing_preset_id, COALESCE(p_pacing_overrides, '{}'::jsonb))
  ON CONFLICT (deck_id) DO UPDATE SET
    review_pacing_preset_id = EXCLUDED.review_pacing_preset_id,
    overrides = EXCLUDED.overrides;

  RETURN QUERY SELECT * FROM public.get_member_decks() gmd WHERE gmd.id = v_deck_id;
END;
$$;


ALTER FUNCTION public.save_deck(p_deck_id bigint, p_title text, p_description text, p_is_public boolean, p_study_config jsonb, p_cover_config jsonb, p_card_attributes jsonb, p_review_pacing_preset_id bigint, p_pacing_overrides jsonb) OWNER TO postgres;


GRANT ALL ON FUNCTION public.save_deck(p_deck_id bigint, p_title text, p_description text, p_is_public boolean, p_study_config jsonb, p_cover_config jsonb, p_card_attributes jsonb, p_review_pacing_preset_id bigint, p_pacing_overrides jsonb) TO anon;
GRANT ALL ON FUNCTION public.save_deck(p_deck_id bigint, p_title text, p_description text, p_is_public boolean, p_study_config jsonb, p_cover_config jsonb, p_card_attributes jsonb, p_review_pacing_preset_id bigint, p_pacing_overrides jsonb) TO authenticated;
GRANT ALL ON FUNCTION public.save_deck(p_deck_id bigint, p_title text, p_description text, p_is_public boolean, p_study_config jsonb, p_cover_config jsonb, p_card_attributes jsonb, p_review_pacing_preset_id bigint, p_pacing_overrides jsonb) TO service_role;

CREATE OR REPLACE FUNCTION public.get_session_decks_and_cards(p_deck_ids bigint[])
 RETURNS jsonb
 LANGUAGE sql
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
            (row_number() OVER (PARTITION BY ranked.band ORDER BY random()) - 0.5)
              / CASE ranked.band WHEN 2 THEN 0.4 ELSE 0.3 END AS pick_key
          FROM (
            SELECT
              c.id AS card_id,
              ntile(3) OVER (ORDER BY rv.stability NULLS FIRST, c.rank) AS band
            FROM public.cards c
            JOIN public.reviews rv ON rv.card_id = c.id
            WHERE c.deck_id = ANY(p_deck_ids)
              AND rv.due > now()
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

  create policy "members can update their own non-privileged fields"
  on "public"."members"
  as permissive
  for update
  to authenticated
using ((( SELECT public.active_member_id() AS active_member_id) = id))
with check (((( SELECT public.active_member_id() AS active_member_id) = id) AND (role = ( SELECT members_1.role
   FROM public.members members_1
  WHERE (members_1.id = auth.uid()))) AND (plan = ( SELECT members_1.plan
   FROM public.members members_1
  WHERE (members_1.id = auth.uid()))) AND (NOT (stripe_customer_id IS DISTINCT FROM ( SELECT members_1.stripe_customer_id
   FROM public.members members_1
  WHERE (members_1.id = auth.uid())))) AND (NOT (stripe_subscription_id IS DISTINCT FROM ( SELECT members_1.stripe_subscription_id
   FROM public.members members_1
  WHERE (members_1.id = auth.uid())))) AND (NOT (delete_at IS DISTINCT FROM ( SELECT members_1.delete_at
   FROM public.members members_1
  WHERE (members_1.id = auth.uid()))))));



