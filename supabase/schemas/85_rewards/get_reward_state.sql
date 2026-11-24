SET check_function_bodies = false;

CREATE FUNCTION public.get_reward_state() RETURNS TABLE(balance bigint, remainder bigint)
    LANGUAGE sql STABLE
    AS $$
  SELECT
    COALESCE((
      SELECT pb.balance
        FROM public.paperclip_balance pb
       WHERE pb.member_id = public.active_member_id()
    ), 0)::bigint AS balance,
    (COALESCE((
      SELECT sum(pl.amount)
        FROM public.paperclip_ledger pl
       WHERE pl.member_id = public.active_member_id()
    ), 0) % 1000)::bigint AS remainder;
$$;


ALTER FUNCTION public.get_reward_state() OWNER TO postgres;


REVOKE ALL ON FUNCTION public.get_reward_state() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_reward_state() FROM anon;
GRANT ALL ON FUNCTION public.get_reward_state() TO authenticated;
GRANT ALL ON FUNCTION public.get_reward_state() TO service_role;
