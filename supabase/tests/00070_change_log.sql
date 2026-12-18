BEGIN;

SELECT plan(36);

SELECT tests.create_user('70707070-7070-7070-7070-707070707001'::uuid, 'change_log_alice');
SELECT tests.create_user('70707070-7070-7070-7070-707070707002'::uuid, 'change_log_bob');

CREATE TEMP TABLE batch1 AS
SELECT '[
  {"change_id":"aaaaaaaa-0000-4000-8000-000000000001","write_name":"cards.save","format":1,"args":{"id":1}},
  {"change_id":"aaaaaaaa-0000-4000-8000-000000000002","write_name":"cards.save","format":1,"args":{"id":2}},
  {"change_id":"AAAAAAAA-0000-4000-8000-000000000003","write_name":"decks.save","format":2,"args":{"id":3}}
]'::jsonb AS changes;
GRANT SELECT ON batch1 TO authenticated;

CREATE TEMP TABLE batch3 AS
SELECT jsonb_build_array(
  jsonb_build_object('change_id', 'aaaaaaaa-0000-4000-8000-000000000001', 'write_name', 'cards.save', 'format', 1, 'args', '{"id":1}'::jsonb),
  jsonb_build_object(
    'change_id', 'aaaaaaaa-0000-4000-8000-000000000004',
    'write_name', 'cards.save',
    'format', 3,
    'args', '{"nothing":null,"nested":{"list":[1,[2,{"deep":true}],"x"]},"text":"かーど ✨ é","big":123456789012345678901234567890.000000000000000000001}'::jsonb
  ),
  jsonb_build_object('change_id', 'aaaaaaaa-0000-4000-8000-000000000005', 'write_name', 'cards.delete', 'format', 1, 'args', 'null'::jsonb)
) AS changes;
GRANT SELECT ON batch3 TO authenticated;

SELECT tests.set_claims(NULL);
SET LOCAL role = 'authenticated';

SELECT throws_ok(
  $$ SELECT public.append_changes((SELECT changes FROM batch1)) $$,
  'P0001',
  'Not authenticated',
  'a signed-out append_changes raises'
);

SELECT throws_ok(
  $$ SELECT public.changes_since(0, 10) $$,
  'P0001',
  'Not authenticated',
  'a signed-out changes_since raises'
);

SELECT tests.set_claims('70707070-7070-7070-7070-707070707001'::uuid);
SET LOCAL role = 'authenticated';

SELECT throws_ok(
  $$ SELECT public.append_changes('{"change_id":"aaaaaaaa-0000-4000-8000-000000000001"}'::jsonb) $$,
  '22023',
  NULL,
  'a payload that is not a list raises'
);

SELECT throws_ok(
  $$ SELECT public.append_changes('[
    {"change_id":"aaaaaaaa-0000-4000-8000-000000000001","write_name":"cards.save","format":1,"args":{}},
    {"change_id":"not-a-uuid","write_name":"cards.save","format":1,"args":{}}
  ]'::jsonb) $$,
  '22023',
  NULL,
  'a batch with a malformed change id raises'
);

SELECT throws_ok(
  $$ SELECT public.append_changes('[
    {"change_id":"aaaaaaaa-0000-4000-8000-000000000001","write_name":"cards.save","format":1,"args":{}},
    {"change_id":"aaaaaaaa-0000-4000-8000-000000000002","write_name":"cards.save","format":1}
  ]'::jsonb) $$,
  '22023',
  NULL,
  'a batch with a change missing args raises'
);

SELECT throws_ok(
  $$ SELECT public.append_changes('[
    {"change_id":"aaaaaaaa-0000-4000-8000-000000000001","write_name":"cards.save","format":1,"args":{}},
    {"change_id":"aaaaaaaa-0000-4000-8000-000000000002","write_name":"cards.save","format":1.5,"args":{}}
  ]'::jsonb) $$,
  '22023',
  NULL,
  'a batch with a fractional format raises'
);

SELECT is(
  (SELECT count(*)::int FROM public.change_log),
  0,
  'a rejected batch stores none of its changes'
);

SELECT throws_ok(
  $$ SELECT public.append_changes((
       SELECT jsonb_agg(jsonb_build_object(
         'change_id', gen_random_uuid(), 'write_name', 'cards.save', 'format', 1, 'args', '{}'::jsonb))
         FROM generate_series(1, 501)
     )) $$,
  '54000',
  NULL,
  'a batch of 501 changes raises'
);

SELECT throws_ok(
  $$ SELECT public.append_changes(jsonb_build_array(
       jsonb_build_object('change_id', gen_random_uuid(), 'write_name', 'cards.save', 'format', 1, 'args', '{}'::jsonb),
       jsonb_build_object('change_id', gen_random_uuid(), 'write_name', 'cards.save', 'format', 1, 'args', to_jsonb(repeat('x', 70000)))
     )) $$,
  '54000',
  NULL,
  'a batch with a change over 64 KB raises'
);

