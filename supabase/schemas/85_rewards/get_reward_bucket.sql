SET check_function_bodies = false;

CREATE FUNCTION public.get_reward_bucket(p_bucket text) RETURNS jsonb
    LANGUAGE sql STABLE
    AS $$
  WITH bucket_events AS (
    SELECT re.id, re.type, re.occurred_at, re.payload, re.recorded_at
      FROM public.reward_events re
     WHERE re.member_id = public.active_member_id()
       AND re.buckets @> ARRAY[p_bucket]
  )
  SELECT jsonb_build_object(
    'events', COALESCE((
      SELECT jsonb_agg(
               jsonb_build_object('id', be.id, 'type', be.type, 'occurred_at', be.occurred_at, 'payload', be.payload)
               ORDER BY be.recorded_at, be.id
             )
        FROM bucket_events be
    ), '[]'::jsonb),
    'paid', COALESCE((
      SELECT jsonb_agg(
               jsonb_build_object('event_id', pl.event_id, 'rule_key', pl.source, 'occasion', pl.occasion, 'amount', pl.amount)
               ORDER BY pl.id
             )
        FROM public.paperclip_ledger pl
        JOIN bucket_events be ON be.id = pl.event_id
       WHERE pl.member_id = public.active_member_id()
    ), '[]'::jsonb)
  );
$$;


ALTER FUNCTION public.get_reward_bucket(p_bucket text) OWNER TO postgres;


REVOKE ALL ON FUNCTION public.get_reward_bucket(p_bucket text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_reward_bucket(p_bucket text) FROM anon;
GRANT ALL ON FUNCTION public.get_reward_bucket(p_bucket text) TO authenticated;
GRANT ALL ON FUNCTION public.get_reward_bucket(p_bucket text) TO service_role;
