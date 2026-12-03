-- Hand-organized declarative schema (by domain). Edit freely — this file is the
-- canonical definition. Run `supabase db diff -f <name>` after editing to
-- produce the migration.
SET check_function_bodies = false;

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
$$;


ALTER FUNCTION public.get_member_decks() OWNER TO postgres;


GRANT ALL ON FUNCTION public.get_member_decks() TO anon;
GRANT ALL ON FUNCTION public.get_member_decks() TO authenticated;
GRANT ALL ON FUNCTION public.get_member_decks() TO service_role;
