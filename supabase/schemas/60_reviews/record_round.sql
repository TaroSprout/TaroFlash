SET check_function_bodies = false;

CREATE FUNCTION public.record_round(
    p_session_id uuid,
    p_target double precision,
    p_score double precision,
    p_cleared boolean
) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    AS $$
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

  INSERT INTO public.study_sessions (id, member_id, round_target, round_score, round_cleared, round_stage, round_recorded_at)
  VALUES (p_session_id, v_uid, p_target, p_score, p_cleared, v_stage, clock_timestamp())
  ON CONFLICT (id) DO UPDATE
     SET round_target = EXCLUDED.round_target,
         round_score = EXCLUDED.round_score,
         round_cleared = EXCLUDED.round_cleared,
         round_stage = EXCLUDED.round_stage,
         round_recorded_at = EXCLUDED.round_recorded_at
   WHERE public.study_sessions.member_id = v_uid
     AND public.study_sessions.round_target IS NULL
  RETURNING true INTO v_written;

  IF v_written IS NOT TRUE THEN
    RETURN;
  END IF;

  UPDATE public.runs
     SET stage = CASE WHEN p_cleared THEN stage + 1 ELSE 1 END,
         tier = CASE WHEN NOT p_cleared THEN 0 WHEN stage % 3 = 0 THEN tier + 1 ELSE tier END,
         moons = CASE WHEN p_cleared THEN moons ELSE '{}'::text[] END,
         updated_at = now()
   WHERE member_id = v_uid;
END;
$$;


ALTER FUNCTION public.record_round(p_session_id uuid, p_target double precision, p_score double precision, p_cleared boolean) OWNER TO postgres;


REVOKE ALL ON FUNCTION public.record_round(p_session_id uuid, p_target double precision, p_score double precision, p_cleared boolean) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.record_round(p_session_id uuid, p_target double precision, p_score double precision, p_cleared boolean) FROM anon;
GRANT ALL ON FUNCTION public.record_round(p_session_id uuid, p_target double precision, p_score double precision, p_cleared boolean) TO authenticated;
GRANT ALL ON FUNCTION public.record_round(p_session_id uuid, p_target double precision, p_score double precision, p_cleared boolean) TO service_role;
