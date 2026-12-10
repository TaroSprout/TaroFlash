BEGIN;

SELECT plan(11);

SELECT tests.create_user('65656565-0000-0000-0000-00000000000a'::uuid, 'ari_card_mods');
SELECT tests.create_user('65656565-0000-0000-0000-00000000000b'::uuid, 'bo_card_mods');

SELECT tests.set_claims('65656565-0000-0000-0000-00000000000a'::uuid);
SET LOCAL role = 'authenticated';

INSERT INTO public.decks (id, title, is_public) VALUES (6500, 'Ari Deck', false);
INSERT INTO public.cards (id, deck_id, front_text, back_text, rank) VALUES
  (6501, 6500, 'Q1', 'A1', 'a0'),
  (6502, 6500, 'Q2', 'A2', 'b0'),
  (6503, 6500, 'Q3', 'A3', 'c0'),
  (6504, 6500, 'Q4', 'A4', 'd0'),
  (6506, 6500, 'Q6', 'A6', 'e0');

SELECT tests.set_claims('65656565-0000-0000-0000-00000000000b'::uuid);
SET LOCAL role = 'authenticated';

INSERT INTO public.decks (id, title, is_public) VALUES (6510, 'Bo Deck', false);
INSERT INTO public.cards (id, deck_id, front_text, back_text, rank) VALUES
  (6505, 6510, 'Q5', 'A5', 'a0');

SET LOCAL role = 'postgres';

INSERT INTO public.card_mods (card_id, member_id, key, temporary) VALUES
  (6501, '65656565-0000-0000-0000-00000000000a', 'foil', true),
  (6502, '65656565-0000-0000-0000-00000000000a', 'foil', true),
  (6504, '65656565-0000-0000-0000-00000000000a', 'foil', false),
  (6505, '65656565-0000-0000-0000-00000000000b', 'foil', true);

SELECT lives_ok(
  $$ INSERT INTO public.card_mods (card_id, member_id, key, temporary)
     VALUES (6503, '65656565-0000-0000-0000-00000000000a', 'foil', true) $$,
  'a card with no reviews row can hold a mod'
);

CREATE FUNCTION pg_temp.save(p_card_id bigint, p_rating smallint) RETURNS void LANGUAGE sql AS $$
  SELECT public.save_review(
    p_card_id := p_card_id,
    p_card := ROW(
      '2026-01-02 10:00:00+00'::timestamptz, 1.0, 5.0,
      0::smallint, 1::smallint, 1::smallint, 0::smallint,
      '2026-01-01 10:00:00+00'::timestamptz, 1::smallint, 0::smallint
    )::public.review_card_state,
    p_log := ROW(
      p_rating, 0::smallint, '2026-01-01 10:00:00+00'::timestamptz,
      1.0, 5.0, 1::smallint, '2026-01-01 10:00:00+00'::timestamptz, NULL, NULL, NULL, NULL, NULL, NULL, NULL
    )::public.review_log_entry,
    p_session_id := NULL
  )
$$;

SELECT tests.set_claims('65656565-0000-0000-0000-00000000000a'::uuid);
SET LOCAL role = 'authenticated';

SELECT is(
  (SELECT jsonb_agg(jsonb_build_object('id', c->'id', 'mods', c->'mods') ORDER BY (c->>'id')::bigint)
   FROM jsonb_array_elements(public.get_session_decks_and_cards(ARRAY[6500::bigint])->'cards') AS c
   WHERE (c->>'id')::bigint IN (6503, 6506)),
  '[{"id": 6503, "mods": [{"key": "foil", "temporary": true}]}, {"id": 6506, "mods": []}]'::jsonb,
  'the deal carries a dealt card''s mods, and [] on a card without any'
);

SELECT pg_temp.save(6501, 3::smallint);
SELECT pg_temp.save(6502, 1::smallint);
SELECT pg_temp.save(6504, 3::smallint);

SET LOCAL role = 'postgres';

SELECT is(
  (SELECT count(*) FROM public.card_mods WHERE card_id = 6501)::int,
  0,
  'a pass clears the card''s temporary mods'
);

SELECT is(
  (SELECT count(*) FROM public.card_mods WHERE card_id = 6502)::int,
  0,
  'a fail clears the card''s temporary mods'
);

SELECT is(
  (SELECT count(*) FROM public.card_mods WHERE card_id = 6503)::int,
  1,
  'a card that was not saved keeps its mod'
);

SELECT is(
  (SELECT count(*) FROM public.card_mods WHERE card_id = 6504 AND NOT temporary)::int,
  1,
  'a save leaves a non-temporary mod in place'
);

SELECT tests.set_claims('65656565-0000-0000-0000-00000000000b'::uuid);
SET LOCAL role = 'authenticated';

SELECT is(
  (SELECT array_agg(card_id ORDER BY card_id) FROM public.card_mods),
  ARRAY[6505]::bigint[],
  'a member sees only their own mods, none of another member''s'
);

SELECT tests.set_claims('65656565-0000-0000-0000-00000000000a'::uuid);
SET LOCAL role = 'authenticated';

SELECT is(
  (SELECT array_agg(card_id ORDER BY card_id) FROM public.card_mods),
  ARRAY[6503, 6504]::bigint[],
  'a member sees their own mods'
);

SELECT throws_ok(
  $$ INSERT INTO public.card_mods (card_id, member_id, key, temporary)
     VALUES (6506, '65656565-0000-0000-0000-00000000000a', 'foil', true) $$,
  '42501',
  NULL,
  'an authenticated client cannot insert a mod'
);

SET LOCAL role = 'postgres';

SELECT throws_ok(
  $$ INSERT INTO public.card_mods (card_id, member_id, key, temporary)
     VALUES (6506, '65656565-0000-0000-0000-00000000000a', 'sparkle', true) $$,
  '23514',
  NULL,
  'an unknown mod key is rejected'
);

DELETE FROM public.cards WHERE id = 6503;

SELECT is(
  (SELECT count(*) FROM public.card_mods WHERE card_id = 6503)::int,
  0,
  'deleting a card deletes its mods'
);

SELECT * FROM finish();
ROLLBACK;
