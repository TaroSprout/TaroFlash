BEGIN;

SELECT plan(7);

SELECT tests.create_user('dddddddd-dddd-dddd-dddd-000000000001'::uuid, 'alice_unlimited');
SELECT tests.set_claims('dddddddd-dddd-dddd-dddd-000000000001'::uuid);

SELECT is(
  (SELECT plan FROM public.members WHERE id = 'dddddddd-dddd-dddd-dddd-000000000001'),
  'free',
  'the member under test is on the free plan'
);

SET LOCAL role = 'authenticated';

INSERT INTO public.decks (title, is_public)
SELECT 'Deck ' || gs, false FROM generate_series(1, 10) AS gs;

SELECT lives_ok(
  $$ INSERT INTO public.decks (title, is_public) VALUES ('Deck 11', false) $$,
  'a free member can create an 11th deck'
);

SELECT is(
  (SELECT count(*)::int FROM public.get_member_decks()
    WHERE member_id = 'dddddddd-dddd-dddd-dddd-000000000001'),
  11,
  'every deck past the old limit is returned'
);

INSERT INTO public.cards (deck_id, front_text, back_text, rank)
SELECT (SELECT id FROM public.decks WHERE title = 'Deck 11'), 'F' || gs, 'B' || gs, 'a' || lpad(gs::text, 5, '0')
FROM generate_series(1, 500) AS gs;

SELECT lives_ok(
  $$ INSERT INTO public.cards (deck_id, front_text, back_text, rank)
     SELECT id, 'F501', 'B501', 'b0' FROM public.decks WHERE title = 'Deck 11' $$,
  'a free member can add a 501st card to a deck'
);

INSERT INTO public.cards (deck_id, front_text, back_text, rank)
SELECT (SELECT id FROM public.decks WHERE title = 'Deck 1'), 'M' || gs, 'N' || gs, 'a' || lpad(gs::text, 5, '0')
FROM generate_series(1, 5) AS gs;

SELECT public.move_cards_to_deck(
  p_target_deck_id := (SELECT id FROM public.decks WHERE title = 'Deck 11'),
  p_ranks          := ARRAY(SELECT 'z' || gs FROM generate_series(1, 5) AS gs),
  p_source_deck_id := (SELECT id FROM public.decks WHERE title = 'Deck 1')
);

SELECT is(
  (SELECT count(*)::int FROM public.cards c JOIN public.decks d ON d.id = c.deck_id WHERE d.title = 'Deck 11'),
  506,
  'a bulk move lands every card in a deck past 500'
);

SELECT isnt_empty(
  $$ SELECT * FROM public.get_study_session_cards((SELECT id FROM public.decks WHERE title = 'Deck 11')) $$,
  'a free member can study a deck past the old deck limit'
);

SET LOCAL role = 'postgres';

SELECT is_empty(
  $$ SELECT 1 FROM cron.job WHERE jobname = 'purge-downgraded-decks-daily' $$,
  'the nightly deck purge is not scheduled'
);

SELECT * FROM finish();
ROLLBACK;
