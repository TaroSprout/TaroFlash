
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

alter table "public"."paperclip_ledger" rename column "source" to "rule_key";

alter table "public"."paperclip_ledger" add column "occasion" text;

alter table "public"."paperclip_ledger" add column "event_id" uuid;

CREATE INDEX paperclip_ledger_member_event_idx ON public.paperclip_ledger USING btree (member_id, event_id) WHERE (event_id IS NOT NULL);

CREATE UNIQUE INDEX paperclip_ledger_member_rule_key_occasion_key ON public.paperclip_ledger USING btree (member_id, rule_key, occasion) WHERE (occasion IS NOT NULL);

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

CREATE OR REPLACE FUNCTION public.reward_payout_json(p_payout public.paperclip_ledger)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
AS $function$
  SELECT jsonb_build_object('event_id', p_payout.event_id, 'rule_key', p_payout.rule_key, 'occasion', p_payout.occasion, 'amount', p_payout.amount);
$function$
;

CREATE OR REPLACE FUNCTION public.reward_totals_for(p_member uuid)
 RETURNS TABLE(balance bigint, remainder bigint)
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  SELECT
    COALESCE((
      SELECT pb.balance
        FROM public.paperclip_balance pb
       WHERE pb.member_id = p_member
    ), 0)::bigint AS balance,
    (COALESCE((
      SELECT sum(pl.amount)
        FROM public.paperclip_ledger pl
       WHERE pl.member_id = p_member
    ), 0) % 1000)::bigint AS remainder;
$function$
;

revoke all on function public.reward_payout_json(p_payout public.paperclip_ledger) from public;
revoke all on function public.reward_payout_json(p_payout public.paperclip_ledger) from anon;
grant execute on function public.reward_payout_json(p_payout public.paperclip_ledger) to authenticated;
grant execute on function public.reward_payout_json(p_payout public.paperclip_ledger) to service_role;

revoke all on function public.reward_totals_for(p_member uuid) from public;
revoke all on function public.reward_totals_for(p_member uuid) from anon;
revoke all on function public.reward_totals_for(p_member uuid) from authenticated;
grant execute on function public.reward_totals_for(p_member uuid) to service_role;

