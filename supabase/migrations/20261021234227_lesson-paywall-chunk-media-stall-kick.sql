-- Audio lessons: close the create/update paywall bypass, track transcription
-- slices as media so they get cleaned up, chapter by ordinal range, and let the
-- stall reaper re-kick a stalled chain once before failing it.


drop policy "lessons_owner_insert" on "public"."lessons";

drop policy "lessons_owner_update" on "public"."lessons";

revoke delete on table "public"."lesson_sentences" from "anon";

revoke insert on table "public"."lesson_sentences" from "anon";

revoke references on table "public"."lesson_sentences" from "anon";

revoke select on table "public"."lesson_sentences" from "anon";

revoke trigger on table "public"."lesson_sentences" from "anon";

revoke truncate on table "public"."lesson_sentences" from "anon";

revoke update on table "public"."lesson_sentences" from "anon";

revoke delete on table "public"."lesson_sentences" from "authenticated";

revoke insert on table "public"."lesson_sentences" from "authenticated";

revoke references on table "public"."lesson_sentences" from "authenticated";

revoke trigger on table "public"."lesson_sentences" from "authenticated";

revoke truncate on table "public"."lesson_sentences" from "authenticated";

revoke update on table "public"."lesson_sentences" from "authenticated";

revoke delete on table "public"."lessons" from "anon";

revoke insert on table "public"."lessons" from "anon";

revoke references on table "public"."lessons" from "anon";

revoke select on table "public"."lessons" from "anon";

revoke trigger on table "public"."lessons" from "anon";

revoke truncate on table "public"."lessons" from "anon";

revoke update on table "public"."lessons" from "anon";

revoke insert on table "public"."lessons" from "authenticated";

revoke references on table "public"."lessons" from "authenticated";

revoke trigger on table "public"."lessons" from "authenticated";

revoke truncate on table "public"."lessons" from "authenticated";

revoke update on table "public"."lessons" from "authenticated";

drop function if exists "public"."set_lesson_chapters"(p_lesson_id bigint, p_chapters jsonb);

alter table "public"."lessons" add column "stall_kicks" integer not null default 0;

set check_function_bodies = off;

CREATE OR REPLACE FUNCTION public.release_lesson_chunk_media(p_lesson_id bigint)
 RETURNS void
 LANGUAGE sql
AS $function$
  update public.media m
     set deleted_at = now()
    from public.lessons l
   where l.id = p_lesson_id
     and m.lesson_id = l.id
     and m.bucket = 'audio-lessons'
     and m.path <> l.audio_path
     and m.deleted_at is null;
$function$
;

CREATE OR REPLACE FUNCTION public.reset_lesson_stall_kicks()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
begin
  if new.phase is distinct from old.phase
     or new.chunk_cursor is distinct from old.chunk_cursor
     or new.status is distinct from old.status
  then
    new.stall_kicks := 0;
  end if;
  return new;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.set_lesson_chapters(p_lesson_id bigint, p_chapters jsonb, p_from_ordinal integer DEFAULT 0, p_to_ordinal integer DEFAULT NULL::integer)
 RETURNS void
 LANGUAGE plpgsql
AS $function$
begin
  update public.lesson_sentences
     set chapter_title = null
   where lesson_id = p_lesson_id
     and chapter_title is not null
     and ordinal >= p_from_ordinal
     and (p_to_ordinal is null or ordinal < p_to_ordinal);

  update public.lesson_sentences ls
     set chapter_title = c.title
    from jsonb_to_recordset(p_chapters) as c(ordinal integer, title text)
   where ls.lesson_id = p_lesson_id and ls.ordinal = c.ordinal;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.create_pending_lesson(p_collection_id bigint, p_title text, p_audio_path text, p_script text DEFAULT 'original'::text, p_chunks jsonb DEFAULT '[]'::jsonb)
 RETURNS public.lessons
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_member   uuid := public.active_member_id();
  v_lesson   public.lessons;
  v_position numeric;
  v_chunks   jsonb;