SELECT is(
  public.append_changes('[]'::jsonb),
  '[]'::jsonb,
  'an empty batch returns an empty list'
);

SELECT is(
  (SELECT count(*)::int FROM public.change_log),
  0,
  'an empty batch stores nothing'
);

SELECT is(
  public.append_changes((SELECT changes FROM batch1)),
  '[
    {"change_id":"aaaaaaaa-0000-4000-8000-000000000001","seq":1},
    {"change_id":"aaaaaaaa-0000-4000-8000-000000000002","seq":2},
    {"change_id":"aaaaaaaa-0000-4000-8000-000000000003","seq":3}
  ]'::jsonb,
  'a first batch gets seqs 1, 2, 3 in input order'
);

SELECT is(
  public.append_changes((SELECT changes FROM batch1)),
  '[
    {"change_id":"aaaaaaaa-0000-4000-8000-000000000001","seq":1},
    {"change_id":"aaaaaaaa-0000-4000-8000-000000000002","seq":2},
    {"change_id":"aaaaaaaa-0000-4000-8000-000000000003","seq":3}
  ]'::jsonb,
  'a resent batch returns the same seqs'
);

SELECT is(
  (SELECT count(*)::int FROM public.change_log),
  3,
  'a resent batch adds no rows'
);

SELECT is(
  public.append_changes((SELECT changes FROM batch3)),
  '[
    {"change_id":"aaaaaaaa-0000-4000-8000-000000000001","seq":1},
    {"change_id":"aaaaaaaa-0000-4000-8000-000000000004","seq":4},
    {"change_id":"aaaaaaaa-0000-4000-8000-000000000005","seq":5}
  ]'::jsonb,
  'a batch of one old and two new changes keeps the old seq and appends 4, 5'
);

SELECT is(
  (SELECT jsonb_agg(e - 'recorded_at' ORDER BY (e ->> 'seq')::int)
     FROM jsonb_array_elements(public.changes_since(3, 10) -> 'entries') e),
  (SELECT jsonb_agg(
            jsonb_build_object('seq', 2 + o.ord) || (o.c - 'change_id')
              || jsonb_build_object('change_id', o.c ->> 'change_id')
            ORDER BY o.ord)
     FROM jsonb_array_elements((SELECT changes FROM batch3)) WITH ORDINALITY AS o(c, ord)
    WHERE o.ord > 1),
  'stored changes read back exactly as sent, null args and a delete included'
);

SELECT ok(
  (SELECT bool_and(e ? 'recorded_at' AND jsonb_typeof(e -> 'recorded_at') = 'string')
     FROM jsonb_array_elements(public.changes_since(0, 10) -> 'entries') e),
  'every entry carries its recorded_at'
);

SELECT is(
  (SELECT jsonb_build_object(
            'seqs', (SELECT jsonb_agg(e -> 'seq') FROM jsonb_array_elements(p -> 'entries') e),
            'has_more', p -> 'has_more')
     FROM (SELECT public.changes_since(0, 2) AS p) x),
  '{"seqs":[1,2],"has_more":true}'::jsonb,
  'the first page of two holds seqs 1, 2 and has more'
);

SELECT is(
  (SELECT jsonb_build_object(
            'seqs', (SELECT jsonb_agg(e -> 'seq') FROM jsonb_array_elements(p -> 'entries') e),
            'has_more', p -> 'has_more')
     FROM (SELECT public.changes_since(2, 2) AS p) x),
  '{"seqs":[3,4],"has_more":true}'::jsonb,
  'the page after 2 holds seqs 3, 4 and has more'
);

SELECT is(
  (SELECT jsonb_build_object(
            'seqs', (SELECT jsonb_agg(e -> 'seq') FROM jsonb_array_elements(p -> 'entries') e),
            'has_more', p -> 'has_more')
     FROM (SELECT public.changes_since(4, 2) AS p) x),
  '{"seqs":[5],"has_more":false}'::jsonb,
  'the page after 4 holds seq 5 and has no more'
);

SELECT is(
  public.append_changes('[
    {"change_id":"aaaaaaaa-0000-4000-8000-000000000006","write_name":"cards.save","format":1,"args":{}},
    {"change_id":"aaaaaaaa-0000-4000-8000-000000000006","write_name":"cards.save","format":1,"args":{}}
  ]'::jsonb),
  '[
    {"change_id":"aaaaaaaa-0000-4000-8000-000000000006","seq":6},
    {"change_id":"aaaaaaaa-0000-4000-8000-000000000006","seq":6}
  ]'::jsonb,
  'the same id twice in one batch returns its one seq at both positions'
);

SELECT is(
  (SELECT count(*)::int FROM public.change_log WHERE change_id = 'aaaaaaaa-0000-4000-8000-000000000006'),
  1,
  'the same id twice in one batch stores one row'
);

