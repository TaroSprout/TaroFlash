-- Hand-organized declarative schema (by domain). Edit freely — this file is the
-- canonical definition. Run `supabase db diff -f <name>` after editing to
-- produce the migration.
SET check_function_bodies = false;

CREATE FUNCTION public.apply_reward(p_member uuid, p_rewards jsonb, p_member_reward bigint) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    AS $$
DECLARE
  v_reward jsonb;
  v_kind   text;
BEGIN
  FOR v_reward IN SELECT * FROM jsonb_array_elements(p_rewards)
  LOOP
    v_kind := v_reward ->> 'kind';

    IF v_kind = 'paperclips' THEN
      INSERT INTO public.paperclip_ledger (member_id, amount, rule_key, member_reward_id, occasion)
      VALUES (p_member, (v_reward ->> 'amount')::bigint, COALESCE(v_reward ->> 'rule_key', 'milestone'), p_member_reward, v_reward ->> 'occasion')
      ON CONFLICT (member_id, rule_key, occasion) WHERE occasion IS NOT NULL DO NOTHING;
    ELSE
      RAISE EXCEPTION 'Unknown reward kind: %', v_kind;
    END IF;
  END LOOP;
END;
$$;


ALTER FUNCTION public.apply_reward(p_member uuid, p_rewards jsonb, p_member_reward bigint) OWNER TO postgres;


-- Internal seam, never client-callable: db diff emits no grants, so a new
-- definer function lands EXECUTE-able by PUBLIC unless revoked by hand.
REVOKE ALL ON FUNCTION public.apply_reward(p_member uuid, p_rewards jsonb, p_member_reward bigint) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.apply_reward(p_member uuid, p_rewards jsonb, p_member_reward bigint) FROM anon;
REVOKE ALL ON FUNCTION public.apply_reward(p_member uuid, p_rewards jsonb, p_member_reward bigint) FROM authenticated;
GRANT ALL ON FUNCTION public.apply_reward(p_member uuid, p_rewards jsonb, p_member_reward bigint) TO service_role;
