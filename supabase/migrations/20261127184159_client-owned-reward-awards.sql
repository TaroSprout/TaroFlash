drop policy "members can view their own reward events" on "public"."reward_events";

revoke delete on table "public"."reward_events" from "anon";

revoke insert on table "public"."reward_events" from "anon";

revoke references on table "public"."reward_events" from "anon";

revoke select on table "public"."reward_events" from "anon";

revoke trigger on table "public"."reward_events" from "anon";

revoke truncate on table "public"."reward_events" from "anon";

revoke update on table "public"."reward_events" from "anon";

revoke delete on table "public"."reward_events" from "authenticated";

revoke insert on table "public"."reward_events" from "authenticated";

revoke references on table "public"."reward_events" from "authenticated";

revoke select on table "public"."reward_events" from "authenticated";

revoke trigger on table "public"."reward_events" from "authenticated";

revoke truncate on table "public"."reward_events" from "authenticated";

revoke update on table "public"."reward_events" from "authenticated";

revoke delete on table "public"."reward_events" from "service_role";

revoke insert on table "public"."reward_events" from "service_role";

revoke references on table "public"."reward_events" from "service_role";

revoke select on table "public"."reward_events" from "service_role";

revoke trigger on table "public"."reward_events" from "service_role";

revoke truncate on table "public"."reward_events" from "service_role";

revoke update on table "public"."reward_events" from "service_role";

alter table "public"."paperclip_ledger" drop constraint "paperclip_ledger_member_id_event_id_fkey";

alter table "public"."reward_events" drop constraint "reward_events_member_id_fkey";

drop function if exists "public"."commit_reward_events"(p_member uuid, p_events jsonb, p_buckets_by_event jsonb, p_payouts jsonb);

drop function if exists "public"."credit_occasion_reward"(p_member uuid, p_rule_key text, p_occasion_ref text, p_correct_count bigint, p_difficulty_factor numeric);

drop function if exists "public"."get_reward_bucket"(p_bucket text);

drop function if exists "public"."get_reward_buckets"(p_member uuid, p_buckets text[]);

drop function if exists "public"."get_reward_state"();

drop function if exists "public"."reward_payout_json"(p_payout public.paperclip_ledger);

drop function if exists "public"."reward_totals_for"(p_member uuid);

drop function if exists "public"."close_study_session"(p_session_id uuid);

drop function if exists "public"."get_session_earnings"(p_session_id uuid);

drop view if exists "public"."paperclip_balance";

alter table "public"."reward_events" drop constraint "reward_events_pkey";

drop index if exists "public"."paperclip_ledger_member_event_idx";

drop index if exists "public"."reward_events_buckets_idx";

drop index if exists "public"."reward_events_pkey";

drop table "public"."reward_events";

alter table "public"."paperclip_ledger" drop column "event_id";

set check_function_bodies = off;

CREATE OR REPLACE FUNCTION public.award_paperclips(p_awards jsonb)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_member uuid := public.active_member_id();
  v_balance bigint;
BEGIN
  IF v_member IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  IF jsonb_typeof(p_awards) IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION 'Awards must be a JSON array' USING errcode = 'invalid_parameter_value';
  END IF;

  IF jsonb_array_length(p_awards) > 100 THEN
    RAISE EXCEPTION 'Too many awards: %', jsonb_array_length(p_awards) USING errcode = 'program_limit_exceeded';
  END IF;

  INSERT INTO public.paperclip_ledger (member_id, amount, rule_key, occasion)
  SELECT v_member, least(a.amount, r.cap), r.rule_key, a.occasion
    FROM (
      SELECT e.value ->> 'key' AS rule_key,
             nullif(e.value ->> 'occasion', '') AS occasion,
             floor((e.value ->> 'amount')::numeric)::bigint AS amount,
             e.ord
        FROM jsonb_array_elements(p_awards) WITH ORDINALITY AS e(value, ord)
    ) a
    JOIN (
      VALUES ('study.card_passed', 1::bigint),
             ('study.session_completion_bonus', 100::bigint)
    ) AS r(rule_key, cap) ON r.rule_key = a.rule_key
   WHERE a.occasion IS NOT NULL
     AND a.amount > 0
   ORDER BY a.ord
  ON CONFLICT (member_id, rule_key, occasion) WHERE occasion IS NOT NULL DO NOTHING;

  SELECT COALESCE(sum(pl.amount), 0)::bigint
    INTO v_balance
    FROM public.paperclip_ledger pl
   WHERE pl.member_id = v_member;

  RETURN v_balance;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.get_paperclip_balance()
 RETURNS bigint
 LANGUAGE sql
 STABLE
