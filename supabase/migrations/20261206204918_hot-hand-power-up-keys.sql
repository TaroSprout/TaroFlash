set check_function_bodies = off;

CREATE OR REPLACE FUNCTION public.power_up_keys()
 RETURNS text[]
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$
  SELECT ARRAY['new_card', 'long_held', 'reshuffle', 'hot_hand']::text[];
$function$
;

CREATE OR REPLACE FUNCTION public.slotted_power_up_keys()
 RETURNS text[]
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$
  SELECT ARRAY['new_card', 'long_held', 'hot_hand']::text[];
$function$
;


