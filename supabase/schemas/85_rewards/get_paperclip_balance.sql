SET check_function_bodies = false;

CREATE FUNCTION public.get_paperclip_balance() RETURNS bigint
    LANGUAGE sql STABLE
    AS $$
  SELECT COALESCE((
    SELECT pb.balance
      FROM public.paperclip_balance pb
     WHERE pb.member_id = public.active_member_id()
  ), 0)::bigint;
$$;


ALTER FUNCTION public.get_paperclip_balance() OWNER TO postgres;


REVOKE ALL ON FUNCTION public.get_paperclip_balance() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_paperclip_balance() FROM anon;
GRANT ALL ON FUNCTION public.get_paperclip_balance() TO authenticated;
GRANT ALL ON FUNCTION public.get_paperclip_balance() TO service_role;
