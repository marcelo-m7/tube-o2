export const directMessageKeys = {
  all: ['direct-messages'] as const,
  account: (userId: string | null) => [...directMessageKeys.all, userId] as const,
  inbox: (userId: string | null) => [...directMessageKeys.account(userId), 'inbox'] as const,
  conversation: (userId: string | null, username: string) => [...directMessageKeys.account(userId), 'conversation', username] as const,
  unreadCount: (userId: string | null) => [...directMessageKeys.account(userId), 'unread-count'] as const,
};
