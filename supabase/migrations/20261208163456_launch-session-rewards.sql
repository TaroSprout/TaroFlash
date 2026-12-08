set check_function_bodies = off;

CREATE OR REPLACE FUNCTION public.award_paperclips(p_awards jsonb)
 RETURNS bigint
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

  IF jsonb_typeof(p_awards) IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION 'Awards must be a JSON array' USING errcode = 'invalid_parameter_value';
  END IF;

  IF jsonb_array_length(p_awards) > 100 THEN
    RAISE EXCEPTION 'Too many awards: %', jsonb_array_length(p_awards) USING errcode = 'program_limit_exceeded';
  END IF;

  INSERT INTO public.paperclip_ledger (member_id, amount, rule_key, occasion)
  SELECT v_member, a.amount, r.rule_key, a.occasion
    FROM (
      SELECT e.value ->> 'key' AS rule_key,
             nullif(e.value ->> 'occasion', '') AS occasion,
             floor((e.value ->> 'amount')::numeric)::bigint AS amount,
             e.ord
        FROM jsonb_array_elements(p_awards) WITH ORDINALITY AS e(value, ord)
    ) a
    JOIN (
      VALUES ('study.session_score')
    ) AS r(rule_key) ON r.rule_key = a.rule_key
   WHERE a.occasion IS NOT NULL
     AND a.amount > 0
   ORDER BY a.ord
  ON CONFLICT (member_id, rule_key, occasion) WHERE occasion IS NOT NULL DO NOTHING;

  SELECT COALESCE(sum(pl.amount), 0)::bigint
    INTO v_balance
    FROM public.paperclip_ledger pl
   WHERE pl.member_id = v_member;

  RETURN v_balance;
END;
$function$
;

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

  SELECT COALESCE(sum(pl.amount), 0)::bigint
    INTO v_balance
    FROM public.paperclip_ledger pl
   WHERE pl.member_id = v_member;

  RETURN jsonb_build_object('balance', v_balance, 'owned', public.get_owned_items());
END;
$function$
;

CREATE OR REPLACE FUNCTION public.spend_charges(p_spends jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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

  RETURN jsonb_build_object(
    'owned', public.get_owned_items(),
    'loadout', COALESCE(
      (SELECT to_jsonb(l.keys) FROM public.loadouts l WHERE l.member_id = v_member),
      '[]'::jsonb
    )
  );
END;
$function$
;

DELETE FROM public.capabilities WHERE key = 'session_rewards';
