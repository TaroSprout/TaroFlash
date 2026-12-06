CREATE FUNCTION public.power_up_keys() RETURNS text[]
    LANGUAGE sql IMMUTABLE
    SET search_path TO 'public'
    AS $$
  SELECT ARRAY['new_card', 'long_held', 'reshuffle', 'hot_hand']::text[];
$$;


ALTER FUNCTION public.power_up_keys() OWNER TO postgres;


REVOKE ALL ON FUNCTION public.power_up_keys() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.power_up_keys() FROM anon;
REVOKE ALL ON FUNCTION public.power_up_keys() FROM authenticated;
GRANT ALL ON FUNCTION public.power_up_keys() TO service_role;
