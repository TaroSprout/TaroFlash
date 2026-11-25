SET check_function_bodies = false;

CREATE FUNCTION public.commit_reward_events(p_member uuid, p_events jsonb, p_buckets_by_event jsonb, p_payouts jsonb) RETURNS jsonb
    LANGUAGE plpgsql
    SET search_path TO 'public'
    AS $$
DECLARE
  v_new_events uuid[];
BEGIN
  PERFORM 1
     FROM public.members m
    WHERE m.id = p_member
      AND m.delete_at IS NULL
      FOR SHARE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'No active member %', p_member USING errcode = 'RW001';
  END IF;

  IF jsonb_array_length(p_events) > 100 THEN
    RAISE EXCEPTION 'Too many reward events: %', jsonb_array_length(p_events) USING errcode = 'program_limit_exceeded';
  END IF;

  WITH inserted AS (
    INSERT INTO public.reward_events (member_id, id, type, occurred_at, payload, buckets, recorded_at)
    SELECT p_member,
           f.id,
           f.value ->> 'type',
           (f.value ->> 'occurred_at')::timestamptz,
           f.value -> 'payload',
           ARRAY(SELECT jsonb_array_elements_text(p_buckets_by_event -> (f.value ->> 'id'))),
           clock_timestamp() + (f.ord - 1) * interval '1 microsecond'
      FROM (
        SELECT DISTINCT ON ((e.value ->> 'id')::uuid)
               (e.value ->> 'id')::uuid AS id,
               e.value,
               e.ord
          FROM jsonb_array_elements(p_events) WITH ORDINALITY AS e(value, ord)
         WHERE p_buckets_by_event ? (e.value ->> 'id')
         ORDER BY (e.value ->> 'id')::uuid, e.ord
      ) f
     ORDER BY f.ord
    ON CONFLICT (member_id, id) DO NOTHING
    RETURNING id
  )
  SELECT COALESCE(array_agg(i.id), '{}')
    INTO v_new_events
    FROM inserted i;

  INSERT INTO public.paperclip_ledger (member_id, amount, rule_key, occasion, event_id)
  SELECT p_member, (np.value ->> 'amount')::bigint, np.value ->> 'rule_key', np.value ->> 'occasion', (np.value ->> 'event_id')::uuid
    FROM jsonb_array_elements(p_payouts) WITH ORDINALITY AS np(value, ord)
   WHERE (np.value ->> 'event_id')::uuid = ANY (v_new_events)
     AND (np.value ->> 'amount')::bigint > 0
   ORDER BY np.ord
  ON CONFLICT (member_id, rule_key, occasion) WHERE occasion IS NOT NULL DO NOTHING;

  RETURN (
    WITH sent AS (
      SELECT DISTINCT (e.value ->> 'id')::uuid AS id
        FROM jsonb_array_elements(p_events) AS e(value)
    ),
    sent_payouts AS (
      SELECT pl.event_id,
             jsonb_agg(public.reward_payout_json(pl) ORDER BY pl.id) AS payouts
        FROM public.paperclip_ledger pl
        JOIN sent s ON s.id = pl.event_id
       WHERE pl.member_id = p_member
       GROUP BY pl.event_id
    ),
    outcomes AS (
      SELECT COALESCE(jsonb_object_agg(
               s.id::text,
               jsonb_build_object(
                 'outcome', CASE WHEN s.id = ANY (v_new_events) THEN 'recorded' ELSE 'duplicate' END,
                 'payouts', COALESCE(sp.payouts, '[]'::jsonb)
               )
             ), '{}'::jsonb) AS events
        FROM sent s
        LEFT JOIN sent_payouts sp ON sp.event_id = s.id
    )
    SELECT jsonb_build_object(
             'events', o.events,
             'balance', t.balance,
             'remainder', t.remainder
           )
      FROM outcomes o
     CROSS JOIN public.reward_totals_for(p_member) t
  );
END;
$$;


ALTER FUNCTION public.commit_reward_events(p_member uuid, p_events jsonb, p_buckets_by_event jsonb, p_payouts jsonb) OWNER TO postgres;


REVOKE ALL ON FUNCTION public.commit_reward_events(p_member uuid, p_events jsonb, p_buckets_by_event jsonb, p_payouts jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.commit_reward_events(p_member uuid, p_events jsonb, p_buckets_by_event jsonb, p_payouts jsonb) FROM anon;
REVOKE ALL ON FUNCTION public.commit_reward_events(p_member uuid, p_events jsonb, p_buckets_by_event jsonb, p_payouts jsonb) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.commit_reward_events(p_member uuid, p_events jsonb, p_buckets_by_event jsonb, p_payouts jsonb) TO service_role;
