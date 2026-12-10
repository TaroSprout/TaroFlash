drop function if exists "public"."get_member_card_count"(p_member_id uuid, p_now timestamp with time zone, p_only_due_cards boolean);

drop function if exists "public"."save_deck"(p_deck_id bigint, p_title text, p_description text, p_is_public boolean, p_study_config jsonb, p_cover_config jsonb, p_card_attributes jsonb, p_review_pacing_preset_id bigint, p_pacing_overrides jsonb);

drop function if exists "public"."get_member_decks"();

drop type "public"."member_deck";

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
    pacing_overrides              jsonb,
    is_locked                     boolean,
    locked_delete_at              timestamp with time zone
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

    dp.overrides AS pacing_overrides,

    (lock.deadline IS NOT NULL) AS is_locked,
    lock.deadline AS locked_delete_at

  FROM public.decks d
  LEFT JOIN LATERAL public.member_public_profile(d.member_id) m ON true
  LEFT JOIN public.deck_review_pacing dp ON dp.deck_id = d.id
  CROSS JOIN LATERAL public.resolve_deck_pacing(d.id) AS rp
  CROSS JOIN LATERAL (SELECT public.deck_lock_deadline(d.id) AS deadline) AS lock;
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
