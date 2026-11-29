export const notificationKeys = {
  all: ['notifications'] as const,
  account: (userId: string | null) => [...notificationKeys.all, userId] as const,
  lists: (userId: string | null) => [...notificationKeys.account(userId), 'list'] as const,
  list: (userId: string | null, limit: number) => [...notificationKeys.lists(userId), limit] as const,
  unreadCount: (userId: string | null) => [...notificationKeys.account(userId), 'unread-count'] as const,
};
