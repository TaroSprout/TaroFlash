set check_function_bodies = off;

CREATE OR REPLACE FUNCTION public.buy_items(p_purchases jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
    INSERT INTO public.paperclip_ledger (member_id, amount, rule_key, occasion)
    SELECT v_member, -p.cost::bigint, p.rule_key, p.occasion
      FROM (
        SELECT e.value ->> 'key' AS rule_key,
               nullif(e.value ->> 'occasion', '') AS occasion,
               CASE WHEN jsonb_typeof(e.value -> 'cost') = 'number'
                    THEN (e.value ->> 'cost')::numeric
               END AS cost,
               e.ord
          FROM jsonb_array_elements(p_purchases) WITH ORDINALITY AS e(value, ord)
      ) p
     WHERE p.rule_key LIKE 'shop._%'
       AND p.occasion IS NOT NULL
       AND p.cost >= 1
       AND p.cost <= 9223372036854775807
       AND p.cost = trunc(p.cost)
     ORDER BY p.ord
    ON CONFLICT (member_id, rule_key, occasion) WHERE occasion IS NOT NULL DO NOTHING;
  END IF;

  SELECT COALESCE(sum(pl.amount), 0)::bigint
    INTO v_balance
    FROM public.paperclip_ledger pl
   WHERE pl.member_id = v_member;

  RETURN jsonb_build_object('balance', v_balance, 'owned', public.get_owned_items());
END;
$function$
;

CREATE OR REPLACE FUNCTION public.get_owned_items()
 RETURNS jsonb
 LANGUAGE sql
 STABLE
AS $function$
  SELECT COALESCE(jsonb_object_agg(owned.rule_key, owned.n), '{}'::jsonb)
    FROM (
      SELECT pl.rule_key, count(*) AS n
        FROM public.paperclip_ledger pl
       WHERE pl.member_id = public.active_member_id()
         AND pl.amount < 0
       GROUP BY pl.rule_key
    ) owned;
$function$
;


REVOKE ALL ON FUNCTION public.buy_items(p_purchases jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.buy_items(p_purchases jsonb) FROM anon;
GRANT EXECUTE ON FUNCTION public.buy_items(p_purchases jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.buy_items(p_purchases jsonb) TO service_role;

REVOKE ALL ON FUNCTION public.get_owned_items() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_owned_items() FROM anon;
GRANT ALL ON FUNCTION public.get_owned_items() TO authenticated;
GRANT ALL ON FUNCTION public.get_owned_items() TO service_role;
