
  create table "public"."runs" (
    "member_id" uuid not null,
    "stage" integer not null default 1,
    "tier" integer not null default 0,
    "updated_at" timestamp with time zone not null default now()
      );


alter table "public"."runs" enable row level security;

alter table "public"."study_sessions" add column "round_stage" integer;

CREATE UNIQUE INDEX runs_pkey ON public.runs USING btree (member_id);

alter table "public"."runs" add constraint "runs_pkey" PRIMARY KEY using index "runs_pkey";

alter table "public"."runs" add constraint "runs_member_id_fkey" FOREIGN KEY (member_id) REFERENCES public.members(id) ON DELETE CASCADE not valid;

alter table "public"."runs" validate constraint "runs_member_id_fkey";

alter table "public"."runs" add constraint "runs_stage_check" CHECK ((stage >= 1)) not valid;

alter table "public"."runs" validate constraint "runs_stage_check";

alter table "public"."runs" add constraint "runs_tier_check" CHECK ((tier >= 0)) not valid;

alter table "public"."runs" validate constraint "runs_tier_check";

set check_function_bodies = off;

CREATE OR REPLACE FUNCTION public.record_round(p_session_id uuid, p_target double precision, p_score double precision, p_cleared boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  v_uid uuid := public.active_member_id();
  v_stage integer;
  v_written boolean;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  IF p_session_id IS NULL THEN
    RETURN;
  END IF;

  INSERT INTO public.runs (member_id) VALUES (v_uid) ON CONFLICT (member_id) DO NOTHING;

  SELECT stage INTO v_stage FROM public.runs WHERE member_id = v_uid FOR UPDATE;

  INSERT INTO public.study_sessions (id, member_id, round_target, round_score, round_cleared, round_stage)
  VALUES (p_session_id, v_uid, p_target, p_score, p_cleared, v_stage)
  ON CONFLICT (id) DO UPDATE
     SET round_target = EXCLUDED.round_target,
         round_score = EXCLUDED.round_score,
         round_cleared = EXCLUDED.round_cleared,
         round_stage = EXCLUDED.round_stage
   WHERE public.study_sessions.member_id = v_uid
     AND public.study_sessions.round_target IS NULL
  RETURNING true INTO v_written;

  IF v_written IS NOT TRUE THEN
    RETURN;
  END IF;

  UPDATE public.runs
     SET stage = CASE WHEN p_cleared THEN stage + 1 ELSE 1 END,
         tier = CASE WHEN NOT p_cleared THEN 0 WHEN stage % 3 = 0 THEN tier + 1 ELSE tier END,
         updated_at = now()
   WHERE member_id = v_uid;
END;
$function$
;

grant select on table "public"."runs" to "authenticated";

grant delete on table "public"."runs" to "service_role";

grant insert on table "public"."runs" to "service_role";

grant references on table "public"."runs" to "service_role";

grant select on table "public"."runs" to "service_role";

grant trigger on table "public"."runs" to "service_role";

grant truncate on table "public"."runs" to "service_role";

grant update on table "public"."runs" to "service_role";


  create policy "members can view their own run"
  on "public"."runs"
  as permissive
  for select
  to authenticated
using ((( SELECT public.active_member_id() AS active_member_id) = member_id));



revoke all on table "public"."runs" from "anon";

revoke all on table "public"."runs" from "authenticated";

grant select on table "public"."runs" to "authenticated";

