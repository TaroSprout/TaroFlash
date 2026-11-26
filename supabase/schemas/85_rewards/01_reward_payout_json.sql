SET check_function_bodies = false;

CREATE FUNCTION public.reward_payout_json(p_payout public.paperclip_ledger) RETURNS jsonb
    LANGUAGE sql STABLE
    AS $$
  SELECT jsonb_build_object(
           'event_id', p_payout.event_id,
           'rule_key', p_payout.rule_key,
           'occasion', p_payout.occasion,
           'amount', p_payout.amount,
           'before', COALESCE((
             SELECT sum(prior.amount)
               FROM public.paperclip_ledger prior
              WHERE prior.member_id = p_payout.member_id
                AND prior.id < p_payout.id
           ), 0)
         );
$$;


ALTER FUNCTION public.reward_payout_json(p_payout public.paperclip_ledger) OWNER TO postgres;


REVOKE ALL ON FUNCTION public.reward_payout_json(p_payout public.paperclip_ledger) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.reward_payout_json(p_payout public.paperclip_ledger) FROM anon;
GRANT EXECUTE ON FUNCTION public.reward_payout_json(p_payout public.paperclip_ledger) TO authenticated;
GRANT EXECUTE ON FUNCTION public.reward_payout_json(p_payout public.paperclip_ledger) TO service_role;
