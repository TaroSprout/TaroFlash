
  create table "public"."change_log" (
    "member_id" uuid not null,
    "seq" bigint not null,
    "change_id" uuid not null,
    "write_name" text not null,
    "format" integer not null,
    "args" jsonb not null,
    "recorded_at" timestamp with time zone not null default now()
      );


alter table "public"."change_log" enable row level security;

CREATE UNIQUE INDEX change_log_member_id_change_id_key ON public.change_log USING btree (member_id, change_id);

CREATE UNIQUE INDEX change_log_pkey ON public.change_log USING btree (member_id, seq);

alter table "public"."change_log" add constraint "change_log_pkey" PRIMARY KEY using index "change_log_pkey";

alter table "public"."change_log" add constraint "change_log_member_id_change_id_key" UNIQUE using index "change_log_member_id_change_id_key";

alter table "public"."change_log" add constraint "change_log_member_id_fkey" FOREIGN KEY (member_id) REFERENCES public.members(id) ON DELETE CASCADE not valid;

alter table "public"."change_log" validate constraint "change_log_member_id_fkey";

set check_function_bodies = off;

CREATE OR REPLACE FUNCTION public.append_changes(p_changes jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_member uuid := public.active_member_id();
  v_change record;
  v_change_id uuid;
  v_seq bigint;
  v_next bigint;
  v_result jsonb := '[]'::jsonb;
BEGIN
  IF v_member IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  IF jsonb_typeof(p_changes) IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION 'Changes must be a JSON array' USING errcode = 'invalid_parameter_value';
  END IF;

  IF jsonb_array_length(p_changes) > 500 THEN
    RAISE EXCEPTION 'Too many changes: %', jsonb_array_length(p_changes) USING errcode = 'program_limit_exceeded';
  END IF;

  FOR v_change IN
    SELECT e.value, e.ord - 1 AS idx
      FROM jsonb_array_elements(p_changes) WITH ORDINALITY AS e(value, ord)
     ORDER BY e.ord
  LOOP
    IF jsonb_typeof(v_change.value) IS DISTINCT FROM 'object'
       OR jsonb_typeof(v_change.value -> 'change_id') IS DISTINCT FROM 'string'
       OR NOT (v_change.value ->> 'change_id') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
       OR jsonb_typeof(v_change.value -> 'write_name') IS DISTINCT FROM 'string'
       OR (v_change.value ->> 'write_name') = ''
       OR jsonb_typeof(v_change.value -> 'format') IS DISTINCT FROM 'number'
       OR (v_change.value ->> 'format')::numeric <> trunc((v_change.value ->> 'format')::numeric)
       OR (v_change.value ->> 'format')::numeric NOT BETWEEN -2147483648 AND 2147483647
       OR NOT (v_change.value ? 'args') THEN
      RAISE EXCEPTION 'Malformed change at index %', v_change.idx USING errcode = 'invalid_parameter_value';
    END IF;
  END LOOP;

  PERFORM pg_advisory_xact_lock(hashtext('change_log'), hashtext(v_member::text));

  SELECT COALESCE(max(cl.seq), 0) INTO v_next
    FROM public.change_log cl
   WHERE cl.member_id = v_member;

  FOR v_change IN
    SELECT e.value
      FROM jsonb_array_elements(p_changes) WITH ORDINALITY AS e(value, ord)
     ORDER BY e.ord
  LOOP
    v_change_id := (v_change.value ->> 'change_id')::uuid;

    SELECT cl.seq INTO v_seq
      FROM public.change_log cl
     WHERE cl.member_id = v_member
       AND cl.change_id = v_change_id;

    IF v_seq IS NULL THEN
      v_next := v_next + 1;
      v_seq := v_next;
      INSERT INTO public.change_log (member_id, seq, change_id, write_name, format, args)
      VALUES (
        v_member,
        v_seq,
        v_change_id,
        v_change.value ->> 'write_name',
        (v_change.value ->> 'format')::numeric::integer,
        v_change.value -> 'args'
      );
    END IF;

    v_result := v_result || jsonb_build_array(jsonb_build_object('change_id', v_change_id::text, 'seq', v_seq));
  END LOOP;

  RETURN v_result;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.changes_since(p_after bigint, p_limit integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public'
AS $function$
DECLARE
  v_member uuid := public.active_member_id();
  v_entries jsonb;
  v_fetched integer;
BEGIN
  IF v_member IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  IF p_after IS NULL OR p_after < 0 THEN
    RAISE EXCEPTION 'p_after must be zero or more' USING errcode = 'invalid_parameter_value';
  END IF;

  IF p_limit IS NULL OR p_limit < 1 OR p_limit > 500 THEN
    RAISE EXCEPTION 'p_limit must be between 1 and 500' USING errcode = 'invalid_parameter_value';
  END IF;

  WITH page AS (
    SELECT cl.seq, cl.change_id, cl.write_name, cl.format, cl.args, cl.recorded_at,
           row_number() OVER (ORDER BY cl.seq) AS rn
      FROM public.change_log cl
     WHERE cl.member_id = v_member
       AND cl.seq > p_after
     ORDER BY cl.seq
     LIMIT p_limit + 1
  )
  SELECT count(*)::integer,
         COALESCE(
           jsonb_agg(
             jsonb_build_object(
               'seq', page.seq,
               'change_id', page.change_id,
               'write_name', page.write_name,
               'format', page.format,
               'args', page.args,
               'recorded_at', page.recorded_at
             ) ORDER BY page.seq
           ) FILTER (WHERE page.rn <= p_limit),
           '[]'::jsonb
         )
    INTO v_fetched, v_entries
    FROM page;

  RETURN jsonb_build_object('entries', v_entries, 'has_more', v_fetched > p_limit);
END;
$function$
;

grant delete on table "public"."change_log" to "anon";

grant insert on table "public"."change_log" to "anon";

grant references on table "public"."change_log" to "anon";

grant select on table "public"."change_log" to "anon";

grant trigger on table "public"."change_log" to "anon";

grant truncate on table "public"."change_log" to "anon";

grant update on table "public"."change_log" to "anon";

grant delete on table "public"."change_log" to "authenticated";

grant insert on table "public"."change_log" to "authenticated";

grant references on table "public"."change_log" to "authenticated";

grant select on table "public"."change_log" to "authenticated";

grant trigger on table "public"."change_log" to "authenticated";

grant truncate on table "public"."change_log" to "authenticated";

grant update on table "public"."change_log" to "authenticated";

grant delete on table "public"."change_log" to "service_role";

grant insert on table "public"."change_log" to "service_role";

grant references on table "public"."change_log" to "service_role";

grant select on table "public"."change_log" to "service_role";

grant trigger on table "public"."change_log" to "service_role";

grant truncate on table "public"."change_log" to "service_role";

grant update on table "public"."change_log" to "service_role";


  create policy "members can read their own changes"
  on "public"."change_log"
  as permissive
  for select
  to authenticated
using ((( SELECT public.active_member_id() AS active_member_id) = member_id));



REVOKE ALL ON FUNCTION public.append_changes(p_changes jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.append_changes(p_changes jsonb) FROM anon;
GRANT EXECUTE ON FUNCTION public.append_changes(p_changes jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.append_changes(p_changes jsonb) TO service_role;

REVOKE ALL ON FUNCTION public.changes_since(p_after bigint, p_limit integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.changes_since(p_after bigint, p_limit integer) FROM anon;
GRANT EXECUTE ON FUNCTION public.changes_since(p_after bigint, p_limit integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.changes_since(p_after bigint, p_limit integer) TO service_role;
