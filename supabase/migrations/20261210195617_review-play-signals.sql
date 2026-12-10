alter table "public"."review_logs" add column "answer_ms" integer;

alter table "public"."review_logs" add column "flip_backs" smallint;

alter table "public"."review_logs" add column "help_used" boolean;

alter table "public"."review_logs" add column "swipe_crossed_fail" boolean;

alter table "public"."review_logs" add column "swipe_straightness" real;

alter table "public"."review_logs" add column "swipe_velocity" real;

alter table "public"."review_logs" add column "think_ms" integer;

set check_function_bodies = off;

alter type "public"."review_log_entry" add attribute "think_ms" integer;

alter type "public"."review_log_entry" add attribute "answer_ms" integer;

alter type "public"."review_log_entry" add attribute "flip_backs" smallint;

alter type "public"."review_log_entry" add attribute "swipe_crossed_fail" boolean;

alter type "public"."review_log_entry" add attribute "swipe_velocity" real;

alter type "public"."review_log_entry" add attribute "swipe_straightness" real;

alter type "public"."review_log_entry" add attribute "help_used" boolean;

CREATE OR REPLACE FUNCTION public.save_review(p_card_id bigint, p_card public.review_card_state, p_log public.review_log_entry, p_session_id uuid DEFAULT NULL::uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  v_uid uuid := public.active_member_id();
  v_log_id bigint;
  v_log_review timestamptz;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.cards
    WHERE id = p_card_id AND member_id = v_uid
  ) THEN
    RAISE EXCEPTION 'Card not found or not owned by user';
  END IF;

  IF p_session_id IS NOT NULL THEN
    PERFORM pg_advisory_xact_lock(hashtextextended(format('save_review:%s:%s', p_session_id, p_card_id), 0));

    SELECT id, review INTO v_log_id, v_log_review
    FROM public.review_logs
    WHERE member_id = v_uid AND card_id = p_card_id AND session_id = p_session_id
    ORDER BY review DESC
    LIMIT 1;

    IF v_log_review > (p_log).review THEN
      RETURN;
    END IF;
  END IF;

  DELETE FROM public.card_mods
  WHERE card_id = p_card_id AND member_id = v_uid AND temporary;

  INSERT INTO public.reviews (
    card_id, member_id,
    due, stability, difficulty, elapsed_days,
    scheduled_days, reps, lapses, last_review, state, learning_steps
  )
  VALUES (
    p_card_id, v_uid,
    (p_card).due, (p_card).stability, (p_card).difficulty, (p_card).elapsed_days,
    (p_card).scheduled_days, (p_card).reps, (p_card).lapses, (p_card).last_review, (p_card).state,
    COALESCE((p_card).learning_steps, 0)
  )
  ON CONFLICT (card_id) DO UPDATE SET
    due            = EXCLUDED.due,
    stability      = EXCLUDED.stability,
    difficulty     = EXCLUDED.difficulty,
    elapsed_days   = EXCLUDED.elapsed_days,
    scheduled_days = EXCLUDED.scheduled_days,
    reps           = EXCLUDED.reps,
    lapses         = EXCLUDED.lapses,
    last_review    = EXCLUDED.last_review,
    state          = EXCLUDED.state,
    learning_steps = EXCLUDED.learning_steps;

  IF p_session_id IS NOT NULL THEN
    INSERT INTO public.study_sessions (id, member_id)
    VALUES (p_session_id, v_uid)
    ON CONFLICT (id) DO NOTHING;
  END IF;

  IF v_log_id IS NOT NULL THEN
    UPDATE public.review_logs SET
      rating         = (p_log).rating,
      state          = (p_log).state,
      due            = (p_log).due,
      stability      = (p_log).stability,
      difficulty     = (p_log).difficulty,
      scheduled_days = (p_log).scheduled_days,
      review         = (p_log).review,
      think_ms           = (p_log).think_ms,
      answer_ms          = (p_log).answer_ms,
      flip_backs         = (p_log).flip_backs,
      swipe_crossed_fail = (p_log).swipe_crossed_fail,
      swipe_velocity     = (p_log).swipe_velocity,
      swipe_straightness = (p_log).swipe_straightness,
      help_used          = (p_log).help_used
    WHERE id = v_log_id;
    RETURN;
  END IF;

  INSERT INTO public.review_logs (
    card_id, member_id,
    rating, state, due,
    stability, difficulty,
    scheduled_days,
    review,
    session_id,
    think_ms, answer_ms, flip_backs,
    swipe_crossed_fail, swipe_velocity, swipe_straightness,
    help_used
  )
  VALUES (
    p_card_id, v_uid,
    (p_log).rating, (p_log).state, (p_log).due,
    (p_log).stability, (p_log).difficulty,
    (p_log).scheduled_days,
    (p_log).review,
    p_session_id,
    (p_log).think_ms, (p_log).answer_ms, (p_log).flip_backs,
    (p_log).swipe_crossed_fail, (p_log).swipe_velocity, (p_log).swipe_straightness,
    (p_log).help_used
  )
  ON CONFLICT (member_id, card_id, review) DO NOTHING;
END;
$function$
;


