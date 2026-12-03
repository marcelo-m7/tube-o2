import { describe, expect, it } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import type { PlaylistVideo } from '@/entities/playlist/playlist.types';
import { CollectionBrowser } from './CollectionBrowser';
import { PlaylistProgressBar } from '@/components/playlist/PlaylistProgressBar';

const items = [
  { video_id:'a', video:{ id:'a', slug:'a', title:'Classic comedy', duration_seconds:200, channel_name:'MTV', thumbnail_url:null } },
  { video_id:'b', video:{ id:'b', slug:'b', title:'Music special', duration_seconds:180, channel_name:'Music', thumbnail_url:null } },
] as PlaylistVideo[];

describe('collection browsing experience', () => {
  it('switches layouts without losing the active search or playback context', () => {
    renderWithProviders(<CollectionBrowser playlistId="collection" videos={items} resumeEntries={[{video:items[0].video!, position:40, duration:200}]} />);
    const search = screen.getByRole('searchbox', { name:'Search this collection' });
    fireEvent.change(search, {target:{value:'comedy'}});
    fireEvent.click(screen.getByRole('button', {name:'List view'}));
    expect(screen.getByRole('button', {name:'List view'})).toHaveAttribute('aria-pressed','true');
    expect(search).toHaveValue('comedy');
    expect(screen.queryByText('Music special')).not.toBeInTheDocument();
    expect(screen.getByRole('link', {name:/Classic comedy/})).toHaveAttribute('href','/videos/a?playlist=collection&t=40');
    expect(screen.getByRole('link', {name:'Watch collection'})).toHaveAttribute('href','/videos/a?playlist=collection&t=40');
    fireEvent.click(screen.getByRole('button', {name:'Grid view'}));
    expect(search).toHaveValue('comedy');
  });
  it('exposes actual progress to assistive technology', () => {
    renderWithProviders(<PlaylistProgressBar watched={1} total={4}/>);
    expect(screen.getByRole('progressbar', {name:'Your Progress'})).toHaveAttribute('aria-valuenow','25');
  });
});
