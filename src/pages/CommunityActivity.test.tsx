import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, fireEvent } from '@testing-library/react';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import Notifications from './Notifications';
import Community from './Community';

const mocks = vi.hoisted(() => ({ notifications: vi.fn(), profiles: vi.fn(), count: vi.fn(), retry: vi.fn(), markAll: vi.fn(), mark: vi.fn() }));
vi.mock('@/components/layout/Header', () => ({ Header: () => <header /> }));
vi.mock('@/components/layout/Footer', () => ({ Footer: () => <footer /> }));
vi.mock('@/features/auth/useAuth', () => ({ useAuth: () => ({ user: { id: 'user-1' }, loading: false }) }));
vi.mock('@/features/notifications', () => ({
  useNotifications: () => mocks.notifications(),
  useMarkAllNotificationsAsRead: () => ({ mutate: mocks.markAll, isPending: false }),
  useMarkNotificationAsRead: () => ({ mutate: mocks.mark, isPending: false }),
}));
vi.mock('@/features/profile/queries/useProfile', () => ({
  useProfiles: () => mocks.profiles(),
  useContributorCount: () => mocks.count(),
}));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.notifications.mockReturnValue({ data: [], isLoading: false, isError: false, refetch: mocks.retry });
  mocks.profiles.mockReturnValue({ data: [], isLoading: false, isError: false, refetch: mocks.retry });
  mocks.count.mockReturnValue({ data: 0, isLoading: false, isError: false });
});
describe('unified community and activity pages', () => {
  it('distinguishes a notifications failure from an empty inbox and allows retry', () => {
    mocks.notifications.mockReturnValue({ data: [], isLoading: false, isError: true, refetch: mocks.retry });
    renderWithProviders(<Notifications />, { route: '/notifications' });
    expect(screen.getByRole('main')).toHaveAttribute('id', 'main-content');
    expect(screen.getByRole('alert')).toHaveTextContent('Could not load notifications.');
    fireEvent.click(screen.getByRole('button', { name: /try again/i }));
    expect(mocks.retry).toHaveBeenCalledTimes(1);
  });
  it('keeps notification actions accessible on loaded data', () => {
    mocks.notifications.mockReturnValue({ data: [{ id:'n1', type:'new_follower', title:'Follower', message:null, isRead:false }], isLoading:false, isError:false, refetch:mocks.retry });
    renderWithProviders(<Notifications />, { route: '/notifications' });
    fireEvent.click(screen.getByRole('button', { name: /mark as read/i }));
    expect(mocks.mark).toHaveBeenCalledWith({notificationId:'n1',limit:100});
  });
  it('uses the shared navigation and a recoverable community error', () => {
    mocks.profiles.mockReturnValue({ data: [], isLoading: false, isError: true, refetch: mocks.retry });
    renderWithProviders(<Community />, { route: '/community' });
    expect(screen.getByRole('main')).toHaveAttribute('id', 'main-content');
    expect(screen.getByRole('alert')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /try again/i }));
    expect(mocks.retry).toHaveBeenCalledTimes(1);
  });
});
