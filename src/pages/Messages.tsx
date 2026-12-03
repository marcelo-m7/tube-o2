import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Loader2, MessageCircle, RefreshCw, Send } from 'lucide-react';
import { MainLayout } from '@/components/layout/MainLayout';
import { PageHero } from '@/components/showcase/PageHero';
import { CatalogState } from '@/components/showcase/CatalogState';
import { CatalogLoading } from '@/components/showcase/CatalogLoading';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { useAuth } from '@/features/auth/useAuth';
import {
  useConversation,
  useInboxConversations,
  useMarkConversationAsRead,
  useSendDirectMessage,
} from '@/features/messages';
import { useCurrentUserProfile } from '@/features/profile/queries/useProfile';
import { useMetaTags } from '@/shared/hooks/useMetaTags';
import { useTranslation } from 'react-i18next';

const MAX_MESSAGE_LENGTH = 1000;

const Messages = () => {
  const { t } = useTranslation();
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();

  useMetaTags({
    title: `${t('messages.title')} | Tube O2`,
    description: t('messages.description'),
  });

  const [searchParams, setSearchParams] = useSearchParams();
  const selectedUsername = searchParams.get('with') || undefined;

  const {
    data: conversations = [],
    isLoading: conversationsLoading,
    isError: conversationsError,
    isFetching: conversationsFetching,
    refetch: refetchConversations,
  } = useInboxConversations();
  const {
    data: messages = [],
    isLoading: messagesLoading,
    isError: messagesError,
    isFetching: messagesFetching,
    refetch: refetchMessages,
  } = useConversation(selectedUsername);
  const { data: currentProfile } = useCurrentUserProfile();
  const sendMessage = useSendDirectMessage();
  const markConversationAsRead = useMarkConversationAsRead();

  const [draft, setDraft] = useState<{ account: string | undefined; recipient: string | undefined; text: string }>({ account: undefined, recipient: undefined, text: '' });
  const accountId = user?.id;
  const content = draft.account === accountId && draft.recipient === selectedUsername ? draft.text : '';
  const setContent = (text: string) => setDraft({ account: accountId, recipient: selectedUsername, text });
  const inputRef = useRef<HTMLInputElement>(null);
  const restoreInput = useRef<{ account: string; recipient: string } | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const inboxHeadingRef = useRef<HTMLHeadingElement>(null);
  const focusNext = useRef<'inbox' | 'conversation' | null>(null);
  const sendLock = useRef(false);
  const [sending, setSending] = useState(false);
  const lastReadAttempt = useRef<string | null>(null);
  const { mutate: markRead } = markConversationAsRead;
  const unreadKey = useMemo(() => {
    if (!accountId || !selectedUsername || authLoading || messagesError || messagesLoading) return null;
    const unread = messages.filter(message => !message.isMine && !message.isRead).map(message => message.id).sort();
    return unread.length ? JSON.stringify([accountId, selectedUsername, unread]) : null;
  }, [accountId, selectedUsername, authLoading, messagesError, messagesLoading, messages]);
  const [failedReadKey, setFailedReadKey] = useState<string | null>(null);
  const readLock = useRef(false);
  const retryRead = failedReadKey !== null && failedReadKey === unreadKey;
  const busy = sending || sendMessage.isPending;

  useEffect(() => {
    if (busy) return;
    const target = restoreInput.current;
    restoreInput.current = null;
    if (target && target.account === accountId && target.recipient === selectedUsername && document.activeElement === document.body) inputRef.current?.focus();
  }, [busy, accountId, selectedUsername]);

  useEffect(() => { lastReadAttempt.current = null; }, [accountId, selectedUsername]);

  useEffect(() => {
    if (focusNext.current === 'conversation' && selectedUsername) {
      headingRef.current?.focus();
      focusNext.current = null;
    } else if (focusNext.current === 'inbox' && !selectedUsername) {
      inboxHeadingRef.current?.focus();
      focusNext.current = null;
    }
  }, [selectedUsername]);

  function selectConversation(username?: string) {
    if (username === selectedUsername) return;
    focusNext.current = username ? 'conversation' : 'inbox';
    setSearchParams(previous => {
      const next = new URLSearchParams(previous);
      if (username) next.set('with', username);
      else next.delete('with');
      return next;
    });
  }

  useEffect(() => {
    if (!authLoading && !user) {
      navigate('/auth', { replace: true });
    }
  }, [authLoading, navigate, user]);

  useEffect(() => {
    if (!unreadKey || !selectedUsername) {
      lastReadAttempt.current = null;
      return;
    }
    if (lastReadAttempt.current === unreadKey || markConversationAsRead.isPending || readLock.current) return;
    lastReadAttempt.current = unreadKey;
    markRead({ otherUsername: selectedUsername }, {
      onError: () => setFailedReadKey(unreadKey),
      onSuccess: () => setFailedReadKey(previous => previous === unreadKey ? null : previous),
    });
  }, [unreadKey, selectedUsername, markRead, markConversationAsRead.isPending]);

  function retryMarkRead() {
    if (!retryRead || !unreadKey || !selectedUsername || markConversationAsRead.isPending || readLock.current) return;
    readLock.current = true;
    setFailedReadKey(null);
    lastReadAttempt.current = unreadKey;
    markRead({ otherUsername: selectedUsername }, {
      onError: () => setFailedReadKey(unreadKey),
      onSettled: () => { readLock.current = false; },
    });
  }

  const selectedConversation = useMemo(
    () => conversations.find((conversation) => conversation.partnerUsername === selectedUsername),
    [conversations, selectedUsername],
  );
  const isSelfConversation =
    !!selectedUsername &&
    !!currentProfile?.username &&
    selectedUsername.toLowerCase() === currentProfile.username.toLowerCase();
  const selectedLabel = selectedConversation?.partnerDisplayName || selectedConversation?.partnerUsername || selectedUsername;
  const remainingCharacters = MAX_MESSAGE_LENGTH - content.length;

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!accountId || !selectedUsername || !content.trim() || isSelfConversation || messagesError || messagesLoading || busy || sendLock.current) return;
    sendLock.current = true;
    restoreInput.current = { account: accountId, recipient: selectedUsername };
    setSending(true);

    try {
      await sendMessage.mutateAsync({
        receiverUsername: selectedUsername,
        content: content.trim(),
      });

      setDraft(previous => previous.account === accountId && previous.recipient === selectedUsername ? { account: accountId, recipient: selectedUsername, text: '' } : previous);
    } catch {
      // Preserve the draft; the mutation hook reports the failure.
    } finally {
      sendLock.current = false;
      setSending(false);
    }
  };

  if (authLoading || !user) {
    return (
      <MainLayout>
        <PageHero compact title={t('messages.title')} description={t('messages.description')} className="border-b border-border/15" />
        <div className="container py-5 sm:py-7"><CatalogLoading variant="list" /></div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <PageHero compact title={t('messages.title')} description={t('messages.description')} className={selectedUsername ? 'sr-only border-b border-border/15 lg:not-sr-only' : 'border-b border-border/15'} />
      <div className="container min-w-0 space-y-4 py-4 sm:py-7">
        <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-[minmax(0,320px)_minmax(0,1fr)]">
          <Card className={`min-w-0 overflow-hidden rounded-lg border-border/30 lg:flex lg:h-[70vh] lg:flex-col ${selectedUsername ? 'hidden' : ''}`}>
            <CardHeader>
              <CardTitle ref={inboxHeadingRef} tabIndex={-1} className="text-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm">{t('messages.inbox')}</CardTitle>
            </CardHeader>
            <Separator />
            <CardContent className="min-h-0 p-0 lg:flex-1">
              <ScrollArea className="h-[min(60dvh,480px)] lg:h-full">
                {conversationsLoading ? (
                  <div className="p-3"><CatalogLoading variant="people" count={3} /></div>
                ) : conversationsError ? (
                  <div className="p-3"><CatalogState compact kind="error" title={t('messages.errorInbox')} description={t('messageExperience.loadHint')} action={<Button type="button" variant="outline" disabled={conversationsFetching} onClick={() => void refetchConversations()}><RefreshCw className="h-4 w-4" aria-hidden="true" />{t('common.retry')}</Button>} /></div>
                ) : conversations.length === 0 ? (
                  <div className="p-3"><CatalogState compact kind="empty" title={t('messages.emptyInbox')} action={<Button asChild variant="outline"><Link to="/community">{t('messages.tipLink')}</Link></Button>} /></div>
                ) : (
                  <div className="divide-y divide-border">
                    {conversations.map((conversation) => {
                      const isSelected = conversation.partnerUsername === selectedUsername;
                      return (
                        <button
                          key={conversation.partnerUsername}
                          type="button"
                          aria-pressed={isSelected}
                          className={`w-full min-h-14 text-left p-4 transition-colors focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring ${
                            isSelected ? 'bg-primary/10' : 'hover:bg-muted/50'
                          }`}
                          onClick={() => selectConversation(conversation.partnerUsername)}
                        >
                          <div className="flex gap-3 items-start">
                            <Avatar className="h-10 w-10">
                              <AvatarImage src={conversation.partnerAvatarUrl || undefined} alt={conversation.partnerDisplayName || conversation.partnerUsername} />
                              <AvatarFallback>
                                {(conversation.partnerDisplayName || conversation.partnerUsername).slice(0, 1).toUpperCase()}
                              </AvatarFallback>
                            </Avatar>
                            <div className="min-w-0 flex-1">
                              <p className="font-medium truncate">{conversation.partnerDisplayName || conversation.partnerUsername}</p>
                              <p className="text-xs text-muted-foreground truncate">@{conversation.partnerUsername}</p>
                              <p className="text-sm text-muted-foreground mt-1 truncate">{conversation.lastMessageContent}</p>
                            </div>
                            {conversation.unreadCount > 0 && (
                              <span className="text-xs font-bold rounded-full min-w-6 h-6 px-2 bg-primary text-primary-foreground inline-flex items-center justify-center">
                                {conversation.unreadCount}
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </ScrollArea>
            </CardContent>
          </Card>

          <Card className={`min-w-0 flex-col overflow-hidden rounded-lg border-border/30 lg:flex lg:h-[70vh] ${selectedUsername ? 'flex h-[min(70dvh,720px)] min-h-[360px]' : 'hidden'}`}>
            <CardHeader className="gap-2 p-4">
              {selectedUsername && <Button type="button" variant="ghost" className="min-h-11 w-fit px-2 lg:hidden" onClick={() => selectConversation()}><ArrowLeft aria-hidden="true" />{t('messages.inbox')}</Button>}
              <CardTitle ref={headingRef} tabIndex={-1} className="break-words text-lg normal-case tracking-normal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm">
                {selectedUsername ? (
                  <span>
                    {selectedLabel}
                    <span className="block break-all text-sm font-normal text-muted-foreground">
                      @{selectedUsername}
                    </span>
                  </span>
                ) : (
                  t('messages.selectConversation')
                )}
              </CardTitle>
            </CardHeader>
            <Separator />
            <CardContent className="flex-1 min-h-0 p-0 flex flex-col">
              {!selectedUsername ? (
                <div className="h-full flex flex-col items-center justify-center text-center p-8 text-muted-foreground">
                  <MessageCircle className="h-14 w-14 mb-4 opacity-60" />
                  <p className="font-medium">{t('messages.selectConversation')}</p>
                </div>
              ) : (
                <>
                  <ScrollArea className="min-h-0 flex-1 px-3 py-4 sm:px-4">
                    {messagesLoading ? (
                      <CatalogLoading variant="list" count={3} />
                    ) : messagesError ? (
                      <CatalogState compact kind="error" title={t('messages.errorConversation')} description={t('messageExperience.loadHint')} action={<Button type="button" variant="outline" disabled={messagesFetching} onClick={() => void refetchMessages()}><RefreshCw className="h-4 w-4" aria-hidden="true" />{t('common.retry')}</Button>} />
                    ) : isSelfConversation ? (
                      <CatalogState compact kind="empty" title={t('messages.selfConversation')} icon={MessageCircle} />
                    ) : messages.length === 0 ? (
                      <CatalogState compact kind="empty" title={t('messages.emptyConversation')} icon={MessageCircle} />
                    ) : (
                      <div role="log" aria-label={t("messageExperience.history")} aria-live="polite" aria-relevant="additions" className="space-y-3">
                        {messages.map((message) => (
                          <div
                            key={message.id}
                            className={`flex ${message.isMine ? 'justify-end' : 'justify-start'}`}
                          >
                            <div
                              className={`min-w-0 max-w-[88%] rounded-2xl px-4 py-2 text-sm ${
                                message.isMine
                                  ? 'bg-primary text-primary-foreground rounded-br-md'
                                  : 'bg-muted rounded-bl-md'
                              }`}
                            >
                              <p className="sr-only">{message.isMine ? t("messageExperience.you") : message.senderDisplayName || message.senderUsername || t("common.anonymous")}</p>
                              <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{message.content}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </ScrollArea>
                  {retryRead && <div className="flex flex-wrap items-center gap-2 border-t border-border/30 px-3 py-2 text-sm"><p role="status" className="flex-1 text-muted-foreground">{t("messageExperience.readError")}</p><Button variant="outline" type="button" className="min-h-11" disabled={markConversationAsRead.isPending} onClick={retryMarkRead}>{t("common.retry")}</Button></div>}
                  <Separator />
                  <div className="shrink-0 p-3 sm:p-4">
                    <form onSubmit={onSubmit} aria-busy={busy} className="flex min-w-0 gap-2">
                      <Input
                        ref={inputRef}
                        className="min-h-11 min-w-0 flex-1 text-base"
                        aria-label={t('messages.inputPlaceholder')}
                        value={content}
                        onChange={(event) => setContent(event.target.value.slice(0, MAX_MESSAGE_LENGTH))}
                        placeholder={isSelfConversation ? t('messages.selfConversation') : t('messages.inputPlaceholder')}
                        maxLength={MAX_MESSAGE_LENGTH}
                        disabled={busy || isSelfConversation || messagesError || messagesLoading}
                        aria-describedby="message-character-count"
                      />
                      <Button
                        type="submit"
                        className="min-h-11 shrink-0"
                        aria-label={t('messages.send')}
                        disabled={!content.trim() || busy || isSelfConversation || messagesError || messagesLoading}
                      >
                        {busy ? <Loader2 className="w-4 h-4 motion-safe:animate-spin" aria-hidden="true" /> : <Send className="w-4 h-4" aria-hidden="true" />}
                      </Button>
                    </form>
                    {busy && <p role="status" className="mt-2 text-xs text-muted-foreground">{t("messageExperience.sending")}</p>}
                    <p id="message-character-count" className="mt-2 text-right text-xs text-muted-foreground">
                      {t('messages.charactersRemaining', { count: remainingCharacters })}
                    </p>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </div>

        {!selectedUsername && (
          <p className="text-sm text-muted-foreground">
            {t('messages.tipPrefix')}{' '}
            <Link className="text-primary hover:underline" to="/community">
              {t('messages.tipLink')}
            </Link>
            .
          </p>
        )}
      </div>
    </MainLayout>
  );
};

export default Messages;
