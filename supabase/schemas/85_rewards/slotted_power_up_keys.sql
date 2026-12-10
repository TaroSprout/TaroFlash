CREATE FUNCTION public.slotted_power_up_keys() RETURNS text[]
    LANGUAGE sql IMMUTABLE
    SET search_path TO 'public'
    AS $$
  SELECT ARRAY['beginners_luck', 'steady_hand', 'hot_hand', 'redemption', 'grit', 'long_shot', 'consolation']::text[];
$$;


ALTER FUNCTION public.slotted_power_up_keys() OWNER TO postgres;


REVOKE ALL ON FUNCTION public.slotted_power_up_keys() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.slotted_power_up_keys() FROM anon;
REVOKE ALL ON FUNCTION public.slotted_power_up_keys() FROM authenticated;
GRANT ALL ON FUNCTION public.slotted_power_up_keys() TO service_role;
