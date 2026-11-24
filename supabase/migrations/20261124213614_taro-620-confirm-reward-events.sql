
  create table "public"."reward_events" (
    "member_id" uuid not null,
    "id" uuid not null,
    "type" text not null,
    "occurred_at" timestamp with time zone not null,
    "payload" jsonb not null,
    "buckets" text[] not null,
    "recorded_at" timestamp with time zone not null default clock_timestamp()
      );


alter table "public"."reward_events" enable row level security;

alter table "public"."paperclip_ledger" add column "occasion" text;

alter table "public"."paperclip_ledger" add column "event_id" uuid;

CREATE INDEX paperclip_ledger_member_event_idx ON public.paperclip_ledger USING btree (member_id, event_id) WHERE (event_id IS NOT NULL);

CREATE UNIQUE INDEX paperclip_ledger_member_source_occasion_key ON public.paperclip_ledger USING btree (member_id, source, occasion) WHERE (occasion IS NOT NULL);

CREATE INDEX reward_events_buckets_idx ON public.reward_events USING gin (buckets);

CREATE UNIQUE INDEX reward_events_pkey ON public.reward_events USING btree (member_id, id);

alter table "public"."reward_events" add constraint "reward_events_pkey" PRIMARY KEY using index "reward_events_pkey";

alter table "public"."paperclip_ledger" add constraint "paperclip_ledger_member_id_event_id_fkey" FOREIGN KEY (member_id, event_id) REFERENCES public.reward_events(member_id, id) not valid;

alter table "public"."paperclip_ledger" validate constraint "paperclip_ledger_member_id_event_id_fkey";

alter table "public"."reward_events" add constraint "reward_events_member_id_fkey" FOREIGN KEY (member_id) REFERENCES public.members(id) ON DELETE CASCADE not valid;

alter table "public"."reward_events" validate constraint "reward_events_member_id_fkey";

set check_function_bodies = off;

