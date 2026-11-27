-- Hand-organized declarative schema (by domain). Edit freely — this file is the
-- canonical definition. Run `supabase db diff -f <name>` after editing to
-- produce the migration.
SET check_function_bodies = false;

-- No SECURITY DEFINER — runs as the caller, so the existing per-member SELECT
-- policies on paperclip_ledger, member_rewards and paperclip_balance are what
-- scope this to the caller's own rows, same as any other client read.
CREATE FUNCTION public.get_session_earnings(p_session_id uuid) RETURNS TABLE(base bigint, bonus bigint)
    LANGUAGE sql STABLE
    AS $$
  SELECT
    COALESCE(sum(pl.amount) FILTER (
      WHERE pl.rule_key = 'study.card_passed'
        AND starts_with(pl.occasion, 'session:' || p_session_id::text || ':')
    ), 0)::bigint AS base,
    COALESCE(sum(pl.amount) FILTER (
      WHERE pl.rule_key = 'study.session_completion_bonus'
        AND pl.occasion = 'session:' || p_session_id::text
    ), 0)::bigint AS bonus
    FROM public.paperclip_ledger pl
   WHERE pl.member_id = public.active_member_id();
$$;


ALTER FUNCTION public.get_session_earnings(p_session_id uuid) OWNER TO postgres;


REVOKE ALL ON FUNCTION public.get_session_earnings(p_session_id uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_session_earnings(p_session_id uuid) FROM anon;
GRANT ALL ON FUNCTION public.get_session_earnings(p_session_id uuid) TO authenticated;
GRANT ALL ON FUNCTION public.get_session_earnings(p_session_id uuid) TO service_role;
