import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import { VideoReactions } from './VideoReactions';

const useReactions = vi.hoisted(() => vi.fn());
vi.mock('../queries/useVideoReactions', () => ({ useVideoReactions: useReactions }));
const mutate = vi.fn();
const setup = (mutation = {}, userId: string | undefined = 'viewer') => {
  useReactions.mockReturnValue({
    userId, loading: false,
    totals: {data: {funny: 2, iconic: 0, surprising: 0}},
    own: {data: []},
    mutation: {mutate, ...mutation},
  });
  return renderWithProviders(<VideoReactions videoId="video" />);
};

beforeEach(() => vi.clearAllMocks());

describe('reaction interaction feedback', () => {
  it('submits the selected reaction without claiming success prematurely', () => {
    setup();
    const button = screen.getByRole('button', {name:'Funny 2'});
    fireEvent.click(button);
    expect(mutate).toHaveBeenCalledWith({videoId:'video',userId:'viewer',reaction:'funny',active:true});
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
    expect(button).toHaveAttribute('aria-pressed','false');
  });
  it('retains keyboard focus and blocks repeated submissions while pending', () => {
    setup({isPending:true,variables:{videoId:'video',userId:'viewer',reaction:'funny',active:true}});
    const button = screen.getByRole('button',{name:'Funny 2'});
    button.focus();
    expect(button).toHaveFocus();
    expect(button).toHaveAttribute('aria-disabled','true');
    fireEvent.click(button);
    expect(mutate).not.toHaveBeenCalled();
    expect(screen.getByRole('status')).toHaveTextContent('Saving reaction');
  });
  it('announces confirmed changes only for the current video and account', () => {
    setup({isSuccess:true,variables:{videoId:'video',userId:'viewer',reaction:'funny',active:true}});
    expect(screen.getByRole('status')).toHaveTextContent('Reaction saved: Funny');
  });
  it('does not expose a previous viewer confirmation', () => {
    setup({isSuccess:true,variables:{videoId:'video',userId:'another',reaction:'funny',active:true}});
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });
  it('announces a failed save without changing the displayed selection', () => {
    setup({isError:true,variables:{videoId:'video',userId:'viewer',reaction:'funny',active:true}});
    expect(screen.getByRole('alert')).toHaveTextContent('Could not save your reaction');
    expect(screen.getByRole('button',{name:'Funny 2'})).toHaveAttribute('aria-pressed','false');
  });
});
