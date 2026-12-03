-- Tube's trigger functions are not RPC endpoints. Existing triggers do not
-- require the invoking user to have EXECUTE on their trigger function.
REVOKE EXECUTE ON FUNCTION
  public._playlist_videos_after_change_refresh_playlist(),
  public._videos_after_thumbnail_update_refresh_playlists(),
  public.add_collaborator_when_editor_request_approved(),
  public.decrement_video_favorites_count(),
  public.decrement_video_playlist_add_count(),
  public.increment_submissions_count(),
  public.increment_video_favorites_count(),
  public.increment_video_playlist_add_count(),
  public.notify_new_follower(),
  public.notify_new_message(),
  public.prevent_unauthorized_facodi_playlist_write(),
  public.set_contact_messages_updated_at(),
  public.set_video_analysis_jobs_updated_at(),
  public.set_video_submissions_updated_at(),
  public.set_video_transcripts_updated_at(),
  public.touch_playlist_editor_request_updated_at(),
  public.update_courses_updated_at(),
  public.update_units_updated_at()
FROM PUBLIC, anon, authenticated;

-- Some functions previously inherited this privilege through PUBLIC.
GRANT EXECUTE ON FUNCTION
  public._playlist_videos_after_change_refresh_playlist(),
  public._videos_after_thumbnail_update_refresh_playlists(),
  public.add_collaborator_when_editor_request_approved(),
  public.decrement_video_favorites_count(),
  public.decrement_video_playlist_add_count(),
  public.increment_submissions_count(),
  public.increment_video_favorites_count(),
  public.increment_video_playlist_add_count(),
  public.notify_new_follower(),
  public.notify_new_message(),
  public.prevent_unauthorized_facodi_playlist_write(),
  public.set_contact_messages_updated_at(),
  public.set_video_analysis_jobs_updated_at(),
  public.set_video_submissions_updated_at(),
  public.set_video_transcripts_updated_at(),
  public.touch_playlist_editor_request_updated_at(),
  public.update_courses_updated_at(),
  public.update_units_updated_at()
TO service_role;
