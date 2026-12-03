
  create table "public"."loadouts" (
    "member_id" uuid not null,
    "keys" text[] not null default '{}'::text[],
    "updated_at" timestamp with time zone not null default now()
      );


alter table "public"."loadouts" enable row level security;

CREATE UNIQUE INDEX loadouts_pkey ON public.loadouts USING btree (member_id);

alter table "public"."loadouts" add constraint "loadouts_pkey" PRIMARY KEY using index "loadouts_pkey";

alter table "public"."loadouts" add constraint "loadouts_keys_check" CHECK ((cardinality(keys) <= 3)) not valid;

alter table "public"."loadouts" validate constraint "loadouts_keys_check";

alter table "public"."loadouts" add constraint "loadouts_member_id_fkey" FOREIGN KEY (member_id) REFERENCES public.members(id) ON DELETE CASCADE not valid;

alter table "public"."loadouts" validate constraint "loadouts_member_id_fkey";

set check_function_bodies = off;

CREATE OR REPLACE FUNCTION public.grant_starter_items()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  INSERT INTO public.item_ledger (member_id, item_key, delta, occasion)
  SELECT NEW.id, s.item_key, 1, 'starter'
    FROM (
      VALUES ('new_card'), ('long_held')
    ) AS s(item_key)
  ON CONFLICT (member_id, item_key, occasion) DO NOTHING;

  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.set_loadout(p_keys jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_member uuid := public.active_member_id();
  v_length integer;
  v_valid integer;
  v_keys text[];
BEGIN
  IF v_member IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  IF jsonb_typeof(p_keys) IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION 'Loadout must be a JSON array' USING errcode = 'invalid_parameter_value';
  END IF;

  v_length := jsonb_array_length(p_keys);

  IF v_length <= 3 THEN
    SELECT count(DISTINCT w.item_key)::integer
      INTO v_valid
      FROM jsonb_array_elements(p_keys) AS e(value)
      JOIN (
        VALUES ('new_card'), ('long_held')
      ) AS w(item_key) ON jsonb_typeof(e.value) = 'string' AND w.item_key = e.value #>> '{}'
     WHERE (
       SELECT COALESCE(sum(il.delta), 0)
         FROM public.item_ledger il
        WHERE il.member_id = v_member
          AND il.item_key = w.item_key
     ) > 0;
  END IF;

  IF v_length <= 3 AND v_valid = v_length THEN
    SELECT COALESCE(array_agg(e.value #>> '{}' ORDER BY e.ord), '{}'::text[])
      INTO v_keys
      FROM jsonb_array_elements(p_keys) WITH ORDINALITY AS e(value, ord);

    INSERT INTO public.loadouts (member_id, keys)
    VALUES (v_member, v_keys)
    ON CONFLICT (member_id) DO UPDATE SET keys = EXCLUDED.keys, updated_at = now();

    RETURN to_jsonb(v_keys);
  END IF;

  SELECT l.keys
    INTO v_keys
    FROM public.loadouts l
   WHERE l.member_id = v_member;

  RETURN COALESCE(to_jsonb(v_keys), '[]'::jsonb);
END;
$function$
;

grant delete on table "public"."loadouts" to "anon";

grant insert on table "public"."loadouts" to "anon";

grant references on table "public"."loadouts" to "anon";

grant select on table "public"."loadouts" to "anon";

grant trigger on table "public"."loadouts" to "anon";

grant truncate on table "public"."loadouts" to "anon";

grant update on table "public"."loadouts" to "anon";

grant delete on table "public"."loadouts" to "authenticated";

grant insert on table "public"."loadouts" to "authenticated";

grant references on table "public"."loadouts" to "authenticated";

grant select on table "public"."loadouts" to "authenticated";

grant trigger on table "public"."loadouts" to "authenticated";

grant truncate on table "public"."loadouts" to "authenticated";

grant update on table "public"."loadouts" to "authenticated";

grant delete on table "public"."loadouts" to "service_role";

grant insert on table "public"."loadouts" to "service_role";

grant references on table "public"."loadouts" to "service_role";

grant select on table "public"."loadouts" to "service_role";

grant trigger on table "public"."loadouts" to "service_role";

grant truncate on table "public"."loadouts" to "service_role";

grant update on table "public"."loadouts" to "service_role";


  create policy "members can view their own loadout"
  on "public"."loadouts"
  as permissive
  for select
  to authenticated
using ((( SELECT public.active_member_id() AS active_member_id) = member_id));


CREATE TRIGGER on_member_created_grant_starter_items AFTER INSERT ON public.members FOR EACH ROW EXECUTE FUNCTION public.grant_starter_items();


REVOKE ALL ON FUNCTION public.set_loadout(p_keys jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.set_loadout(p_keys jsonb) FROM anon;
GRANT EXECUTE ON FUNCTION public.set_loadout(p_keys jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.set_loadout(p_keys jsonb) TO service_role;

REVOKE ALL ON FUNCTION public.grant_starter_items() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.grant_starter_items() FROM anon;
REVOKE ALL ON FUNCTION public.grant_starter_items() FROM authenticated;
GRANT ALL ON FUNCTION public.grant_starter_items() TO service_role;

INSERT INTO public.item_ledger (member_id, item_key, delta, occasion)
SELECT m.id, k.item_key, 1, 'starter'
  FROM public.members m
 CROSS JOIN (VALUES ('new_card'), ('long_held')) AS k(item_key)
ON CONFLICT (member_id, item_key, occasion) DO NOTHING;
