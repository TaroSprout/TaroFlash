SET check_function_bodies = false;

CREATE FUNCTION public.get_owned_items() RETURNS jsonb
    LANGUAGE sql STABLE
    AS $$
  SELECT COALESCE(jsonb_object_agg(h.item_key, h.n), '{}'::jsonb)
    FROM (
      SELECT il.item_key, sum(il.delta)::bigint AS n
        FROM public.item_ledger il
       WHERE il.member_id = public.active_member_id()
       GROUP BY il.item_key
      HAVING sum(il.delta) > 0
    ) h;
$$;


ALTER FUNCTION public.get_owned_items() OWNER TO postgres;


REVOKE ALL ON FUNCTION public.get_owned_items() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_owned_items() FROM anon;
GRANT ALL ON FUNCTION public.get_owned_items() TO authenticated;
GRANT ALL ON FUNCTION public.get_owned_items() TO service_role;
