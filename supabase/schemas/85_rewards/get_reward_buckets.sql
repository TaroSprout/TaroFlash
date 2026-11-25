SET check_function_bodies = false;

CREATE FUNCTION public.get_reward_buckets(p_member uuid, p_buckets text[]) RETURNS jsonb
    LANGUAGE sql STABLE
    AS $$
  WITH bucket_events AS (
    SELECT re.id, re.type, re.occurred_at, re.payload, re.recorded_at
      FROM public.reward_events re
     WHERE re.member_id = p_member
       AND re.buckets && p_buckets
  )
  SELECT jsonb_build_object(
    'events', COALESCE((
      SELECT jsonb_agg(
               jsonb_build_object('id', be.id, 'type', be.type, 'occurred_at', be.occurred_at, 'payload', be.payload)
               ORDER BY be.recorded_at, be.id
             )
        FROM bucket_events be
    ), '[]'::jsonb),
    'payouts', COALESCE((
      SELECT jsonb_agg(public.reward_payout_json(pl) ORDER BY pl.id)
        FROM public.paperclip_ledger pl
        JOIN bucket_events be ON be.id = pl.event_id
       WHERE pl.member_id = p_member
    ), '[]'::jsonb)
  );
$$;


ALTER FUNCTION public.get_reward_buckets(p_member uuid, p_buckets text[]) OWNER TO postgres;


REVOKE ALL ON FUNCTION public.get_reward_buckets(p_member uuid, p_buckets text[]) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_reward_buckets(p_member uuid, p_buckets text[]) FROM anon;
REVOKE ALL ON FUNCTION public.get_reward_buckets(p_member uuid, p_buckets text[]) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.get_reward_buckets(p_member uuid, p_buckets text[]) TO service_role;
