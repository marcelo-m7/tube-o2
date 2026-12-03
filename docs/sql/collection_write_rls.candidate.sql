-- Candidate only: preserve the separate FACODI ALL policy and existing read policy.
-- Apply in a transaction after checking these exact policy names against the target schema.
ALTER POLICY insert_playlist_videos ON public.playlist_videos TO authenticated
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.playlists p
    WHERE p.id = playlist_videos.playlist_id AND (
      p.author_id = (SELECT auth.uid())
      OR EXISTS (
        SELECT 1 FROM public.playlist_collaborators c
        WHERE c.playlist_id = p.id AND c.user_id = (SELECT auth.uid()) AND c.role = 'editor'
      )
    )
  ));
ALTER POLICY update_playlist_videos ON public.playlist_videos TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.playlists p
    WHERE p.id = playlist_videos.playlist_id AND (
      p.author_id = (SELECT auth.uid())
      OR EXISTS (
        SELECT 1 FROM public.playlist_collaborators c
        WHERE c.playlist_id = p.id AND c.user_id = (SELECT auth.uid()) AND c.role = 'editor'
      )
    )
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.playlists p
    WHERE p.id = playlist_videos.playlist_id AND (
      p.author_id = (SELECT auth.uid())
      OR EXISTS (
        SELECT 1 FROM public.playlist_collaborators c
        WHERE c.playlist_id = p.id AND c.user_id = (SELECT auth.uid()) AND c.role = 'editor'
      )
    )
  ));
ALTER POLICY delete_playlist_videos ON public.playlist_videos TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.playlists p
    WHERE p.id = playlist_videos.playlist_id AND (
      p.author_id = (SELECT auth.uid())
      OR EXISTS (
        SELECT 1 FROM public.playlist_collaborators c
        WHERE c.playlist_id = p.id AND c.user_id = (SELECT auth.uid()) AND c.role = 'editor'
      )
    )
  ));