CREATE OR REPLACE FUNCTION public.commit_reward_events(p_member uuid, p_events jsonb, p_buckets_by_event jsonb, p_payouts jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
DECLARE
  v_new_events uuid[];
BEGIN
  PERFORM 1
     FROM public.members m
    WHERE m.id = p_member
      AND m.delete_at IS NULL
      FOR SHARE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'No active member %', p_member USING errcode = 'RW001';
  END IF;

  IF jsonb_array_length(p_events) > 100 THEN
    RAISE EXCEPTION 'Too many reward events: %', jsonb_array_length(p_events) USING errcode = 'program_limit_exceeded';
  END IF;

  WITH inserted AS (
    INSERT INTO public.reward_events (member_id, id, type, occurred_at, payload, buckets, recorded_at)
    SELECT p_member,
           f.id,
           f.value ->> 'type',
           (f.value ->> 'occurred_at')::timestamptz,
           f.value -> 'payload',
           ARRAY(SELECT jsonb_array_elements_text(p_buckets_by_event -> (f.value ->> 'id'))),
           clock_timestamp() + (f.ord - 1) * interval '1 microsecond'
      FROM (
        SELECT DISTINCT ON ((e.value ->> 'id')::uuid)
               (e.value ->> 'id')::uuid AS id,
               e.value,
               e.ord
          FROM jsonb_array_elements(p_events) WITH ORDINALITY AS e(value, ord)
         WHERE p_buckets_by_event ? (e.value ->> 'id')
         ORDER BY (e.value ->> 'id')::uuid, e.ord
      ) f
     ORDER BY f.ord
    ON CONFLICT (member_id, id) DO NOTHING
    RETURNING id
  )
  SELECT COALESCE(array_agg(i.id), '{}')
    INTO v_new_events
    FROM inserted i;

  INSERT INTO public.paperclip_ledger (member_id, amount, rule_key, occasion, event_id)
  SELECT p_member, (np.value ->> 'amount')::bigint, np.value ->> 'rule_key', np.value ->> 'occasion', (np.value ->> 'event_id')::uuid
    FROM jsonb_array_elements(p_payouts) WITH ORDINALITY AS np(value, ord)
   WHERE (np.value ->> 'event_id')::uuid = ANY (v_new_events)
     AND (np.value ->> 'amount')::bigint > 0
   ORDER BY np.ord
  ON CONFLICT (member_id, rule_key, occasion) WHERE occasion IS NOT NULL DO NOTHING;

  RETURN (
    WITH sent AS (
      SELECT DISTINCT (e.value ->> 'id')::uuid AS id
        FROM jsonb_array_elements(p_events) AS e(value)
    ),
    sent_payouts AS (
      SELECT pl.event_id,
             jsonb_agg(public.reward_payout_json(pl) ORDER BY pl.id) AS payouts
        FROM public.paperclip_ledger pl
        JOIN sent s ON s.id = pl.event_id
       WHERE pl.member_id = p_member
       GROUP BY pl.event_id
    ),
    outcomes AS (
      SELECT COALESCE(jsonb_object_agg(
               s.id::text,
               jsonb_build_object(
                 'outcome', CASE WHEN s.id = ANY (v_new_events) THEN 'recorded' ELSE 'duplicate' END,
                 'payouts', COALESCE(sp.payouts, '[]'::jsonb)
               )
             ), '{}'::jsonb) AS events
        FROM sent s
        LEFT JOIN sent_payouts sp ON sp.event_id = s.id
    )
    SELECT jsonb_build_object(
             'events', o.events,
             'balance', t.balance,
             'remainder', t.remainder
           )
      FROM outcomes o
     CROSS JOIN public.reward_totals_for(p_member) t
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
    'payouts', COALESCE((
      SELECT jsonb_agg(public.reward_payout_json(pl) ORDER BY pl.id)
        FROM public.paperclip_ledger pl
        JOIN bucket_events be ON be.id = pl.event_id
       WHERE pl.member_id = public.active_member_id()
    ), '[]'::jsonb)
  );
$function$
;

CREATE OR REPLACE FUNCTION public.get_reward_buckets(p_member uuid, p_buckets text[])
 RETURNS jsonb
 LANGUAGE sql
 STABLE
AS $function$
  WITH bucket_events AS (
    SELECT re.id, re.type, re.occurred_at, re.payload, re.recorded_at
      FROM public.reward_events re
     WHERE re.member_id = p_member
       AND re.buckets && p_buckets
  )
  SELECT jsonb_build_object(
    'events', COALESCE((
      SELECT jsonb_agg(
               jsonb_build_object('id', be.id, 'type', be.type, 'occurred_at', be.occurred_at, 'payload', be.payload)
               ORDER BY be.recorded_at, be.id
             )
        FROM bucket_events be
    ), '[]'::jsonb),
    'payouts', COALESCE((
      SELECT jsonb_agg(public.reward_payout_json(pl) ORDER BY pl.id)
        FROM public.paperclip_ledger pl
        JOIN bucket_events be ON be.id = pl.event_id
       WHERE pl.member_id = p_member
    ), '[]'::jsonb)
  );
$function$
;

CREATE OR REPLACE FUNCTION public.get_reward_state()
 RETURNS TABLE(balance bigint, remainder bigint)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT t.balance, t.remainder
    FROM public.reward_totals_for(( SELECT public.active_member_id() )) t;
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
  FOR v_reward IN SELECT * FROM jsonb_array_elements(p_rewards)
  LOOP
    v_kind := v_reward ->> 'kind';

    IF v_kind = 'paperclips' THEN
      INSERT INTO public.paperclip_ledger (member_id, amount, rule_key, member_reward_id, occasion)
      VALUES (p_member, (v_reward ->> 'amount')::bigint, COALESCE(v_reward ->> 'rule_key', 'milestone'), p_member_reward, v_reward ->> 'occasion')
      ON CONFLICT (member_id, rule_key, occasion) WHERE occasion IS NOT NULL DO NOTHING;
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

  SELECT count(*), COALESCE(sum((greatest(COALESCE(final_logs.difficulty, 1), 1) - 1) / 9.0), 0)
    INTO v_correct, v_difficulty_factor
    FROM (
      SELECT DISTINCT ON (rl.card_id) rl.rating, rl.difficulty
        FROM public.review_logs rl
       WHERE rl.session_id = p_session_id
         AND rl.member_id = v_uid
       ORDER BY rl.card_id, rl.review DESC, rl.id DESC
    ) final_logs
   WHERE final_logs.rating <> 1;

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
           AND pl.rule_key = 'session_base'
      ), 0) AS base_cumulative,
      COALESCE((
        SELECT sum(pl.amount)
          FROM public.paperclip_ledger pl
         WHERE pl.member_id = v_uid
           AND pl.rule_key = 'session_base'
           AND pl.occasion = 'session:' || p_session_id::text
      ), 0) AS base_this,
      COALESCE((
        SELECT sum(pl.amount)
          FROM public.paperclip_ledger pl
         WHERE pl.member_id = v_uid
           AND pl.rule_key = 'study.session_completion_bonus'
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
    v_base  := round((v_rule.params ->> 'base')::numeric * 1000 * p_correct_count)::bigint;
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
    v_rewards := v_rewards || jsonb_build_object('kind', 'paperclips', 'amount', v_base, 'rule_key', 'session_base', 'occasion', 'session:' || p_occasion_ref);
  END IF;

  IF v_bonus > 0 THEN
    v_rewards := v_rewards || jsonb_build_object('kind', 'paperclips', 'amount', v_bonus, 'rule_key', 'study.session_completion_bonus', 'occasion', 'session:' || p_occasion_ref);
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
           AND pl.rule_key = 'session_base'
      ), 0) AS base_cumulative,
      COALESCE((
        SELECT sum(pl.amount)
          FROM public.paperclip_ledger pl
         WHERE pl.member_id = public.active_member_id()
           AND pl.rule_key = 'session_base'
           AND pl.occasion = 'session:' || p_session_id::text
      ), 0) AS base_this,
      COALESCE((
        SELECT sum(pl.amount)
          FROM public.paperclip_ledger pl
         WHERE pl.member_id = public.active_member_id()
           AND pl.rule_key = 'study.session_completion_bonus'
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



revoke all on function public.commit_reward_events(p_member uuid, p_events jsonb, p_buckets_by_event jsonb, p_payouts jsonb) from public;
revoke all on function public.commit_reward_events(p_member uuid, p_events jsonb, p_buckets_by_event jsonb, p_payouts jsonb) from anon;
revoke all on function public.commit_reward_events(p_member uuid, p_events jsonb, p_buckets_by_event jsonb, p_payouts jsonb) from authenticated;
grant execute on function public.commit_reward_events(p_member uuid, p_events jsonb, p_buckets_by_event jsonb, p_payouts jsonb) to service_role;

revoke all on function public.get_reward_state() from public;
revoke all on function public.get_reward_state() from anon;
grant all on function public.get_reward_state() to authenticated;
grant all on function public.get_reward_state() to service_role;

revoke all on function public.get_reward_bucket(p_bucket text) from public;
revoke all on function public.get_reward_bucket(p_bucket text) from anon;
grant all on function public.get_reward_bucket(p_bucket text) to authenticated;
grant all on function public.get_reward_bucket(p_bucket text) to service_role;

revoke all on function public.get_reward_buckets(p_member uuid, p_buckets text[]) from public;
revoke all on function public.get_reward_buckets(p_member uuid, p_buckets text[]) from anon;
revoke all on function public.get_reward_buckets(p_member uuid, p_buckets text[]) from authenticated;
grant execute on function public.get_reward_buckets(p_member uuid, p_buckets text[]) to service_role;

update public.paperclip_ledger pl
   set occasion = case when pl.rule_key in ('session_bonus', 'session_base') then 'session:' || mr.occasion_ref else mr.occasion_ref end
  from public.member_rewards mr
 where mr.id = pl.member_reward_id
   and mr.reward_rule_id is not null
   and pl.occasion is null;

update public.paperclip_ledger
   set rule_key = 'study.session_completion_bonus'
 where rule_key = 'session_bonus';