begin
  if v_member is null then
    raise exception 'Not authenticated' using errcode = '42501';
  end if;

  if not public.can_read_lesson_audio() then
    raise exception 'Audio lessons are not available to this member' using errcode = '42501';
  end if;

  if not exists (
    select 1 from public.lesson_collections
    where id = p_collection_id and member_id = v_member
  ) then
    raise exception 'Collection % not found', p_collection_id using errcode = '42501';
  end if;

  -- Empty manifest -> one chunk covering the whole file from offset 0.
  if p_chunks is null or jsonb_typeof(p_chunks) <> 'array' or jsonb_array_length(p_chunks) = 0 then
    v_chunks := jsonb_build_array(
      jsonb_build_object('path', p_audio_path, 'offset', 0)
    );
  else
    v_chunks := p_chunks;
  end if;

  -- Same test as the bucket's storage RLS: the first folder is the member id.
  if p_audio_path is null
     or coalesce((storage.foldername(p_audio_path))[1], '') <> v_member::text
     or exists (
       select 1 from jsonb_array_elements(v_chunks) c
       where jsonb_typeof(c) <> 'object'
          or jsonb_typeof(c -> 'path') is distinct from 'string'
          or coalesce((storage.foldername(c ->> 'path'))[1], '') <> v_member::text
     )
  then
    raise exception 'Audio must be in the caller''s own folder' using errcode = '42501';
  end if;

  -- Server-assigned chapter order within the collection (max + 1), same as cards.
  select coalesce(max("position"), 0) + 1
  into v_position
  from public.lessons
  where collection_id = p_collection_id;

  insert into public.lessons
    (member_id, collection_id, title, audio_path,
     status, phase, script, "position", chunks, chunk_cursor)
  values
    (v_member, p_collection_id, p_title, p_audio_path,
     'processing', 'transcribing', p_script, v_position, v_chunks, 0)
  returning * into v_lesson;

  insert into public.media (bucket, path, lesson_id)
  values ('audio-lessons', p_audio_path, v_lesson.id);

  -- The transcription slices, tracked so cleanup can remove them once released.
  insert into public.media (bucket, path, lesson_id)
  select distinct 'audio-lessons', c ->> 'path', v_lesson.id
  from jsonb_array_elements(v_chunks) c
  where c ->> 'path' <> p_audio_path;

  return v_lesson;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.reap_stalled_lessons()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
declare
  v_reaped integer;
  v_id     bigint;
begin
  -- Leave phase (and chunk_cursor) intact so retry can resume from where the
  -- job died rather than re-transcribing from the start. A pre-resume failure
  -- has phase null and still restarts; with no phase to re-run it fails at once.
  update public.lessons
     set status     = 'failed',
         error_code = 'stalled',
         updated_at = now()
   where status = 'processing'
     and updated_at < now() - interval '10 minutes'
     and (stall_kicks > 0 or phase is null);

  get diagnostics v_reaped = row_count;

  -- First stall: re-run the phase the row is on. Neither phase nor cursor moves,
  -- so the chain trigger stays quiet and the kick is made here directly.
  for v_id in
    update public.lessons
       set stall_kicks = stall_kicks + 1,
           updated_at  = now()
     where status = 'processing'
       and updated_at < now() - interval '10 minutes'
       and stall_kicks = 0
       and phase is not null
    returning id
  loop
    begin
      perform public.invoke_lesson_process(v_id);
    exception
      when others then
        raise warning 'lesson % stall re-kick failed: %', v_id, sqlerrm;
    end;
  end loop;

  return v_reaped;
end;
$function$
;


  create policy "lessons_owner_update"
  on "public"."lessons"
  as permissive
  for update
  to authenticated
using ((( SELECT public.active_member_id() AS active_member_id) = member_id))
with check (((( SELECT public.active_member_id() AS active_member_id) = member_id) AND (EXISTS ( SELECT 1
   FROM public.lesson_collections c
  WHERE ((c.id = lessons.collection_id) AND (c.member_id = ( SELECT public.active_member_id() AS active_member_id)))))));


CREATE TRIGGER reset_lesson_stall_kicks BEFORE UPDATE ON public.lessons FOR EACH ROW EXECUTE FUNCTION public.reset_lesson_stall_kicks();


-- db diff emits neither function grants nor column-level grants; hand-written.

-- Members may update only the columns they organise lessons by.
grant update (title, "position", collection_id) on table public.lessons to authenticated;

-- create_pending_lesson is now SECURITY DEFINER: keep it off anon.
revoke all on function public.create_pending_lesson(bigint, text, text, text, jsonb) from public;
revoke all on function public.create_pending_lesson(bigint, text, text, text, jsonb) from anon;
grant all on function public.create_pending_lesson(bigint, text, text, text, jsonb) to authenticated;
grant all on function public.create_pending_lesson(bigint, text, text, text, jsonb) to service_role;

revoke all on function public.release_lesson_chunk_media(bigint) from public;
revoke all on function public.release_lesson_chunk_media(bigint) from anon;
revoke all on function public.release_lesson_chunk_media(bigint) from authenticated;
grant all on function public.release_lesson_chunk_media(bigint) to service_role;

revoke all on function public.set_lesson_chapters(bigint, jsonb, integer, integer) from public;
revoke all on function public.set_lesson_chapters(bigint, jsonb, integer, integer) from anon;
revoke all on function public.set_lesson_chapters(bigint, jsonb, integer, integer) from authenticated;
grant all on function public.set_lesson_chapters(bigint, jsonb, integer, integer) to service_role;