AS $function$
  SELECT COALESCE((
    SELECT pb.balance
      FROM public.paperclip_balance pb
     WHERE pb.member_id = public.active_member_id()
  ), 0)::bigint;
$function$
;

CREATE OR REPLACE FUNCTION public.close_study_session(p_session_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  v_uid uuid := public.active_member_id();
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  UPDATE public.study_sessions
     SET closed_at = COALESCE(closed_at, now())
   WHERE id = p_session_id
     AND member_id = v_uid;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.get_session_earnings(p_session_id uuid)
 RETURNS TABLE(base bigint, bonus bigint)
 LANGUAGE sql
 STABLE
AS $function$
  SELECT
    COALESCE(sum(pl.amount) FILTER (
      WHERE pl.rule_key = 'study.card_passed'
        AND starts_with(pl.occasion, 'session:' || p_session_id::text || ':')
    ), 0)::bigint AS base,
    COALESCE(sum(pl.amount) FILTER (
      WHERE pl.rule_key = 'study.session_completion_bonus'
        AND pl.occasion = 'session:' || p_session_id::text
    ), 0)::bigint AS bonus
    FROM public.paperclip_ledger pl
   WHERE pl.member_id = public.active_member_id();
$function$
;

create or replace view "public"."paperclip_balance" with (security_invoker='true') as  SELECT paperclip_ledger.member_id,
    (COALESCE(sum(paperclip_ledger.amount), (0)::numeric))::bigint AS balance
   FROM public.paperclip_ledger
  GROUP BY paperclip_ledger.member_id;

revoke all on function public.award_paperclips(p_awards jsonb) from public;
revoke all on function public.award_paperclips(p_awards jsonb) from anon;
grant execute on function public.award_paperclips(p_awards jsonb) to authenticated;
grant execute on function public.award_paperclips(p_awards jsonb) to service_role;

revoke all on function public.get_paperclip_balance() from public;
revoke all on function public.get_paperclip_balance() from anon;
grant all on function public.get_paperclip_balance() to authenticated;
grant all on function public.get_paperclip_balance() to service_role;

revoke all on function public.close_study_session(p_session_id uuid) from public;
revoke all on function public.close_study_session(p_session_id uuid) from anon;
grant all on function public.close_study_session(p_session_id uuid) to authenticated;
grant all on function public.close_study_session(p_session_id uuid) to service_role;

revoke all on function public.get_session_earnings(p_session_id uuid) from public;
revoke all on function public.get_session_earnings(p_session_id uuid) from anon;
grant all on function public.get_session_earnings(p_session_id uuid) to authenticated;
grant all on function public.get_session_earnings(p_session_id uuid) to service_role;

grant all on table public.paperclip_balance to anon;
grant all on table public.paperclip_balance to authenticated;
grant all on table public.paperclip_balance to service_role;

create temporary table whole_clip_balances on commit drop as
  select member_id, floor(sum(amount) / 1000.0)::bigint as balance
    from public.paperclip_ledger
   group by member_id;

update public.paperclip_ledger set amount = amount / 1000;

insert into public.paperclip_ledger (member_id, amount, rule_key)
select w.member_id, w.balance - coalesce(sum(pl.amount), 0), 'migration.whole_clips'
  from whole_clip_balances w
  left join public.paperclip_ledger pl on pl.member_id = w.member_id
 group by w.member_id, w.balance
having w.balance - coalesce(sum(pl.amount), 0) <> 0;

update public.reward_milestones m
   set rewards = (
     select jsonb_agg(
              case when r.value ->> 'kind' = 'paperclips'
                then jsonb_set(r.value, '{amount}', to_jsonb((r.value ->> 'amount')::bigint / 1000))
                else r.value
              end
              order by r.ord
            )
       from jsonb_array_elements(m.rewards) with ordinality as r(value, ord)
   )
 where jsonb_typeof(m.rewards) = 'array'
   and jsonb_array_length(m.rewards) > 0;

delete from public.member_rewards mr
 using public.reward_rules rr
 where rr.id = mr.reward_rule_id
   and rr.key = 'study.session_completion_bonus';

delete from public.reward_rules where key = 'study.session_completion_bonus';
