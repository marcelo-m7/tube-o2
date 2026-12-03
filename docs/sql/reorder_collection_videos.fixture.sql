-- Disposable database ONLY. Simplified schema representing the audited access model.
CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE SCHEMA auth;
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
 SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;
GRANT USAGE ON SCHEMA auth TO authenticated, anon;
GRANT EXECUTE ON FUNCTION auth.uid() TO authenticated, anon;

CREATE TABLE public.playlists (
 id uuid PRIMARY KEY, author_id uuid NOT NULL, is_public boolean NOT NULL DEFAULT true,
 is_ordered boolean NOT NULL DEFAULT false, course_code text, unit_code text
);
CREATE TABLE public.playlist_collaborators (
 playlist_id uuid REFERENCES public.playlists, user_id uuid, role text,
 PRIMARY KEY (playlist_id,user_id)
);
CREATE TABLE public.profiles (id uuid PRIMARY KEY, role text);
CREATE TABLE public.playlist_videos (
 playlist_id uuid REFERENCES public.playlists, video_id uuid, position integer NOT NULL,
 PRIMARY KEY (playlist_id,video_id)
);
CREATE FUNCTION public.is_facodi_playlist(boolean,text,text) RETURNS boolean LANGUAGE sql STABLE AS $$
 SELECT coalesce($1,false) OR nullif(btrim(coalesce($2,'')),'') IS NOT NULL OR nullif(btrim(coalesce($3,'')),'') IS NOT NULL
$$;
CREATE FUNCTION public.current_profile_can_manage_facodi_playlist() RETURNS boolean LANGUAGE sql STABLE AS $$
 SELECT EXISTS (SELECT 1 FROM public.profiles WHERE id=auth.uid() AND role IN ('editor','admin'))
$$;
GRANT SELECT ON public.playlists, public.playlist_collaborators, public.profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.playlist_videos TO authenticated;
ALTER TABLE public.playlist_videos ENABLE ROW LEVEL SECURITY;
-- Deliberately model the overly broad legacy collaborator write policy.
CREATE POLICY read_rows ON public.playlist_videos FOR SELECT TO authenticated USING (
 EXISTS (SELECT 1 FROM public.playlists p WHERE p.id=playlist_id AND (p.is_public OR p.author_id=auth.uid()
 OR EXISTS(SELECT 1 FROM public.playlist_collaborators c WHERE c.playlist_id=p.id AND c.user_id=auth.uid())
 OR (public.is_facodi_playlist(p.is_ordered,p.course_code,p.unit_code) AND public.current_profile_can_manage_facodi_playlist())))
);
CREATE POLICY insert_playlist_videos ON public.playlist_videos FOR INSERT WITH CHECK (EXISTS (
    SELECT 1 FROM public.playlists p
    WHERE p.id = playlist_videos.playlist_id AND (
      p.author_id = (SELECT auth.uid())
      OR EXISTS (
        SELECT 1 FROM public.playlist_collaborators c
        WHERE c.playlist_id = p.id AND c.user_id = (SELECT auth.uid())
      )
    )
  ));
CREATE POLICY update_playlist_videos ON public.playlist_videos FOR UPDATE USING (EXISTS (
    SELECT 1 FROM public.playlists p
    WHERE p.id = playlist_videos.playlist_id AND (
      p.author_id = (SELECT auth.uid())
      OR EXISTS (
        SELECT 1 FROM public.playlist_collaborators c
        WHERE c.playlist_id = p.id AND c.user_id = (SELECT auth.uid())
      )
    )
  ));
CREATE POLICY delete_playlist_videos ON public.playlist_videos FOR DELETE USING (EXISTS (
    SELECT 1 FROM public.playlists p
    WHERE p.id = playlist_videos.playlist_id AND (
      p.author_id = (SELECT auth.uid())
      OR EXISTS (
        SELECT 1 FROM public.playlist_collaborators c
        WHERE c.playlist_id = p.id AND c.user_id = (SELECT auth.uid())
      )
    )
  ));
CREATE POLICY facodi_editor_manage_playlist_videos ON public.playlist_videos FOR ALL TO authenticated USING (
 EXISTS (SELECT 1 FROM public.playlists p WHERE p.id=playlist_videos.playlist_id
 AND public.is_facodi_playlist(p.is_ordered,p.course_code,p.unit_code) AND public.current_profile_can_manage_facodi_playlist())
) WITH CHECK (
 EXISTS (SELECT 1 FROM public.playlists p WHERE p.id=playlist_videos.playlist_id
 AND public.is_facodi_playlist(p.is_ordered,p.course_code,p.unit_code) AND public.current_profile_can_manage_facodi_playlist())
);
INSERT INTO public.playlists(id,author_id,is_public,is_ordered) VALUES
 ('10000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000001',false,false),
 ('10000000-0000-0000-0000-000000000002','20000000-0000-0000-0000-000000000001',true,true),
 ('10000000-0000-0000-0000-000000000003','20000000-0000-0000-0000-000000000001',true,false);
INSERT INTO public.playlist_collaborators VALUES
 ('10000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000002','editor'),
 ('10000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000003','viewer');
INSERT INTO public.profiles VALUES ('20000000-0000-0000-0000-000000000005','editor');
INSERT INTO public.playlist_videos SELECT p.id,v.id,v.position
 FROM public.playlists p CROSS JOIN (VALUES
 ('30000000-0000-0000-0000-000000000001'::uuid,0),
 ('30000000-0000-0000-0000-000000000002'::uuid,0),
 ('30000000-0000-0000-0000-000000000003'::uuid,7)
 ) AS v(id,position) WHERE p.id <> '10000000-0000-0000-0000-000000000003';
-- A synthetic trigger failure, used to prove statement rollback.
CREATE FUNCTION public.fail_test_update() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF current_setting('test.fail_update',true)='yes' AND NEW.video_id='30000000-0000-0000-0000-000000000002' THEN
   RAISE EXCEPTION 'synthetic trigger failure' USING ERRCODE='P0001';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER test_fail BEFORE UPDATE ON public.playlist_videos FOR EACH ROW EXECUTE FUNCTION public.fail_test_update();
