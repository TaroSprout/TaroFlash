SET check_function_bodies = false;

CREATE FUNCTION public.choose_moon(p_session_id uuid, p_moon text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
  v_uid uuid := public.active_member_id();
  v_stage integer;
  v_session public.study_sessions%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  IF p_moon IS NULL
     OR p_moon <> ALL (ARRAY['new_moon', 'full_moon', 'waning_moon', 'eclipse', 'crescent']) THEN
    RAISE EXCEPTION 'Unknown moon' USING ERRCODE = 'invalid_parameter_value';
  END IF;

  SELECT stage INTO v_stage FROM public.runs WHERE member_id = v_uid FOR UPDATE;

  SELECT * INTO v_session
    FROM public.study_sessions
   WHERE id = p_session_id AND member_id = v_uid;

  IF v_session.chosen_moon IS NOT NULL THEN
    RETURN;
  END IF;

  IF (v_session.round_cleared AND v_session.round_stage % 3 = 0) IS NOT TRUE THEN
    RAISE EXCEPTION 'Not a cleared boss round';
  END IF;

  IF v_stage IS DISTINCT FROM v_session.round_stage + 1
     OR EXISTS (
       SELECT 1 FROM public.study_sessions
        WHERE member_id = v_uid AND round_recorded_at > v_session.round_recorded_at
     ) THEN
    RAISE EXCEPTION 'Run has moved on';
  END IF;

  UPDATE public.study_sessions SET chosen_moon = p_moon WHERE id = p_session_id;

  UPDATE public.runs
     SET moons = array_append(moons, p_moon),
         updated_at = now()
   WHERE member_id = v_uid;
END;
$$;


ALTER FUNCTION public.choose_moon(p_session_id uuid, p_moon text) OWNER TO postgres;


REVOKE ALL ON FUNCTION public.choose_moon(p_session_id uuid, p_moon text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.choose_moon(p_session_id uuid, p_moon text) FROM anon;
GRANT ALL ON FUNCTION public.choose_moon(p_session_id uuid, p_moon text) TO authenticated;
GRANT ALL ON FUNCTION public.choose_moon(p_session_id uuid, p_moon text) TO service_role;
