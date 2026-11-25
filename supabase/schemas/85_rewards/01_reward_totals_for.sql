SET check_function_bodies = false;

CREATE FUNCTION public.reward_totals_for(p_member uuid) RETURNS TABLE(balance bigint, remainder bigint)
    LANGUAGE sql STABLE
    SET search_path TO 'public'
    AS $$
  SELECT
    COALESCE((
      SELECT pb.balance
        FROM public.paperclip_balance pb
       WHERE pb.member_id = p_member
    ), 0)::bigint AS balance,
    (COALESCE((
      SELECT sum(pl.amount)
        FROM public.paperclip_ledger pl
       WHERE pl.member_id = p_member
    ), 0) % 1000)::bigint AS remainder;
$$;


ALTER FUNCTION public.reward_totals_for(p_member uuid) OWNER TO postgres;


REVOKE ALL ON FUNCTION public.reward_totals_for(p_member uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.reward_totals_for(p_member uuid) FROM anon;
REVOKE ALL ON FUNCTION public.reward_totals_for(p_member uuid) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.reward_totals_for(p_member uuid) TO service_role;
