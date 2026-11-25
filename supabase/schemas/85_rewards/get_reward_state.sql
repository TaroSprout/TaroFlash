SET check_function_bodies = false;

CREATE FUNCTION public.get_reward_state() RETURNS TABLE(balance bigint, remainder bigint)
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  SELECT t.balance, t.remainder
    FROM public.reward_totals_for(( SELECT public.active_member_id() )) t;
$$;


ALTER FUNCTION public.get_reward_state() OWNER TO postgres;


REVOKE ALL ON FUNCTION public.get_reward_state() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_reward_state() FROM anon;
GRANT ALL ON FUNCTION public.get_reward_state() TO authenticated;
GRANT ALL ON FUNCTION public.get_reward_state() TO service_role;
