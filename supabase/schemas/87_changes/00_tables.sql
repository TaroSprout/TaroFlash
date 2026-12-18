SET check_function_bodies = false;


CREATE TABLE public.change_log (
    member_id uuid NOT NULL,
    seq bigint NOT NULL,
    change_id uuid NOT NULL,
    write_name text NOT NULL,
    format integer NOT NULL,
    args jsonb NOT NULL,
    recorded_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.change_log OWNER TO postgres;


ALTER TABLE ONLY public.change_log
    ADD CONSTRAINT change_log_pkey PRIMARY KEY (member_id, seq);


ALTER TABLE ONLY public.change_log
    ADD CONSTRAINT change_log_member_id_change_id_key UNIQUE (member_id, change_id);


ALTER TABLE ONLY public.change_log
    ADD CONSTRAINT change_log_member_id_fkey FOREIGN KEY (member_id) REFERENCES public.members(id) ON DELETE CASCADE;


ALTER TABLE public.change_log ENABLE ROW LEVEL SECURITY;


CREATE POLICY "members can read their own changes" ON public.change_log FOR SELECT TO authenticated USING ((( SELECT public.active_member_id() AS active_member_id) = member_id));


REVOKE ALL ON TABLE public.change_log FROM anon;
REVOKE ALL ON TABLE public.change_log FROM authenticated;
GRANT SELECT ON TABLE public.change_log TO authenticated;
GRANT ALL ON TABLE public.change_log TO service_role;
