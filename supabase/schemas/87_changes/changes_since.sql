SET check_function_bodies = false;

CREATE FUNCTION public.changes_since(p_after bigint, p_limit integer) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY INVOKER
    SET search_path TO 'public'
    AS $$
DECLARE
  v_member uuid := public.active_member_id();
  v_entries jsonb;
  v_fetched integer;
BEGIN
  IF v_member IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  IF p_after IS NULL OR p_after < 0 THEN
    RAISE EXCEPTION 'p_after must be zero or more' USING errcode = 'invalid_parameter_value';
  END IF;

  IF p_limit IS NULL OR p_limit < 1 OR p_limit > 500 THEN
    RAISE EXCEPTION 'p_limit must be between 1 and 500' USING errcode = 'invalid_parameter_value';
  END IF;

  WITH page AS (
    SELECT cl.seq, cl.change_id, cl.write_name, cl.format, cl.args, cl.recorded_at,
           row_number() OVER (ORDER BY cl.seq) AS rn
      FROM public.change_log cl
     WHERE cl.member_id = v_member
       AND cl.seq > p_after
     ORDER BY cl.seq
     LIMIT p_limit + 1
  )
  SELECT count(*)::integer,
         COALESCE(
           jsonb_agg(
             jsonb_build_object(
               'seq', page.seq,
               'change_id', page.change_id,
               'write_name', page.write_name,
               'format', page.format,
               'args', page.args,
               'recorded_at', page.recorded_at
             ) ORDER BY page.seq
           ) FILTER (WHERE page.rn <= p_limit),
           '[]'::jsonb
         )
    INTO v_fetched, v_entries
    FROM page;

  RETURN jsonb_build_object('entries', v_entries, 'has_more', v_fetched > p_limit);
END;
$$;


ALTER FUNCTION public.changes_since(p_after bigint, p_limit integer) OWNER TO postgres;


REVOKE ALL ON FUNCTION public.changes_since(p_after bigint, p_limit integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.changes_since(p_after bigint, p_limit integer) FROM anon;
GRANT EXECUTE ON FUNCTION public.changes_since(p_after bigint, p_limit integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.changes_since(p_after bigint, p_limit integer) TO service_role;
