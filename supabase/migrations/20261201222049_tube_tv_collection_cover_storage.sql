-- Public editorial art; all uploads are server-only. Existing avatar policies remain unchanged.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('tv-tube-covers', 'tv-tube-covers', true, 3145728, array['image/webp'])
on conflict (id) do nothing;
