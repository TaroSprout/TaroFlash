SET check_function_bodies = false;

CREATE FUNCTION public.award_paperclips(p_awards jsonb) RETURNS bigint
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
  v_member uuid := public.active_member_id();
  v_balance bigint;
  v_study_live boolean;
BEGIN
  IF v_member IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  IF jsonb_typeof(p_awards) IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION 'Awards must be a JSON array' USING errcode = 'invalid_parameter_value';
  END IF;

  IF jsonb_array_length(p_awards) > 100 THEN
    RAISE EXCEPTION 'Too many awards: %', jsonb_array_length(p_awards) USING errcode = 'program_limit_exceeded';
  END IF;

  v_study_live := public.capability_is_live_for('session_rewards', v_member);

  INSERT INTO public.paperclip_ledger (member_id, amount, rule_key, occasion)
  SELECT v_member, least(a.amount, b.bound), r.rule_key, a.occasion
    FROM (
      SELECT e.value ->> 'key' AS rule_key,
             nullif(e.value ->> 'occasion', '') AS occasion,
             floor((e.value ->> 'amount')::numeric)::bigint AS amount,
             e.ord
        FROM jsonb_array_elements(p_awards) WITH ORDINALITY AS e(value, ord)
    ) a
    JOIN (
      VALUES ('study.session_score', 0.2::numeric)
    ) AS r(rule_key, clips_per_pass) ON r.rule_key = a.rule_key
    CROSS JOIN LATERAL (
      SELECT CASE
               WHEN a.occasion ~ '^session:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}:score$'
               THEN split_part(a.occasion, ':', 2)::uuid
             END AS session_id
    ) s
    CROSS JOIN LATERAL (
      SELECT floor(r.clips_per_pass * count(DISTINCT rl.card_id))::bigint AS bound
        FROM public.review_logs rl
       WHERE rl.member_id = v_member
         AND rl.session_id = s.session_id
    ) b
   WHERE a.occasion IS NOT NULL
     AND s.session_id IS NOT NULL
     AND a.amount > 0
     AND b.bound > 0
     AND (v_study_live OR r.rule_key NOT LIKE 'study.%')
   ORDER BY a.ord
  ON CONFLICT (member_id, rule_key, occasion) WHERE occasion IS NOT NULL DO NOTHING;

  SELECT COALESCE(sum(pl.amount), 0)::bigint
    INTO v_balance
    FROM public.paperclip_ledger pl
   WHERE pl.member_id = v_member;

  RETURN v_balance;
END;
$$;


ALTER FUNCTION public.award_paperclips(p_awards jsonb) OWNER TO postgres;


REVOKE ALL ON FUNCTION public.award_paperclips(p_awards jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.award_paperclips(p_awards jsonb) FROM anon;
GRANT EXECUTE ON FUNCTION public.award_paperclips(p_awards jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.award_paperclips(p_awards jsonb) TO service_role;
