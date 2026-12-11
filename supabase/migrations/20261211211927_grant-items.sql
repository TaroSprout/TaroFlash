set check_function_bodies = off;

CREATE OR REPLACE FUNCTION public.grant_items(p_grants jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_member uuid := public.active_member_id();
  v_grant record;
BEGIN
  IF v_member IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  IF jsonb_typeof(p_grants) IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION 'Grants must be a JSON array' USING errcode = 'invalid_parameter_value';
  END IF;

  IF jsonb_array_length(p_grants) > 100 THEN
    RAISE EXCEPTION 'Too many grants: %', jsonb_array_length(p_grants) USING errcode = 'program_limit_exceeded';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext(v_member::text));

  FOR v_grant IN
    SELECT e.value ->> 'key' AS item_key,
           nullif(e.value ->> 'occasion', '') AS occasion
      FROM jsonb_array_elements(p_grants) WITH ORDINALITY AS e(value, ord)
     ORDER BY e.ord
  LOOP
    CONTINUE WHEN v_grant.item_key IS NULL
               OR NOT (v_grant.item_key = ANY (public.power_up_keys()))
               OR v_grant.occasion IS NULL
               OR length(v_grant.occasion) > 128;

    CONTINUE WHEN (
      SELECT COALESCE(sum(il.delta), 0)
        FROM public.item_ledger il
       WHERE il.member_id = v_member
         AND il.item_key = v_grant.item_key
    ) >= public.item_max(v_grant.item_key);

    INSERT INTO public.item_ledger (member_id, item_key, delta, occasion)
    VALUES (v_member, v_grant.item_key, 1, v_grant.occasion)
    ON CONFLICT (member_id, item_key, occasion) DO NOTHING;
  END LOOP;

  RETURN public.get_owned_items();
END;
$function$
;

CREATE OR REPLACE FUNCTION public.item_max(p_key text)
 RETURNS integer
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$
  SELECT m.cap
    FROM (
      VALUES ('redemption', 10), ('hot_hand', 10), ('beginners_luck', 10), ('steady_hand', 10), ('draw_again', 10), ('grit', 10), ('long_shot', 10), ('consolation', 10)
    ) AS m(item_key, cap)
   WHERE m.item_key = p_key;
$function$
;

REVOKE ALL ON FUNCTION public.item_max(p_key text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.item_max(p_key text) FROM anon;
REVOKE ALL ON FUNCTION public.item_max(p_key text) FROM authenticated;
GRANT ALL ON FUNCTION public.item_max(p_key text) TO service_role;

REVOKE ALL ON FUNCTION public.grant_items(p_grants jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.grant_items(p_grants jsonb) FROM anon;
GRANT EXECUTE ON FUNCTION public.grant_items(p_grants jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.grant_items(p_grants jsonb) TO service_role;
