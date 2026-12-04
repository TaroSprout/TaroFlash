set check_function_bodies = off;

CREATE OR REPLACE FUNCTION public.power_up_keys()
 RETURNS text[]
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$
  SELECT ARRAY['new_card', 'long_held']::text[];
$function$
;

CREATE OR REPLACE FUNCTION public.grant_starter_items()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  INSERT INTO public.item_ledger (member_id, item_key, delta, occasion)
  SELECT NEW.id, s.item_key, 1, 'starter'
    FROM unnest(public.power_up_keys()) AS s(item_key)
  ON CONFLICT (member_id, item_key, occasion) DO NOTHING;

  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.set_loadout(p_keys jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_member uuid := public.active_member_id();
  v_length integer;
  v_valid integer;
  v_keys text[];
BEGIN
  IF v_member IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  IF jsonb_typeof(p_keys) IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION 'Loadout must be a JSON array' USING errcode = 'invalid_parameter_value';
  END IF;

  v_length := jsonb_array_length(p_keys);

  IF v_length <= 3 THEN
    SELECT count(DISTINCT w.item_key)::integer
      INTO v_valid
      FROM jsonb_array_elements(p_keys) AS e(value)
      JOIN unnest(public.power_up_keys()) AS w(item_key) ON jsonb_typeof(e.value) = 'string' AND w.item_key = e.value #>> '{}'
     WHERE (
       SELECT COALESCE(sum(il.delta), 0)
         FROM public.item_ledger il
        WHERE il.member_id = v_member
          AND il.item_key = w.item_key
     ) > 0;
  END IF;

  IF v_length <= 3 AND v_valid = v_length THEN
    SELECT COALESCE(array_agg(e.value #>> '{}' ORDER BY e.ord), '{}'::text[])
      INTO v_keys
      FROM jsonb_array_elements(p_keys) WITH ORDINALITY AS e(value, ord);

    INSERT INTO public.loadouts (member_id, keys)
    VALUES (v_member, v_keys)
    ON CONFLICT (member_id) DO UPDATE SET keys = EXCLUDED.keys, updated_at = now();

    RETURN to_jsonb(v_keys);
  END IF;

  SELECT l.keys
    INTO v_keys
    FROM public.loadouts l
   WHERE l.member_id = v_member;

  RETURN COALESCE(to_jsonb(v_keys), '[]'::jsonb);
END;
$function$
;


REVOKE ALL ON FUNCTION public.power_up_keys() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.power_up_keys() FROM anon;
REVOKE ALL ON FUNCTION public.power_up_keys() FROM authenticated;
GRANT ALL ON FUNCTION public.power_up_keys() TO service_role;
