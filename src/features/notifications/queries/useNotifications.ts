import { useEffect, useRef, useState } from 'react';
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
import { supabase } from '@/shared/api/supabase/supabaseClient';
import { unreadCountPollingInterval } from '@/shared/lib/unreadCountPolling';

let notificationRealtimeInstance = 0;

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
  const queryClient = useQueryClient();
  const userId = user?.id;
  const [connectedUser, setConnectedUser] = useState<string | null>(null);
  const instanceIdRef = useRef<string | null>(null);
  if (!instanceIdRef.current) {
    notificationRealtimeInstance += 1;
    instanceIdRef.current = String(notificationRealtimeInstance);
  }

  useEffect(() => {
    if (!userId || import.meta.env.MODE === 'test') return;
    let disposed = false;
    const invalidate = () => {
      if (disposed) return;
      void queryClient.invalidateQueries({ queryKey: notificationKeys.unreadCount(userId) });
      void queryClient.invalidateQueries({ queryKey: notificationKeys.lists(userId) });
    };
    const channel = supabase
      .channel(`notifications:${userId}:${instanceIdRef.current}`)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'notifications',
        filter: `user_id=eq.${userId}`,
      }, invalidate)
      .subscribe(status => {
        if (disposed) return;
        setConnectedUser(status === 'SUBSCRIBED' ? userId : null);
        // Reconcile changes missed while connecting or reconnecting.
        if (status === 'SUBSCRIBED') invalidate();
      });
    return () => {
      disposed = true;
      // Do not carry a connected status across sign-out or account changes.
      setConnectedUser(current => current === userId ? null : current);
      void supabase.removeChannel(channel);
    };
  }, [queryClient, userId]);

  return useQuery<number, Error>({
    queryKey: notificationKeys.unreadCount(user?.id ?? null),
    queryFn: async () => {
      if (!user) return 0;
      return getUnreadNotificationsCount();
    },
    enabled: !!user,
    staleTime: 30000,
    refetchInterval: unreadCountPollingInterval(!!user, !!userId && connectedUser === userId),
    refetchOnWindowFocus: true,
    refetchIntervalInBackground: false,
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
