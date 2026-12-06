UPDATE public.item_ledger il
   SET item_key = 'hot_hand'
 WHERE il.item_key = 'ascendant'
   AND NOT EXISTS (
     SELECT 1
       FROM public.item_ledger existing
      WHERE existing.member_id = il.member_id
        AND existing.item_key = 'hot_hand'
        AND existing.occasion = il.occasion
   );

UPDATE public.item_ledger il
   SET item_key = 'redemption'
 WHERE il.item_key = 'reprieve'
   AND NOT EXISTS (
     SELECT 1
       FROM public.item_ledger existing
      WHERE existing.member_id = il.member_id
        AND existing.item_key = 'redemption'
        AND existing.occasion = il.occasion
   );

UPDATE public.paperclip_ledger pl
   SET rule_key = 'shop.hot_hand'
 WHERE pl.rule_key = 'shop.ascendant'
   AND NOT EXISTS (
     SELECT 1
       FROM public.paperclip_ledger existing
      WHERE existing.member_id = pl.member_id
        AND existing.rule_key = 'shop.hot_hand'
        AND existing.occasion = pl.occasion
   );

UPDATE public.paperclip_ledger pl
   SET rule_key = 'shop.redemption'
 WHERE pl.rule_key = 'shop.reprieve'
   AND NOT EXISTS (
     SELECT 1
       FROM public.paperclip_ledger existing
      WHERE existing.member_id = pl.member_id
        AND existing.rule_key = 'shop.redemption'
        AND existing.occasion = pl.occasion
   );

UPDATE public.loadouts
   SET keys = array_replace(keys, 'ascendant', 'hot_hand')
 WHERE 'ascendant' = ANY (keys);

UPDATE public.loadouts
   SET keys = array_replace(keys, 'reprieve', 'redemption')
 WHERE 'reprieve' = ANY (keys);

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.item_ledger WHERE item_key IN ('ascendant', 'reprieve')) THEN
    RAISE EXCEPTION 'item_ledger still holds ascendant or reprieve rows after the rename';
  END IF;
END
$$;
