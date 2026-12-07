alter table "public"."study_sessions" add column "round_target" double precision;

alter table "public"."study_sessions" add column "round_score" double precision;

alter table "public"."study_sessions" add column "retention_factor" double precision;

alter table "public"."study_sessions" add column "round_cleared" boolean;

set check_function_bodies = off;

CREATE OR REPLACE FUNCTION public.record_round(p_session_id uuid, p_target double precision, p_score double precision, p_retention_factor double precision, p_cleared boolean)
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

  IF p_session_id IS NULL THEN
    RETURN;
  END IF;

  INSERT INTO public.study_sessions (id, member_id, round_target, round_score, retention_factor, round_cleared)
  VALUES (p_session_id, v_uid, p_target, p_score, p_retention_factor, p_cleared)
  ON CONFLICT (id) DO UPDATE
     SET round_target = EXCLUDED.round_target,
         round_score = EXCLUDED.round_score,
         retention_factor = EXCLUDED.retention_factor,
         round_cleared = EXCLUDED.round_cleared
   WHERE public.study_sessions.member_id = v_uid
     AND public.study_sessions.round_target IS NULL;
END;
$function$
;

REVOKE ALL ON FUNCTION public.record_round(p_session_id uuid, p_target double precision, p_score double precision, p_retention_factor double precision, p_cleared boolean) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.record_round(p_session_id uuid, p_target double precision, p_score double precision, p_retention_factor double precision, p_cleared boolean) FROM anon;
GRANT ALL ON FUNCTION public.record_round(p_session_id uuid, p_target double precision, p_score double precision, p_retention_factor double precision, p_cleared boolean) TO authenticated;
GRANT ALL ON FUNCTION public.record_round(p_session_id uuid, p_target double precision, p_score double precision, p_retention_factor double precision, p_cleared boolean) TO service_role;
