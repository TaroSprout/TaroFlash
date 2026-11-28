SET check_function_bodies = false;

CREATE FUNCTION public.close_study_session(p_session_id uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    AS $$
DECLARE
  v_uid uuid := public.active_member_id();
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  IF p_session_id IS NULL THEN
    RETURN;
  END IF;

  INSERT INTO public.study_sessions (id, member_id, closed_at)
  VALUES (p_session_id, v_uid, now())
  ON CONFLICT (id) DO UPDATE
     SET closed_at = COALESCE(public.study_sessions.closed_at, EXCLUDED.closed_at)
   WHERE public.study_sessions.member_id = v_uid;
END;
$$;


ALTER FUNCTION public.close_study_session(p_session_id uuid) OWNER TO postgres;


REVOKE ALL ON FUNCTION public.close_study_session(p_session_id uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.close_study_session(p_session_id uuid) FROM anon;
GRANT ALL ON FUNCTION public.close_study_session(p_session_id uuid) TO authenticated;
GRANT ALL ON FUNCTION public.close_study_session(p_session_id uuid) TO service_role;
