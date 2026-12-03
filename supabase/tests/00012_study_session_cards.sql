BEGIN;

SELECT plan(12);

SELECT tests.create_user('11111111-1111-1111-1111-111111111111'::uuid, 'alice_hand');
SELECT tests.create_user('22222222-2222-2222-2222-222222222222'::uuid, 'bob_hand');

SELECT tests.set_claims('11111111-1111-1111-1111-111111111111'::uuid);

INSERT INTO public.decks (id, title, is_public) VALUES (100, 'All Due Deck', false);
INSERT INTO public.cards (id, deck_id, front_text, back_text, rank)
SELECT 1000 + gs, 100, 'Due ' || gs, '', gs * 1000
FROM generate_series(1, 30) AS gs;
INSERT INTO public.reviews (card_id, due, stability, difficulty, last_review)
SELECT 1000 + gs, now() - interval '1 day', gs::real, 5.0, current_date - 10
FROM generate_series(1, 30) AS gs;

INSERT INTO public.decks (id, title, is_public) VALUES (101, 'Mixed Deck', false);
INSERT INTO public.cards (id, deck_id, front_text, back_text, rank)
SELECT 1100 + gs, 101, 'Due ' || gs, '', gs * 1000
FROM generate_series(1, 30) AS gs;
INSERT INTO public.reviews (card_id, due, stability, difficulty, last_review)
SELECT 1100 + gs, now() - interval '1 day', gs::real, 5.0, current_date - 10
FROM generate_series(1, 30) AS gs;
INSERT INTO public.cards (id, deck_id, front_text, back_text, rank)
SELECT 1200 + gs, 101, 'New ' || gs, '', 100000 + gs * 1000
FROM generate_series(1, 50) AS gs;

INSERT INTO public.decks (id, title, is_public) VALUES (102, 'Mostly New Deck', false);
INSERT INTO public.cards (id, deck_id, front_text, back_text, rank)
SELECT 1300 + gs, 102, 'Due ' || gs, '', gs * 1000
FROM generate_series(1, 3) AS gs;
INSERT INTO public.reviews (card_id, due, stability, difficulty, last_review)
SELECT 1300 + gs, now() - interval '1 day', 1.0, 5.0, current_date - 2
FROM generate_series(1, 3) AS gs;
INSERT INTO public.cards (id, deck_id, front_text, back_text, rank)
SELECT 1400 + gs, 102, 'New ' || gs, '', 100000 + gs * 1000
FROM generate_series(1, 50) AS gs;

INSERT INTO public.decks (id, title, is_public) VALUES (103, 'Unknown Recall Deck', false);
INSERT INTO public.cards (id, deck_id, front_text, back_text, rank) VALUES
  (1501, 103, 'Known', '', 1000),
  (1502, 103, 'No stability', '', 2000),
  (1503, 103, 'No last review', '', 3000);
INSERT INTO public.reviews (card_id, due, stability, difficulty, last_review) VALUES
  (1501, now() - interval '3 days', 1.0, 5.0, current_date - 5),
  (1502, now() - interval '2 days', NULL, 5.0, current_date - 5),
  (1503, now() - interval '1 day', 2.0, 5.0, NULL);

SELECT tests.set_claims('22222222-2222-2222-2222-222222222222'::uuid);
INSERT INTO public.decks (id, title, is_public) VALUES (200, 'Bob Deck', false);
INSERT INTO public.cards (id, deck_id, front_text, back_text, rank) VALUES
  (2000, 200, 'Bob', '', 1000);


SELECT tests.set_claims('11111111-1111-1111-1111-111111111111'::uuid);
SET LOCAL role = 'authenticated';

SELECT is(
  (SELECT count(*) FROM public.get_study_session_cards(100))::int,
  20,
  '30 due / 0 new deals a 20-card hand'
);

SELECT results_eq(
  $$ SELECT id FROM public.get_study_session_cards(100) $$,
  $$ SELECT 1000::bigint + gs FROM generate_series(1, 20) AS gs $$,
  'more due than fit keeps the highest elapsed/stability ratios, largest first'
);

SELECT is(
  (SELECT count(*) FROM public.get_study_session_cards(101) WHERE id > 1200)::int,
  5,
  '30 due / 50 new deals 5 new cards'
);

SELECT is(
  (SELECT count(*) FROM public.get_study_session_cards(101) WHERE id <= 1200)::int,
  15,
  '30 due / 50 new deals 15 due reviews'
);

SELECT is(
  (
    SELECT array_agg(g.ordinality ORDER BY g.ordinality)
    FROM public.get_study_session_cards(101) WITH ORDINALITY AS g
    WHERE g.id > 1200
  ) @> ARRAY[20::bigint],
  false,
  'new cards are interleaved, not stacked at the end of the hand'
);

SELECT is(
  (SELECT count(*) FROM public.get_study_session_cards(102) WHERE id < 1400)::int,
  3,
  '3 due / 50 new deals all 3 due reviews'
);

SELECT is(
  (SELECT count(*) FROM public.get_study_session_cards(102) WHERE id > 1400)::int,
  17,
  '3 due / 50 new fills the rest of the hand with 17 new cards'
);

SELECT results_eq(
  $$ SELECT id FROM public.get_study_session_cards(103) $$,
  $$ VALUES (1502::bigint), (1503::bigint), (1501::bigint) $$,
  'a review with unknown recall (no stability or last_review) sorts first'
);

SELECT is(
  (SELECT due_count FROM public.get_member_decks() WHERE id = 100),
  30,
  'due_count counts every due card, uncapped'
);

SET LOCAL role = 'postgres';
INSERT INTO public.review_logs (card_id, member_id, rating, state, due, review)
SELECT 1000 + gs, '11111111-1111-1111-1111-111111111111', 3, 2, now(), now()
FROM generate_series(21, 30) AS gs;
SELECT tests.set_claims('11111111-1111-1111-1111-111111111111'::uuid);
SET LOCAL role = 'authenticated';

SELECT is(
  (SELECT count(*) FROM public.get_study_session_cards(100))::int,
  20,
  'reviews logged today do not shrink the hand'
);


SET LOCAL role = 'postgres';
SELECT tests.set_claims('22222222-2222-2222-2222-222222222222'::uuid);
SET LOCAL role = 'authenticated';

SELECT is(
  (SELECT count(*) FROM public.get_member_decks() WHERE id = 100)::int,
  0,
  'security_invoker: Bob cannot see Alice''s deck via get_member_decks'
);

SELECT is(
  (SELECT count(*) FROM public.get_study_session_cards(100))::int,
  0,
  'security_invoker: Bob''s call to get_study_session_cards on Alice''s deck returns 0 rows'
);


SELECT * FROM finish();
ROLLBACK;
