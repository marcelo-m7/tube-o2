-- Run only against an empty, disposable PostgreSQL database with psql -X -v ON_ERROR_STOP=1.
CREATE ROLE anon;
CREATE ROLE authenticated;
CREATE ROLE service_role;

CREATE TABLE public.trigger_fixture (id integer PRIMARY KEY, updated_at timestamptz);
CREATE TABLE public.trigger_audit (fixture_id integer);
GRANT SELECT, INSERT, UPDATE ON public.trigger_fixture TO anon, authenticated;

DO $$
DECLARE name text;
BEGIN
  FOREACH name IN ARRAY ARRAY[
    '_playlist_videos_after_change_refresh_playlist',
    '_videos_after_thumbnail_update_refresh_playlists',
    'add_collaborator_when_editor_request_approved',
    'decrement_video_favorites_count',
    'decrement_video_playlist_add_count',
    'increment_submissions_count',
    'increment_video_favorites_count',
    'increment_video_playlist_add_count',
    'notify_new_follower',
    'notify_new_message',
    'prevent_unauthorized_facodi_playlist_write',
    'set_contact_messages_updated_at',
    'set_video_analysis_jobs_updated_at',
    'set_video_submissions_updated_at',
    'set_video_transcripts_updated_at',
    'touch_playlist_editor_request_updated_at',
    'update_courses_updated_at',
    'update_units_updated_at'
  ] LOOP
    EXECUTE format('CREATE FUNCTION public.%I() RETURNS trigger LANGUAGE plpgsql AS $fn$ BEGIN RETURN NEW; END $fn$', name);
    EXECUTE format('GRANT EXECUTE ON FUNCTION public.%I() TO anon, authenticated, service_role', name);
  END LOOP;
END $$;

CREATE OR REPLACE FUNCTION public.set_contact_messages_updated_at()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END $$;
CREATE OR REPLACE FUNCTION public.increment_video_favorites_count()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  INSERT INTO public.trigger_audit VALUES (NEW.id);
  RETURN NEW;
END $$;
CREATE TRIGGER fixture_timestamp BEFORE INSERT OR UPDATE ON public.trigger_fixture
  FOR EACH ROW EXECUTE FUNCTION public.set_contact_messages_updated_at();
CREATE TRIGGER fixture_audit AFTER INSERT ON public.trigger_fixture
  FOR EACH ROW EXECUTE FUNCTION public.increment_video_favorites_count();

CREATE FUNCTION public.tube_public_rpc() RETURNS integer LANGUAGE sql AS 'SELECT 42';

\ir ../migrations/20261201162709_tube_restrict_trigger_function_execute.sql

DO $$
DECLARE fn record;
BEGIN
  FOR fn IN SELECT p.oid FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.prorettype = 'trigger'::regtype
  LOOP
    IF has_function_privilege('anon', fn.oid, 'EXECUTE')
      OR has_function_privilege('authenticated', fn.oid, 'EXECUTE')
      OR NOT has_function_privilege('service_role', fn.oid, 'EXECUTE') THEN
      RAISE EXCEPTION 'Unexpected trigger function privileges: %', fn.oid::regprocedure;
    END IF;
  END LOOP;
  IF NOT has_function_privilege('anon', 'public.tube_public_rpc()', 'EXECUTE') THEN
    RAISE EXCEPTION 'Public RPC privileges changed';
  END IF;
END $$;

SET ROLE anon;
INSERT INTO public.trigger_fixture (id) VALUES (1);
SELECT public.tube_public_rpc();
RESET ROLE;
SET ROLE authenticated;
INSERT INTO public.trigger_fixture (id) VALUES (2);
RESET ROLE;

DO $$
BEGIN
  IF (SELECT count(*) FROM public.trigger_fixture WHERE updated_at IS NOT NULL) <> 2
    OR (SELECT count(*) FROM public.trigger_audit) <> 2 THEN
    RAISE EXCEPTION 'Invoker or security-definer trigger stopped working';
  END IF;
END $$;
