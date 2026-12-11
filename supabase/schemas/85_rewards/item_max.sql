CREATE FUNCTION public.item_max(p_key text) RETURNS integer
    LANGUAGE sql IMMUTABLE
    SET search_path TO 'public'
    AS $$
  SELECT m.cap
    FROM (
      VALUES ('redemption', 10), ('hot_hand', 10), ('beginners_luck', 10), ('steady_hand', 10), ('draw_again', 10), ('grit', 10), ('long_shot', 10), ('consolation', 10)
    ) AS m(item_key, cap)
   WHERE m.item_key = p_key;
$$;


ALTER FUNCTION public.item_max(p_key text) OWNER TO postgres;


REVOKE ALL ON FUNCTION public.item_max(p_key text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.item_max(p_key text) FROM anon;
REVOKE ALL ON FUNCTION public.item_max(p_key text) FROM authenticated;
GRANT ALL ON FUNCTION public.item_max(p_key text) TO service_role;
