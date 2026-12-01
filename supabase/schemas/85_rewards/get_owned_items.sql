SET check_function_bodies = false;

CREATE FUNCTION public.get_owned_items() RETURNS jsonb
    LANGUAGE sql STABLE
    AS $$
  SELECT COALESCE(jsonb_object_agg(owned.rule_key, owned.n), '{}'::jsonb)
    FROM (
      SELECT pl.rule_key, count(*) AS n
        FROM public.paperclip_ledger pl
       WHERE pl.member_id = public.active_member_id()
         AND pl.amount < 0
       GROUP BY pl.rule_key
    ) owned;
$$;


ALTER FUNCTION public.get_owned_items() OWNER TO postgres;


REVOKE ALL ON FUNCTION public.get_owned_items() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_owned_items() FROM anon;
GRANT ALL ON FUNCTION public.get_owned_items() TO authenticated;
GRANT ALL ON FUNCTION public.get_owned_items() TO service_role;
