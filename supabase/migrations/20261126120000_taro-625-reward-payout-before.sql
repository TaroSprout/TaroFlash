CREATE OR REPLACE FUNCTION public.reward_payout_json(p_payout public.paperclip_ledger)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
AS $function$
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
$function$
;
