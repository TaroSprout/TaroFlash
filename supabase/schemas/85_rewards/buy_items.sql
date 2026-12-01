SET check_function_bodies = false;

CREATE FUNCTION public.buy_items(p_purchases jsonb) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
  v_member uuid := public.active_member_id();
  v_balance bigint;
BEGIN
  IF v_member IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  IF jsonb_typeof(p_purchases) IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION 'Purchases must be a JSON array' USING errcode = 'invalid_parameter_value';
  END IF;

  IF jsonb_array_length(p_purchases) > 100 THEN
    RAISE EXCEPTION 'Too many purchases: %', jsonb_array_length(p_purchases) USING errcode = 'program_limit_exceeded';
  END IF;

  IF public.capability_is_live_for('session_rewards', v_member) THEN
    WITH charged AS (
      INSERT INTO public.paperclip_ledger (member_id, amount, rule_key, occasion)
      SELECT v_member, -p.cost::bigint, 'shop.' || p.item_key, p.occasion
        FROM (
          SELECT e.value ->> 'key' AS item_key,
                 nullif(e.value ->> 'occasion', '') AS occasion,
                 CASE WHEN jsonb_typeof(e.value -> 'cost') = 'number'
                      THEN (e.value ->> 'cost')::numeric
                 END AS cost,
                 e.ord
            FROM jsonb_array_elements(p_purchases) WITH ORDINALITY AS e(value, ord)
        ) p
       WHERE p.item_key ~ '^[a-z_]+$'
         AND length(p.item_key) <= 64
         AND p.occasion IS NOT NULL
         AND length(p.occasion) <= 128
         AND p.cost >= 1
         AND p.cost <= 9223372036854775807
         AND p.cost = trunc(p.cost)
       ORDER BY p.ord
      ON CONFLICT (member_id, rule_key, occasion) WHERE occasion IS NOT NULL DO NOTHING
      RETURNING rule_key, occasion
    )
    INSERT INTO public.item_ledger (member_id, item_key, delta, occasion)
    SELECT v_member, substr(c.rule_key, length('shop.') + 1), 1, c.occasion
      FROM charged c
    ON CONFLICT (member_id, item_key, occasion) DO NOTHING;
  END IF;

  SELECT COALESCE(sum(pl.amount), 0)::bigint
    INTO v_balance
    FROM public.paperclip_ledger pl
   WHERE pl.member_id = v_member;

  RETURN jsonb_build_object('balance', v_balance, 'owned', public.get_owned_items());
END;
$$;


ALTER FUNCTION public.buy_items(p_purchases jsonb) OWNER TO postgres;


REVOKE ALL ON FUNCTION public.buy_items(p_purchases jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.buy_items(p_purchases jsonb) FROM anon;
GRANT EXECUTE ON FUNCTION public.buy_items(p_purchases jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.buy_items(p_purchases jsonb) TO service_role;
