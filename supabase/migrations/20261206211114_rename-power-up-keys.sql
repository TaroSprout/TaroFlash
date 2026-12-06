set check_function_bodies = off;

CREATE OR REPLACE FUNCTION public.power_up_keys()
 RETURNS text[]
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$
  SELECT ARRAY['beginners_luck', 'steady_hand', 'draw_again', 'hot_hand']::text[];
$function$
;

CREATE OR REPLACE FUNCTION public.slotted_power_up_keys()
 RETURNS text[]
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$
  SELECT ARRAY['beginners_luck', 'steady_hand', 'hot_hand']::text[];
$function$
;

UPDATE public.item_ledger il
   SET item_key = 'beginners_luck'
 WHERE il.item_key = 'new_card'
   AND NOT EXISTS (
     SELECT 1
       FROM public.item_ledger existing
      WHERE existing.member_id = il.member_id
        AND existing.item_key = 'beginners_luck'
        AND existing.occasion = il.occasion
   );

UPDATE public.item_ledger il
   SET item_key = 'steady_hand'
 WHERE il.item_key = 'long_held'
   AND NOT EXISTS (
     SELECT 1
       FROM public.item_ledger existing
      WHERE existing.member_id = il.member_id
        AND existing.item_key = 'steady_hand'
        AND existing.occasion = il.occasion
   );

UPDATE public.item_ledger il
   SET item_key = 'draw_again'
 WHERE il.item_key = 'reshuffle'
   AND NOT EXISTS (
     SELECT 1
       FROM public.item_ledger existing
      WHERE existing.member_id = il.member_id
        AND existing.item_key = 'draw_again'
        AND existing.occasion = il.occasion
   );

UPDATE public.paperclip_ledger pl
   SET rule_key = 'shop.beginners_luck'
 WHERE pl.rule_key = 'shop.new_card'
   AND NOT EXISTS (
     SELECT 1
       FROM public.paperclip_ledger existing
      WHERE existing.member_id = pl.member_id
        AND existing.rule_key = 'shop.beginners_luck'
        AND existing.occasion = pl.occasion
   );

UPDATE public.paperclip_ledger pl
   SET rule_key = 'shop.steady_hand'
 WHERE pl.rule_key = 'shop.long_held'
   AND NOT EXISTS (
     SELECT 1
       FROM public.paperclip_ledger existing
      WHERE existing.member_id = pl.member_id
        AND existing.rule_key = 'shop.steady_hand'
        AND existing.occasion = pl.occasion
   );

UPDATE public.paperclip_ledger pl
   SET rule_key = 'shop.draw_again'
 WHERE pl.rule_key = 'shop.reshuffle'
   AND NOT EXISTS (
     SELECT 1
       FROM public.paperclip_ledger existing
      WHERE existing.member_id = pl.member_id
        AND existing.rule_key = 'shop.draw_again'
        AND existing.occasion = pl.occasion
   );

UPDATE public.loadouts
   SET keys = array_replace(keys, 'new_card', 'beginners_luck')
 WHERE 'new_card' = ANY (keys);

UPDATE public.loadouts
   SET keys = array_replace(keys, 'long_held', 'steady_hand')
 WHERE 'long_held' = ANY (keys);

UPDATE public.loadouts
   SET keys = array_replace(keys, 'reshuffle', 'draw_again')
 WHERE 'reshuffle' = ANY (keys);

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.item_ledger WHERE item_key IN ('new_card', 'long_held', 'reshuffle')) THEN
    RAISE EXCEPTION 'item_ledger still holds new_card, long_held or reshuffle rows after the rename';
  END IF;
END
$$;
