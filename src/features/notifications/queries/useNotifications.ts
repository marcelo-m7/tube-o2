import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { notify } from '@/shared/lib/notify';
import {
  getUnreadNotificationsCount,
  listNotifications,
  markAllNotificationsAsRead,
  markNotificationAsRead,
} from '@/entities/notification/notification.api';
import { notificationKeys } from '@/entities/notification/notification.keys';
import type { NotificationItem } from '@/entities/notification/notification.types';
import { useAuth } from '@/features/auth/useAuth';

export function useNotifications(limit = 50) {
  const { user } = useAuth();

  return useQuery<NotificationItem[], Error>({
    queryKey: notificationKeys.list(user?.id ?? null, limit),
    queryFn: () => listNotifications(limit),
    enabled: !!user,
  });
}

export function useUnreadNotificationsCount() {
  const { user } = useAuth();

  return useQuery<number, Error>({
    queryKey: notificationKeys.unreadCount(user?.id ?? null),
    queryFn: async () => {
      if (!user) return 0;
      return getUnreadNotificationsCount();
    },
    enabled: !!user,
    staleTime: 15000,
    refetchInterval: user ? 30000 : false,
  });
}

export function useMarkNotificationAsRead() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation<boolean, Error, { notificationId: string; limit?: number }>({
    mutationFn: ({ notificationId }) => markNotificationAsRead(notificationId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: notificationKeys.unreadCount(user?.id ?? null) });
      queryClient.invalidateQueries({ queryKey: notificationKeys.lists(user?.id ?? null) });
    },
    onError: (error) => {
      notify.error('Nao foi possivel atualizar a notificacao.', { description: error.message });
    },
  });
}

export function useMarkAllNotificationsAsRead() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation<number, Error, { limit?: number } | undefined>({
    mutationFn: () => markAllNotificationsAsRead(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: notificationKeys.unreadCount(user?.id ?? null) });
      queryClient.invalidateQueries({ queryKey: notificationKeys.lists(user?.id ?? null) });
    },
    onError: (error) => {
      notify.error('Nao foi possivel marcar as notificacoes como lidas.', { description: error.message });
    },
  });
}
