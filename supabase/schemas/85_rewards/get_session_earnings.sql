-- Hand-organized declarative schema (by domain). Edit freely — this file is the
-- canonical definition. Run `supabase db diff -f <name>` after editing to
-- produce the migration.
SET check_function_bodies = false;

-- No SECURITY DEFINER — runs as the caller, so the existing per-member SELECT
-- policies on paperclip_ledger, member_rewards and paperclip_balance are what
-- scope this to the caller's own rows, same as any other client read.
CREATE FUNCTION public.get_session_earnings(p_session_id uuid) RETURNS TABLE(base bigint, bonus bigint, balance bigint)
    LANGUAGE sql STABLE
    AS $$
  SELECT
    -- Base credits the boundary-crossing session, not the sessions that filled the clip →[K:session-base-credited-on-boundary-cross]
    (floor(t.base_cumulative / 1000.0) - floor((t.base_cumulative - t.base_this) / 1000.0))::bigint AS base,
    floor(t.bonus_this / 1000.0)::bigint AS bonus,
    COALESCE((
      SELECT pb.balance
        FROM public.paperclip_balance pb
       WHERE pb.member_id = public.active_member_id()
    ), 0)::bigint AS balance
  FROM (
    SELECT
      COALESCE((
        SELECT sum(pl.amount)
          FROM public.paperclip_ledger pl
         WHERE pl.member_id = public.active_member_id()
           AND pl.source = 'session_base'
      ), 0) AS base_cumulative,
      COALESCE((
        SELECT sum(pl.amount)
          FROM public.paperclip_ledger pl
         WHERE pl.member_id = public.active_member_id()
           AND pl.source = 'session_base'
           AND pl.occasion = 'session:' || p_session_id::text
      ), 0) AS base_this,
      COALESCE((
        SELECT sum(pl.amount)
          FROM public.paperclip_ledger pl
         WHERE pl.member_id = public.active_member_id()
           AND pl.source = 'study.session_completion_bonus'
           AND pl.occasion = 'session:' || p_session_id::text
      ), 0) AS bonus_this
  ) t;
$$;


ALTER FUNCTION public.get_session_earnings(p_session_id uuid) OWNER TO postgres;


REVOKE ALL ON FUNCTION public.get_session_earnings(p_session_id uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_session_earnings(p_session_id uuid) FROM anon;
GRANT ALL ON FUNCTION public.get_session_earnings(p_session_id uuid) TO authenticated;
GRANT ALL ON FUNCTION public.get_session_earnings(p_session_id uuid) TO service_role;
