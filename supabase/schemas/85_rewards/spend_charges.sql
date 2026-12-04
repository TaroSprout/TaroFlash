SET check_function_bodies = false;

CREATE FUNCTION public.spend_charges(p_spends jsonb) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
  v_member uuid := public.active_member_id();
  v_spend record;
BEGIN
  IF v_member IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  IF jsonb_typeof(p_spends) IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION 'Spends must be a JSON array' USING errcode = 'invalid_parameter_value';
  END IF;

  IF jsonb_array_length(p_spends) > 100 THEN
    RAISE EXCEPTION 'Too many spends: %', jsonb_array_length(p_spends) USING errcode = 'program_limit_exceeded';
  END IF;

  IF public.capability_is_live_for('session_rewards', v_member) THEN
    PERFORM pg_advisory_xact_lock(hashtext(v_member::text));

    FOR v_spend IN
      SELECT e.value ->> 'key' AS item_key,
             nullif(e.value ->> 'occasion', '') AS occasion
        FROM jsonb_array_elements(p_spends) WITH ORDINALITY AS e(value, ord)
       ORDER BY e.ord
    LOOP
      CONTINUE WHEN v_spend.item_key IS NULL
                 OR NOT (v_spend.item_key = ANY (public.power_up_keys()))
                 OR v_spend.occasion IS NULL
                 OR length(v_spend.occasion) > 128;

      CONTINUE WHEN (
        SELECT COALESCE(sum(il.delta), 0)
          FROM public.item_ledger il
         WHERE il.member_id = v_member
           AND il.item_key = v_spend.item_key
      ) <= 0;

      INSERT INTO public.item_ledger (member_id, item_key, delta, occasion)
      VALUES (v_member, v_spend.item_key, -1, v_spend.occasion)
      ON CONFLICT (member_id, item_key, occasion) DO NOTHING;
    END LOOP;

    UPDATE public.loadouts l
       SET keys = ARRAY(
             SELECT u.item_key
               FROM unnest(l.keys) WITH ORDINALITY AS u(item_key, ord)
              WHERE (
                SELECT COALESCE(sum(il.delta), 0)
                  FROM public.item_ledger il
                 WHERE il.member_id = v_member
                   AND il.item_key = u.item_key
              ) > 0
              ORDER BY u.ord
           ),
           updated_at = now()
     WHERE l.member_id = v_member
       AND EXISTS (
         SELECT 1
           FROM unnest(l.keys) AS k(item_key)
          WHERE (
            SELECT COALESCE(sum(il.delta), 0)
              FROM public.item_ledger il
             WHERE il.member_id = v_member
               AND il.item_key = k.item_key
          ) <= 0
       );
  END IF;

  RETURN jsonb_build_object(
    'owned', public.get_owned_items(),
    'loadout', COALESCE(
      (SELECT to_jsonb(l.keys) FROM public.loadouts l WHERE l.member_id = v_member),
      '[]'::jsonb
    )
  );
END;
$$;


ALTER FUNCTION public.spend_charges(p_spends jsonb) OWNER TO postgres;


REVOKE ALL ON FUNCTION public.spend_charges(p_spends jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.spend_charges(p_spends jsonb) FROM anon;
GRANT EXECUTE ON FUNCTION public.spend_charges(p_spends jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.spend_charges(p_spends jsonb) TO service_role;
