SET check_function_bodies = false;

CREATE FUNCTION public.grant_starter_items() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
BEGIN
  INSERT INTO public.item_ledger (member_id, item_key, delta, occasion)
  SELECT NEW.id, s.item_key, 1, 'starter'
    FROM (
      VALUES ('new_card'), ('long_held')
    ) AS s(item_key)
  ON CONFLICT (member_id, item_key, occasion) DO NOTHING;

  RETURN NEW;
END;
$$;


ALTER FUNCTION public.grant_starter_items() OWNER TO postgres;


REVOKE ALL ON FUNCTION public.grant_starter_items() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.grant_starter_items() FROM anon;
REVOKE ALL ON FUNCTION public.grant_starter_items() FROM authenticated;
GRANT ALL ON FUNCTION public.grant_starter_items() TO service_role;


CREATE TRIGGER on_member_created_grant_starter_items AFTER INSERT ON public.members FOR EACH ROW EXECUTE FUNCTION public.grant_starter_items();
