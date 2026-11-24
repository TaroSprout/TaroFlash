SET check_function_bodies = false;

CREATE FUNCTION public.commit_reward_events(p_member uuid, p_events jsonb, p_grants jsonb) RETURNS jsonb
    LANGUAGE plpgsql
    SET search_path TO 'public'
    AS $$
DECLARE
  v_event    jsonb;
  v_id       uuid;
  v_recorded uuid[] := '{}';
  v_sent     uuid[];
  v_total    numeric;
BEGIN
  PERFORM 1
     FROM public.members m
    WHERE m.id = p_member
      AND m.delete_at IS NULL
      FOR SHARE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'No active member %', p_member USING errcode = 'no_data_found';
  END IF;

  IF jsonb_array_length(p_events) > 100 THEN
    RAISE EXCEPTION 'Too many reward events: %', jsonb_array_length(p_events) USING errcode = 'program_limit_exceeded';
  END IF;

  FOR v_event IN
    SELECT e.value
      FROM jsonb_array_elements(p_events) WITH ORDINALITY AS e(value, ord)
     ORDER BY e.ord
  LOOP
    INSERT INTO public.reward_events (member_id, id, type, occurred_at, payload, buckets, recorded_at)
    VALUES (
      p_member,
      (v_event ->> 'id')::uuid,
      v_event ->> 'type',
      (v_event ->> 'occurred_at')::timestamptz,
      v_event -> 'payload',
      ARRAY(SELECT jsonb_array_elements_text(v_event -> 'buckets')),
      clock_timestamp()
    )
    ON CONFLICT (member_id, id) DO NOTHING
    RETURNING id INTO v_id;

    IF v_id IS NOT NULL THEN
      v_recorded := v_recorded || v_id;
    END IF;
  END LOOP;

  IF public.capability_is_live_for('session_rewards', p_member) THEN
    INSERT INTO public.paperclip_ledger (member_id, amount, source, occasion, event_id)
    SELECT p_member, (g.value ->> 'amount')::bigint, g.value ->> 'rule_key', g.value ->> 'occasion', (g.value ->> 'event_id')::uuid
      FROM jsonb_array_elements(p_grants) WITH ORDINALITY AS g(value, ord)
     WHERE (g.value ->> 'event_id')::uuid = ANY (v_recorded)
       AND (g.value ->> 'amount')::bigint > 0
     ORDER BY g.ord
    ON CONFLICT (member_id, source, occasion) WHERE occasion IS NOT NULL DO NOTHING;
  END IF;

  v_sent := ARRAY(SELECT (e.value ->> 'id')::uuid FROM jsonb_array_elements(p_events) AS e(value));

  SELECT COALESCE(sum(pl.amount), 0)
    INTO v_total
    FROM public.paperclip_ledger pl
   WHERE pl.member_id = p_member;

  RETURN jsonb_build_object(
    'recorded', to_jsonb(v_recorded),
    'paid', COALESCE((
      SELECT jsonb_agg(
               jsonb_build_object('event_id', pl.event_id, 'rule_key', pl.source, 'occasion', pl.occasion, 'amount', pl.amount)
               ORDER BY pl.id
             )
        FROM public.paperclip_ledger pl
       WHERE pl.member_id = p_member
         AND pl.event_id = ANY (v_sent)
    ), '[]'::jsonb),
    'balance', COALESCE((
      SELECT pb.balance
        FROM public.paperclip_balance pb
       WHERE pb.member_id = p_member
    ), 0),
    'remainder', (v_total % 1000)::bigint
  );
END;
$$;


ALTER FUNCTION public.commit_reward_events(p_member uuid, p_events jsonb, p_grants jsonb) OWNER TO postgres;


REVOKE ALL ON FUNCTION public.commit_reward_events(p_member uuid, p_events jsonb, p_grants jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.commit_reward_events(p_member uuid, p_events jsonb, p_grants jsonb) FROM anon;
REVOKE ALL ON FUNCTION public.commit_reward_events(p_member uuid, p_events jsonb, p_grants jsonb) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.commit_reward_events(p_member uuid, p_events jsonb, p_grants jsonb) TO service_role;