SELECT is(
  public.append_changes('[
    {"change_id":"aaaaaaaa-0000-4000-8000-000000000002","write_name":"decks.delete","format":9,"args":{"changed":true}}
  ]'::jsonb),
  '[{"change_id":"aaaaaaaa-0000-4000-8000-000000000002","seq":2}]'::jsonb,
  'a known id with different content returns its existing seq'
);

SELECT is(
  (SELECT jsonb_build_object('write_name', write_name, 'format', format, 'args', args)
     FROM public.change_log WHERE change_id = 'aaaaaaaa-0000-4000-8000-000000000002'),
  '{"write_name":"cards.save","format":1,"args":{"id":2}}'::jsonb,
  'a known id with different content leaves the stored row untouched'
);

SELECT is(
  (SELECT count(*)::int
     FROM pg_locks l
     CROSS JOIN LATERAL (
       SELECT hashtext('change_log')::bigint AS k1,
              hashtext('70707070-7070-7070-7070-707070707001')::bigint AS k2
     ) h
    WHERE l.locktype = 'advisory'
      AND l.pid = pg_backend_pid()
      AND l.granted
      AND l.objsubid = 2
      AND l.classid = (h.k1 & 4294967295)::oid
      AND l.objid = (h.k2 & 4294967295)::oid),
  1,
  'append_changes takes the change log lock for the member'
);

SELECT throws_ok(
  $$ SELECT public.changes_since(0, 0) $$,
  '22023',
  NULL,
  'a page size of 0 raises'
);

SELECT throws_ok(
  $$ SELECT public.changes_since(0, 501) $$,
  '22023',
  NULL,
  'a page size of 501 raises'
);

SELECT tests.set_claims('70707070-7070-7070-7070-707070707002'::uuid);
SET LOCAL role = 'authenticated';

SELECT is(
  public.changes_since(0, 10),
  '{"entries":[],"has_more":false}'::jsonb,
  'a member with no changes gets an empty page with no more'
);

SELECT is(
  public.append_changes('[
    {"change_id":"aaaaaaaa-0000-4000-8000-000000000001","write_name":"bob.save","format":1,"args":{"bob":true}}
  ]'::jsonb),
  '[{"change_id":"aaaaaaaa-0000-4000-8000-000000000001","seq":1}]'::jsonb,
  'another member starts at seq 1, even reusing a change id'
);

SELECT is(
  (SELECT array_agg(DISTINCT member_id) FROM public.change_log),
  ARRAY['70707070-7070-7070-7070-707070707002'::uuid],
  'a member reading the table directly sees only their own rows'
);

SELECT is(
  (SELECT jsonb_agg(e - 'recorded_at') FROM jsonb_array_elements(public.changes_since(0, 500) -> 'entries') e),
  '[{"seq":1,"change_id":"aaaaaaaa-0000-4000-8000-000000000001","write_name":"bob.save","format":1,"args":{"bob":true}}]'::jsonb,
  'changes_since returns only the caller''s changes'
);

SELECT throws_ok(
  $$ INSERT INTO public.change_log (member_id, seq, change_id, write_name, format, args)
     VALUES ('70707070-7070-7070-7070-707070707002', 2, gen_random_uuid(), 'x', 1, '{}') $$,
  '42501',
  NULL,
  'a member cannot insert into the change log directly'
);

SELECT throws_ok(
  $$ TRUNCATE public.change_log $$,
  '42501',
  NULL,
  'a member cannot truncate the change log'
);

SET LOCAL role = 'postgres';

SELECT throws_ok(
  $$ INSERT INTO public.change_log (member_id, seq, change_id, write_name, format, args)
     VALUES ('70707070-7070-7070-7070-707070707001', 3, gen_random_uuid(), 'x', 1, '{}') $$,
  '23505',
  NULL,
  'a colliding seq for one member is rejected'
);

SELECT is(
  (has_function_privilege('authenticated', 'public.append_changes(jsonb)', 'EXECUTE'),
   has_function_privilege('authenticated', 'public.changes_since(bigint, integer)', 'EXECUTE'),
   has_function_privilege('anon', 'public.append_changes(jsonb)', 'EXECUTE'),
   has_function_privilege('anon', 'public.changes_since(bigint, integer)', 'EXECUTE'))::text,
  '(t,t,f,f)',
  'authenticated can execute both change log functions and anon cannot'
);

SELECT is(
  (has_table_privilege('authenticated', 'public.change_log', 'SELECT'),
   has_table_privilege('authenticated', 'public.change_log', 'INSERT, UPDATE, DELETE, TRUNCATE'),
   has_table_privilege('anon', 'public.change_log', 'SELECT, INSERT, UPDATE, DELETE, TRUNCATE'))::text,
  '(t,f,f)',
  'authenticated can only read the change log and anon has no access'
);

SELECT * FROM finish();

ROLLBACK;