CREATE OR REPLACE FUNCTION public.capability_is_live_for(p_key text, p_member uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  select coalesce(
    (
      select case state
        when 'on' then true
        when 'targeted' then exists (
          select 1 from public.capability_grants
          where key = p_key
            and member_id = p_member
        )
        else false
      end
      from public.capabilities where key = p_key
    ),
    false
  )
$function$
;

CREATE OR REPLACE FUNCTION public.capability_is_live(p_key text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select public.capability_is_live_for(p_key, ( select public.active_member_id() ))
$function$
;

revoke all on function public.capability_is_live_for(p_key text, p_member uuid) from public;
revoke all on function public.capability_is_live_for(p_key text, p_member uuid) from anon;
revoke all on function public.capability_is_live_for(p_key text, p_member uuid) from authenticated;
grant execute on function public.capability_is_live_for(p_key text, p_member uuid) to service_role;

CREATE OR REPLACE FUNCTION public.commit_reward_events(p_member uuid, p_events jsonb, p_grants jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
DECLARE
  v_event    jsonb;
  v_id       uuid;
  v_recorded uuid[] := '{}';
  v_sent     uuid[];
  v_total    numeric;
BEGIN
  PERFORM 1
     FROM public.members m
    WHERE m.id = p_member
      AND m.delete_at IS NULL
      FOR SHARE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'No active member %', p_member USING errcode = 'no_data_found';
  END IF;

  IF jsonb_array_length(p_events) > 100 THEN
    RAISE EXCEPTION 'Too many reward events: %', jsonb_array_length(p_events) USING errcode = 'program_limit_exceeded';
  END IF;

  FOR v_event IN
    SELECT e.value
      FROM jsonb_array_elements(p_events) WITH ORDINALITY AS e(value, ord)
     ORDER BY e.ord
  LOOP
    INSERT INTO public.reward_events (member_id, id, type, occurred_at, payload, buckets, recorded_at)
    VALUES (
      p_member,
      (v_event ->> 'id')::uuid,
      v_event ->> 'type',
      (v_event ->> 'occurred_at')::timestamptz,
      v_event -> 'payload',
      ARRAY(SELECT jsonb_array_elements_text(v_event -> 'buckets')),
      clock_timestamp()
    )
    ON CONFLICT (member_id, id) DO NOTHING
    RETURNING id INTO v_id;

    IF v_id IS NOT NULL THEN
      v_recorded := v_recorded || v_id;
    END IF;
  END LOOP;

  INSERT INTO public.paperclip_ledger (member_id, amount, source, occasion, event_id)
  SELECT p_member, (g.value ->> 'amount')::bigint, g.value ->> 'rule_key', g.value ->> 'occasion', (g.value ->> 'event_id')::uuid
    FROM jsonb_array_elements(p_grants) WITH ORDINALITY AS g(value, ord)
   WHERE (g.value ->> 'event_id')::uuid = ANY (v_recorded)
     AND (g.value ->> 'amount')::bigint > 0
   ORDER BY g.ord
  ON CONFLICT (member_id, source, occasion) WHERE occasion IS NOT NULL DO NOTHING;

  v_sent := ARRAY(SELECT (e.value ->> 'id')::uuid FROM jsonb_array_elements(p_events) AS e(value));

  SELECT COALESCE(sum(pl.amount), 0)
    INTO v_total
    FROM public.paperclip_ledger pl
   WHERE pl.member_id = p_member;

  RETURN jsonb_build_object(
    'recorded', to_jsonb(v_recorded),
    'paid', COALESCE((
      SELECT jsonb_agg(
               jsonb_build_object('event_id', pl.event_id, 'rule_key', pl.source, 'occasion', pl.occasion, 'amount', pl.amount)
               ORDER BY pl.id
             )
        FROM public.paperclip_ledger pl
       WHERE pl.member_id = p_member
         AND pl.event_id = ANY (v_sent)
    ), '[]'::jsonb),
    'balance', COALESCE((
      SELECT pb.balance
        FROM public.paperclip_balance pb
       WHERE pb.member_id = p_member
    ), 0),
    'remainder', (v_total % 1000)::bigint
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.get_reward_bucket(p_bucket text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
AS $function$
  WITH bucket_events AS (
    SELECT re.id, re.type, re.occurred_at, re.payload, re.recorded_at
      FROM public.reward_events re
     WHERE re.member_id = public.active_member_id()
       AND re.buckets @> ARRAY[p_bucket]
  )
  SELECT jsonb_build_object(
    'events', COALESCE((
      SELECT jsonb_agg(
               jsonb_build_object('id', be.id, 'type', be.type, 'occurred_at', be.occurred_at, 'payload', be.payload)
               ORDER BY be.recorded_at, be.id
             )
        FROM bucket_events be
    ), '[]'::jsonb),
    'paid', COALESCE((
      SELECT jsonb_agg(
               jsonb_build_object('event_id', pl.event_id, 'rule_key', pl.source, 'occasion', pl.occasion, 'amount', pl.amount)
               ORDER BY pl.id
             )
        FROM public.paperclip_ledger pl
        JOIN bucket_events be ON be.id = pl.event_id
       WHERE pl.member_id = public.active_member_id()
    ), '[]'::jsonb)
  );
$function$
;

CREATE OR REPLACE FUNCTION public.get_reward_state()
 RETURNS TABLE(balance bigint, remainder bigint)
 LANGUAGE sql
 STABLE
AS $function$
  SELECT
    COALESCE((
      SELECT pb.balance
        FROM public.paperclip_balance pb
       WHERE pb.member_id = public.active_member_id()
    ), 0)::bigint AS balance,
    (COALESCE((
      SELECT sum(pl.amount)
        FROM public.paperclip_ledger pl
       WHERE pl.member_id = public.active_member_id()
    ), 0) % 1000)::bigint AS remainder;
$function$
;

CREATE OR REPLACE FUNCTION public.apply_reward(p_member uuid, p_rewards jsonb, p_member_reward bigint)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  v_reward jsonb;
  v_kind   text;
BEGIN
  -- Walk the reward list and dispatch on kind. Each branch resolves its payload
  -- entry as a spec and persists the concrete outcome, so a future randomized
  -- reward computes its value here without any change upstream in record_progress
  -- — and editing a milestone's reward payload later never touches what an
  -- already-earned member was actually paid →[K:reward-payout-is-resolved-not-spec].
  FOR v_reward IN SELECT * FROM jsonb_array_elements(p_rewards)
  LOOP
    v_kind := v_reward ->> 'kind';

    IF v_kind = 'paperclips' THEN
      -- The ledger is the only place a balance lives; this insert is the sole
      -- writer. The resolved amount is what gets stored, never the spec.
      -- A payload omitting source is a milestone payout; session rewards set
      -- session_base/session_bonus explicitly, so no row is left unattributed.
      INSERT INTO public.paperclip_ledger (member_id, amount, source, member_reward_id, occasion)
      VALUES (p_member, (v_reward ->> 'amount')::bigint, COALESCE(v_reward ->> 'source', 'milestone'), p_member_reward, v_reward ->> 'occasion')
      ON CONFLICT (member_id, source, occasion) WHERE occasion IS NOT NULL DO NOTHING;
    ELSE
      RAISE EXCEPTION 'Unknown reward kind: %', v_kind;
    END IF;
  END LOOP;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.close_study_session(p_session_id uuid)
 RETURNS TABLE(base bigint, bonus bigint, balance bigint)
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  v_uid uuid := public.active_member_id();
  v_correct bigint;
  v_difficulty_factor numeric;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  UPDATE public.study_sessions
     SET closed_at = COALESCE(closed_at, now())
   WHERE id = p_session_id
     AND member_id = v_uid;

  IF NOT FOUND OR NOT public.capability_is_live('session_rewards') THEN
    RETURN QUERY SELECT 0::bigint, 0::bigint, 0::bigint;
    RETURN;
  END IF;

  -- ts-fsrs card difficulty runs 1–10; (difficulty−1)/9 normalizes each
  -- correct card to 0–1 (easiest 0, hardest 1) — the per-card sum is the
  -- session's difficulty factor passed to credit_occasion_reward.
  SELECT count(*), COALESCE(sum((greatest(COALESCE(final_logs.difficulty, 1), 1) - 1) / 9.0), 0)
    INTO v_correct, v_difficulty_factor
    FROM (
      SELECT DISTINCT ON (rl.card_id) rl.rating, rl.difficulty
        FROM public.review_logs rl
       WHERE rl.session_id = p_session_id
         AND rl.member_id = v_uid
       ORDER BY rl.card_id, rl.review DESC, rl.id DESC -- keep each card's final rating, so a card re-studied within the session counts once, by its last outcome
    ) final_logs
   WHERE final_logs.rating <> 1; -- 1 is ts-fsrs Rating.Again (a fail)

  IF v_correct > 0 THEN
    PERFORM public.credit_occasion_reward(
      v_uid,
      'study.session_completion_bonus',
      p_session_id::text,
      v_correct,
      v_difficulty_factor
    );
  END IF;

  RETURN QUERY
  SELECT
    -- Base credits the boundary-crossing session, not the sessions that filled the clip →[K:session-base-credited-on-boundary-cross]
    (floor(t.base_cumulative / 1000.0) - floor((t.base_cumulative - t.base_this) / 1000.0))::bigint AS base,
    floor(t.bonus_this / 1000.0)::bigint AS bonus,
    COALESCE((
      SELECT pb.balance
        FROM public.paperclip_balance pb
       WHERE pb.member_id = v_uid
    ), 0)::bigint AS balance
  FROM (
    SELECT
      COALESCE((
        SELECT sum(pl.amount)
          FROM public.paperclip_ledger pl
         WHERE pl.member_id = v_uid
           AND pl.source = 'session_base'
      ), 0) AS base_cumulative,
      COALESCE((
        SELECT sum(pl.amount)
          FROM public.paperclip_ledger pl
         WHERE pl.member_id = v_uid
           AND pl.source = 'session_base'
           AND pl.occasion = 'session:' || p_session_id::text
      ), 0) AS base_this,
      COALESCE((
        SELECT sum(pl.amount)
          FROM public.paperclip_ledger pl
         WHERE pl.member_id = v_uid
           AND pl.source = 'study.session_completion_bonus'
           AND pl.occasion = 'session:' || p_session_id::text
      ), 0) AS bonus_this
  ) t;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.credit_occasion_reward(p_member uuid, p_rule_key text, p_occasion_ref text, p_correct_count bigint, p_difficulty_factor numeric)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  v_rule    public.reward_rules%ROWTYPE;
  v_base    bigint;
  v_bonus   bigint;
  v_rewards jsonb := '[]'::jsonb;
  v_grant   bigint;
BEGIN
  SELECT * INTO v_rule
    FROM public.reward_rules
   WHERE key = p_rule_key AND is_active;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Unknown or inactive reward rule: %', p_rule_key;
  END IF;

  IF v_rule.resolver = 'per_card' THEN
    -- Scaled into thousandths (×1000) and rounded rather than floored, so the
    -- fraction is stored exactly and accumulates across sessions — the
    -- deliberate asymmetry with the floored bonus below.
    v_base  := round((v_rule.params ->> 'base')::numeric * 1000 * p_correct_count)::bigint;
    -- floor() runs before the ×1000 scale, so the bonus's fractional remainder
    -- is discarded here — never recorded, never carried into a future
    -- session, unlike v_base's fraction above →[K:session-bonus-remainder-discarded]
    v_bonus := floor((v_rule.params ->> 'bonus')::numeric * p_difficulty_factor)::bigint * 1000;
  ELSE
    RAISE EXCEPTION 'Unknown resolver kind: %', v_rule.resolver;
  END IF;

  IF v_base <= 0 AND v_bonus <= 0 THEN
    RETURN;
  END IF;

  INSERT INTO public.member_rewards (member_id, reward_rule_id, occasion_ref)
  VALUES (p_member, v_rule.id, p_occasion_ref)
  ON CONFLICT (member_id, reward_rule_id, occasion_ref) WHERE reward_rule_id IS NOT NULL DO NOTHING
  RETURNING id INTO v_grant;

  IF v_grant IS NULL THEN
    RETURN;
  END IF;

  IF v_base > 0 THEN
    v_rewards := v_rewards || jsonb_build_object('kind', 'paperclips', 'amount', v_base, 'source', 'session_base', 'occasion', 'session:' || p_occasion_ref);
  END IF;

  IF v_bonus > 0 THEN
    v_rewards := v_rewards || jsonb_build_object('kind', 'paperclips', 'amount', v_bonus, 'source', 'study.session_completion_bonus', 'occasion', 'session:' || p_occasion_ref);
  END IF;

  PERFORM public.apply_reward(p_member, v_rewards, v_grant);
END;
$function$
;

CREATE OR REPLACE FUNCTION public.get_session_earnings(p_session_id uuid)
 RETURNS TABLE(base bigint, bonus bigint, balance bigint)
 LANGUAGE sql
 STABLE
AS $function$
  SELECT
    -- Base credits the boundary-crossing session, not the sessions that filled the clip →[K:session-base-credited-on-boundary-cross]
    (floor(t.base_cumulative / 1000.0) - floor((t.base_cumulative - t.base_this) / 1000.0))::bigint AS base,
    floor(t.bonus_this / 1000.0)::bigint AS bonus,
    COALESCE((
      SELECT pb.balance
        FROM public.paperclip_balance pb
       WHERE pb.member_id = public.active_member_id()
    ), 0)::bigint AS balance
  FROM (
    SELECT
      COALESCE((
        SELECT sum(pl.amount)
          FROM public.paperclip_ledger pl
         WHERE pl.member_id = public.active_member_id()
           AND pl.source = 'session_base'
      ), 0) AS base_cumulative,
      COALESCE((
        SELECT sum(pl.amount)
          FROM public.paperclip_ledger pl
         WHERE pl.member_id = public.active_member_id()
           AND pl.source = 'session_base'
           AND pl.occasion = 'session:' || p_session_id::text
      ), 0) AS base_this,
      COALESCE((
        SELECT sum(pl.amount)
          FROM public.paperclip_ledger pl
         WHERE pl.member_id = public.active_member_id()
           AND pl.source = 'study.session_completion_bonus'
           AND pl.occasion = 'session:' || p_session_id::text
      ), 0) AS bonus_this
  ) t;
$function$
;

grant delete on table "public"."reward_events" to "anon";

grant insert on table "public"."reward_events" to "anon";

grant references on table "public"."reward_events" to "anon";

grant select on table "public"."reward_events" to "anon";

grant trigger on table "public"."reward_events" to "anon";

grant truncate on table "public"."reward_events" to "anon";

grant update on table "public"."reward_events" to "anon";

grant delete on table "public"."reward_events" to "authenticated";

grant insert on table "public"."reward_events" to "authenticated";

grant references on table "public"."reward_events" to "authenticated";

grant select on table "public"."reward_events" to "authenticated";

grant trigger on table "public"."reward_events" to "authenticated";

grant truncate on table "public"."reward_events" to "authenticated";

grant update on table "public"."reward_events" to "authenticated";

grant delete on table "public"."reward_events" to "service_role";

grant insert on table "public"."reward_events" to "service_role";

grant references on table "public"."reward_events" to "service_role";

grant select on table "public"."reward_events" to "service_role";

grant trigger on table "public"."reward_events" to "service_role";

grant truncate on table "public"."reward_events" to "service_role";

grant update on table "public"."reward_events" to "service_role";


  create policy "members can view their own reward events"
  on "public"."reward_events"
  as permissive
  for select
  to authenticated
using ((( SELECT public.active_member_id() AS active_member_id) = member_id));



revoke all on function public.commit_reward_events(p_member uuid, p_events jsonb, p_grants jsonb) from public;
revoke all on function public.commit_reward_events(p_member uuid, p_events jsonb, p_grants jsonb) from anon;
revoke all on function public.commit_reward_events(p_member uuid, p_events jsonb, p_grants jsonb) from authenticated;
grant execute on function public.commit_reward_events(p_member uuid, p_events jsonb, p_grants jsonb) to service_role;

revoke all on function public.get_reward_state() from public;
revoke all on function public.get_reward_state() from anon;
grant all on function public.get_reward_state() to authenticated;
grant all on function public.get_reward_state() to service_role;

revoke all on function public.get_reward_bucket(p_bucket text) from public;
revoke all on function public.get_reward_bucket(p_bucket text) from anon;
grant all on function public.get_reward_bucket(p_bucket text) to authenticated;
grant all on function public.get_reward_bucket(p_bucket text) to service_role;

update public.paperclip_ledger pl
   set occasion = case when pl.source in ('session_bonus', 'session_base') then 'session:' || mr.occasion_ref else mr.occasion_ref end
  from public.member_rewards mr
 where mr.id = pl.member_reward_id
   and mr.reward_rule_id is not null
   and pl.occasion is null;

update public.paperclip_ledger
   set source = 'study.session_completion_bonus'
 where source = 'session_bonus';
