import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { notify } from '@/shared/lib/notify';
import { useTranslation } from 'react-i18next';
import {
  getConversationByUsername,
  getUnreadMessagesCount,
  listInboxConversations,
  markConversationAsReadByUsername,
  sendDirectMessageByUsername,
} from '@/entities/direct_message/direct_message.api';
import { directMessageKeys } from '@/entities/direct_message/direct_message.keys';
import type { ConversationSummary, DirectMessage } from '@/entities/direct_message/direct_message.types';
import { useAuth } from '@/features/auth/useAuth';
import { supabase } from '@/shared/api/supabase/supabaseClient';
import { unreadCountPollingInterval, conversationPollingInterval } from '@/shared/lib/unreadCountPolling';

let directMessagesRealtimeInstance = 0;

function useDirectMessagesRealtime(otherUsername?: string) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const instanceIdRef = useRef<string | null>(null);
  const [connectedUser, setConnectedUser] = useState<string | null>(null);

  if (!instanceIdRef.current) {
    directMessagesRealtimeInstance += 1;
    instanceIdRef.current = String(directMessagesRealtimeInstance);
  }

  useEffect(() => {
    if (!user?.id || import.meta.env.MODE === 'test') return;

    let disposed = false;
    const userId = user.id;
    const invalidateMessages = () => {
      if (disposed) return;
      queryClient.invalidateQueries({ queryKey: directMessageKeys.inbox(user?.id ?? null) });
      queryClient.invalidateQueries({ queryKey: directMessageKeys.unreadCount(user?.id ?? null) });
      if (otherUsername) {
        queryClient.invalidateQueries({ queryKey: directMessageKeys.conversation(user?.id ?? null, otherUsername) });
      }
    };

    const channel = supabase
      .channel(`direct-messages:${user.id}:${otherUsername ?? 'all'}:${instanceIdRef.current}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'direct_messages',
          filter: `receiver_id=eq.${user.id}`,
        },
        invalidateMessages,
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'direct_messages',
          filter: `sender_id=eq.${user.id}`,
        },
        invalidateMessages,
      )
      .subscribe(status => {
        if (disposed) return;
        setConnectedUser(status === 'SUBSCRIBED' ? userId : null);
        // Reconcile changes missed while connecting or reconnecting.
        if (status === 'SUBSCRIBED') invalidateMessages();
      });

    return () => {
      disposed = true;
      // Do not carry a connected status across sign-out or account changes.
      setConnectedUser(current => current === userId ? null : current);
      void supabase.removeChannel(channel);
    };
  }, [otherUsername, queryClient, user?.id]);

  return !!user?.id && connectedUser === user.id;
}

export function useInboxConversations() {
  const { user } = useAuth();

  return useQuery<ConversationSummary[], Error>({
    queryKey: directMessageKeys.inbox(user?.id ?? null),
    queryFn: () => listInboxConversations(),
    enabled: !!user,
    staleTime: 10000,
    refetchInterval: user ? 45000 : false,
  });
}

export function useConversation(otherUsername: string | undefined) {
  const { user } = useAuth();
  const realtimeConnected = useDirectMessagesRealtime(otherUsername);

  return useQuery<DirectMessage[], Error>({
    queryKey: directMessageKeys.conversation(user?.id ?? null, otherUsername || ''),
    queryFn: async () => {
      if (!otherUsername) return [];
      return getConversationByUsername(otherUsername);
    },
    enabled: !!user && !!otherUsername,
    staleTime: 5000,
    refetchInterval: conversationPollingInterval(!!user && !!otherUsername, realtimeConnected),
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
  });
}

export function useUnreadMessagesCount() {
  const { user } = useAuth();
  const realtimeConnected = useDirectMessagesRealtime();

  return useQuery<number, Error>({
    queryKey: directMessageKeys.unreadCount(user?.id ?? null),
    queryFn: async () => {
      if (!user) return 0;
      return getUnreadMessagesCount();
    },
    enabled: !!user,
    staleTime: 30000,
    refetchInterval: unreadCountPollingInterval(!!user, realtimeConnected),
    refetchOnWindowFocus: true,
    refetchIntervalInBackground: false,
  });
}

export function useSendDirectMessage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation<DirectMessage, Error, { receiverUsername: string; content: string }>({
    mutationFn: ({ receiverUsername, content }) => sendDirectMessageByUsername(receiverUsername, content),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: directMessageKeys.inbox(user?.id ?? null) });
      queryClient.invalidateQueries({ queryKey: directMessageKeys.unreadCount(user?.id ?? null) });
      queryClient.invalidateQueries({ queryKey: directMessageKeys.conversation(user?.id ?? null, variables.receiverUsername) });
    },
    onError: () => {
      notify.error(t('messageExperience.sendError'), { description: t('messageExperience.sendHint') });
    },
  });
}

export function useMarkConversationAsRead() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation<number, Error, { otherUsername: string }>({
    mutationFn: ({ otherUsername }) => markConversationAsReadByUsername(otherUsername),
    retry: 2,
    retryDelay: attempt => Math.min(1000 * 2 ** attempt, 4000),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: directMessageKeys.inbox(user?.id ?? null) });
      queryClient.invalidateQueries({ queryKey: directMessageKeys.unreadCount(user?.id ?? null) });
      queryClient.invalidateQueries({ queryKey: directMessageKeys.conversation(user?.id ?? null, variables.otherUsername) });
    },
    // The conversation renders an explicit retry after bounded retries fail.
  });
}
