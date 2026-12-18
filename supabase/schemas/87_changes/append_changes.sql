SET check_function_bodies = false;

CREATE FUNCTION public.append_changes(p_changes jsonb) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
  v_member uuid := public.active_member_id();
  v_change record;
  v_change_id uuid;
  v_seq bigint;
  v_next bigint;
  v_result jsonb := '[]'::jsonb;
BEGIN
  IF v_member IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  IF jsonb_typeof(p_changes) IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION 'Changes must be a JSON array' USING errcode = 'invalid_parameter_value';
  END IF;

  IF jsonb_array_length(p_changes) > 500 THEN
    RAISE EXCEPTION 'Too many changes: %', jsonb_array_length(p_changes) USING errcode = 'program_limit_exceeded';
  END IF;

  FOR v_change IN
    SELECT e.value, e.ord - 1 AS idx
      FROM jsonb_array_elements(p_changes) WITH ORDINALITY AS e(value, ord)
     ORDER BY e.ord
  LOOP
    IF jsonb_typeof(v_change.value) IS DISTINCT FROM 'object'
       OR jsonb_typeof(v_change.value -> 'change_id') IS DISTINCT FROM 'string'
       OR NOT (v_change.value ->> 'change_id') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
       OR jsonb_typeof(v_change.value -> 'write_name') IS DISTINCT FROM 'string'
       OR (v_change.value ->> 'write_name') = ''
       OR jsonb_typeof(v_change.value -> 'format') IS DISTINCT FROM 'number'
       OR (v_change.value ->> 'format')::numeric <> trunc((v_change.value ->> 'format')::numeric)
       OR (v_change.value ->> 'format')::numeric NOT BETWEEN -2147483648 AND 2147483647
       OR NOT (v_change.value ? 'args') THEN
      RAISE EXCEPTION 'Malformed change at index %', v_change.idx USING errcode = 'invalid_parameter_value';
    END IF;

    IF octet_length((v_change.value -> 'args')::text) > 65536 THEN
      RAISE EXCEPTION 'Change at index % is too large', v_change.idx USING errcode = 'program_limit_exceeded';
    END IF;
  END LOOP;

  PERFORM pg_advisory_xact_lock(hashtext('change_log'), hashtext(v_member::text));

  SELECT COALESCE(max(cl.seq), 0) INTO v_next
    FROM public.change_log cl
   WHERE cl.member_id = v_member;

  FOR v_change IN
    SELECT e.value
      FROM jsonb_array_elements(p_changes) WITH ORDINALITY AS e(value, ord)
     ORDER BY e.ord
  LOOP
    v_change_id := (v_change.value ->> 'change_id')::uuid;

    SELECT cl.seq INTO v_seq
      FROM public.change_log cl
     WHERE cl.member_id = v_member
       AND cl.change_id = v_change_id;

    IF v_seq IS NULL THEN
      v_next := v_next + 1;
      v_seq := v_next;
      INSERT INTO public.change_log (member_id, seq, change_id, write_name, format, args)
      VALUES (
        v_member,
        v_seq,
        v_change_id,
        v_change.value ->> 'write_name',
        (v_change.value ->> 'format')::numeric::integer,
        v_change.value -> 'args'
      );
    END IF;

    v_result := v_result || jsonb_build_array(jsonb_build_object('change_id', v_change_id::text, 'seq', v_seq));
  END LOOP;

  RETURN v_result;
END;
$$;


ALTER FUNCTION public.append_changes(p_changes jsonb) OWNER TO postgres;


REVOKE ALL ON FUNCTION public.append_changes(p_changes jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.append_changes(p_changes jsonb) FROM anon;
GRANT EXECUTE ON FUNCTION public.append_changes(p_changes jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.append_changes(p_changes jsonb) TO service_role;
