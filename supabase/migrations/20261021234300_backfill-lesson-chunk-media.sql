-- One-off data migration: record the transcription slices of lessons created
-- before create_pending_lesson tracked them as media, so cleanup-media removes
-- them. DML isn't emitted by db diff, so it's hand-written.
--
-- A slice is still needed while its lesson may yet (re-)run transcription: the
-- row is on the transcribing phase, or has no phase and isn't ready (a
-- pre-resume failure, which a retry restarts from the first slice). Those get a
-- live row, which the worker releases via release_lesson_chunk_media once
-- transcription finishes. Every other slice gets an already-released row
-- (deleted_at set) for the next sweep. An object that's already gone (the
-- hourly orphan sweep may have reaped it) is harmless: storage remove ignores
-- missing keys and the row is deleted all the same.
--
-- The playback file (audio_path) is never included, and a path that already has
-- a media row is skipped. member_id is copied from the lesson; set_member_id
-- would otherwise stamp it with the (absent) migration session's auth.uid().

alter table public.media disable trigger set_member_id_on_media;

insert into public.media (bucket, path, lesson_id, member_id, deleted_at)
select distinct on (c.path)
       'audio-lessons',
       c.path,
       l.id,
       l.member_id,
       case
         when l.phase = 'transcribing' or (l.phase is null and l.status <> 'ready') then null
         else now()
       end
  from public.lessons l
 cross join lateral (
   select e ->> 'path' as path
     from jsonb_array_elements(l.chunks) e
    where jsonb_typeof(e) = 'object'
 ) c
 where c.path is not null
   and c.path <> l.audio_path
   and not exists (
     select 1 from public.media m
      where m.bucket = 'audio-lessons'
        and m.path = c.path
   )
 order by c.path, l.id;

alter table public.media enable trigger set_member_id_on_media;
