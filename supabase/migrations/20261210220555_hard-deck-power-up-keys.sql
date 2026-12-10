set check_function_bodies = off;

CREATE OR REPLACE FUNCTION public.power_up_keys()
 RETURNS text[]
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$
  SELECT ARRAY['beginners_luck', 'steady_hand', 'draw_again', 'hot_hand', 'redemption', 'grit', 'long_shot', 'consolation']::text[];
$function$
;

CREATE OR REPLACE FUNCTION public.slotted_power_up_keys()
 RETURNS text[]
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$
  SELECT ARRAY['beginners_luck', 'steady_hand', 'hot_hand', 'redemption', 'grit', 'long_shot', 'consolation']::text[];
$function$
;


